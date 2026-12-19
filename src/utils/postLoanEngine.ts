import type { LoanRecord, ScopeMode } from '../types/loan';
import type {
  CollateralRecord,
  InsuranceTask,
  PendingDocTask,
  PeriodicCheckTask,
  PostLoanState,
} from '../types/postLoan';
import { compareViName } from './vn';

export type TaskStatus = 'OVERDUE' | 'SOON' | 'UPCOMING' | 'DONE' | 'UNKNOWN';

export interface Check30Item {
  ldsNo: string;
  cif: string;
  customerName: string;
  ldsDate: string;
  dueDate: string;
  balance: number;
  loanType: string;
  done: boolean;
  doneDate?: string;
  note?: string;
  status: TaskStatus;
}

export interface RevaluationItem {
  clno: string;
  collateralType: string;
  borrowerCif: string;
  borrowerName: string;
  ownerCif: string;
  ownerName: string;
  location: string;
  appraisedValue: number;
  lastRevalDate: string;
  nextRevalDate: string;
  activeBalance: number;
  status: TaskStatus;
  note?: string;
  isFinancialAsset: boolean;
}

export interface PostLoanSummary {
  check30Urgent: number;
  revalUrgent: number;
  insuranceUrgent: number;
  periodicUrgent: number;
  pendingDocsUrgent: number;
  totalUrgent: number;
}

export function addDaysISO(iso: string, days: number): string {
  if (!iso || iso.length < 10) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d) + days * 86400000;
  const dt = new Date(utc);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function addMonthsISO(iso: string, months: number): string {
  if (!iso || iso.length < 10) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + months;
  const targetY = Math.floor(totalMonths / 12);
  const targetM = (totalMonths % 12) + 1; // 1..12
  const daysInTargetMonth = new Date(Date.UTC(targetY, targetM, 0)).getUTCDate();
  const targetD = Math.min(d, daysInTargetMonth);
  return `${targetY}-${String(targetM).padStart(2, '0')}-${String(targetD).padStart(2, '0')}`;
}

export function classifyDueStatus(
  dueDate: string,
  todayISO: string,
  warnDays = 30,
  done = false
): TaskStatus {
  if (done) return 'DONE';
  if (!dueDate) return 'UNKNOWN';
  if (dueDate < todayISO) return 'OVERDUE';
  const warnLimit = addDaysISO(todayISO, warnDays);
  if (dueDate <= warnLimit) return 'SOON';
  return 'UPCOMING';
}

const STATUS_PRIORITY: Record<TaskStatus, number> = {
  OVERDUE: 0,
  SOON: 1,
  UPCOMING: 2,
  UNKNOWN: 3,
  DONE: 4,
};

/**
 * 1. Kiểm tra sử dụng vốn sau giải ngân 30 ngày
 */
export function computeCheck30List(
  scopedLoans: LoanRecord[],
  state: PostLoanState,
  todayISO: string
): Check30Item[] {
  const cutoffDate =
    state.check30CutoffDays > 0
      ? addDaysISO(todayISO, -state.check30CutoffDays)
      : `${todayISO.slice(0, 4)}-01-01`;

  const items: Check30Item[] = [];
  for (const loan of scopedLoans) {
    if (!loan.ldsDate) continue;
    const rec = state.check30Records[loan.ldsNo];
    const isRecent = loan.ldsDate >= cutoffDate;
    if (!isRecent && !rec) continue;

    const dueDate = addDaysISO(loan.ldsDate, 30);
    const done = Boolean(rec?.done);
    const status = classifyDueStatus(dueDate, todayISO, 7, done);

    items.push({
      ldsNo: loan.ldsNo,
      cif: loan.cif,
      customerName: loan.customerName,
      ldsDate: loan.ldsDate,
      dueDate,
      balance: loan.balance,
      loanType: loan.loanType,
      done,
      doneDate: rec?.doneDate,
      note: rec?.note,
      status,
    });
  }

  return items.slice().sort((a, b) => {
    const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (p !== 0) return p;
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return compareViName(a.customerName, b.customerName);
  });
}

function isFinancialCollateral(collateralType: string): boolean {
  const low = collateralType.toLowerCase();
  return low.includes('chứng chỉ tiền gửi') || low.includes('chứng khoán');
}

/**
 * 2. Định giá lại TSBD chu kỳ 12 tháng/lần
 */
export function computeRevaluationList(
  collaterals: CollateralRecord[],
  scopedLoans: LoanRecord[],
  scope: ScopeMode,
  state: PostLoanState,
  todayISO: string,
  includeFinancialAssets = false
): RevaluationItem[] {
  const activeBalByCif = new Map<string, number>();
  for (const loan of scopedLoans) {
    if (!loan.cif) continue;
    activeBalByCif.set(loan.cif, (activeBalByCif.get(loan.cif) || 0) + (loan.balance || 0));
  }

  const items: RevaluationItem[] = [];
  for (const col of collaterals) {
    const isFin = isFinancialCollateral(col.collateralType);
    if (!includeFinancialAssets && isFin) continue;

    // Tính tổng dư nợ liên quan từ SK DN
    const candidateCifs = new Set<string>();
    if (col.borrowerCif) candidateCifs.add(col.borrowerCif);
    if (col.ownerCif) candidateCifs.add(col.ownerCif);
    if (col.extraBorrowerCifs) {
      for (const c of col.extraBorrowerCifs) candidateCifs.add(c);
    }

    let activeBalance = 0;
    let matchedScope = false;
    candidateCifs.forEach((c) => {
      if (activeBalByCif.has(c)) {
        matchedScope = true;
        activeBalance += activeBalByCif.get(c) || 0;
      }
    });

    if (scope === 'MINE' && !matchedScope) continue;

    const ov = state.revalOverrides[col.clno];
    const lastRevalDate =
      ov?.lastRevalDate && (!col.appraisedDate || ov.lastRevalDate >= col.appraisedDate)
        ? ov.lastRevalDate
        : col.appraisedDate;
    const nextRevalDate = lastRevalDate ? addMonthsISO(lastRevalDate, 12) : '';
    const status = nextRevalDate ? classifyDueStatus(nextRevalDate, todayISO, 30, false) : 'UNKNOWN';

    items.push({
      clno: col.clno,
      collateralType: col.collateralType,
      borrowerCif: col.borrowerCif,
      borrowerName: col.borrowerName || col.ownerName,
      ownerCif: col.ownerCif,
      ownerName: col.ownerName,
      location: col.location,
      appraisedValue: ov?.newValue ?? col.appraisedValue,
      lastRevalDate,
      nextRevalDate,
      activeBalance,
      status,
      note: ov?.note,
      isFinancialAsset: isFin,
    });
  }

  return items.slice().sort((a, b) => {
    const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (p !== 0) return p;
    if (a.nextRevalDate !== b.nextRevalDate) {
      if (!a.nextRevalDate) return 1;
      if (!b.nextRevalDate) return -1;
      return a.nextRevalDate < b.nextRevalDate ? -1 : 1;
    }
    return compareViName(a.borrowerName, b.borrowerName);
  });
}

export function sortInsuranceTasks(tasks: InsuranceTask[], todayISO: string) {
  return tasks
    .map((t) => ({ ...t, status: classifyDueStatus(t.expiryDate, todayISO, 30, false) }))
    .sort((a, b) => {
      const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (p !== 0) return p;
      return a.expiryDate < b.expiryDate ? -1 : a.expiryDate > b.expiryDate ? 1 : 0;
    });
}

export function sortPeriodicTasks(tasks: PeriodicCheckTask[], todayISO: string) {
  return tasks
    .map((t) => ({ ...t, status: classifyDueStatus(t.nextDueDate, todayISO, 15, false) }))
    .sort((a, b) => {
      const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (p !== 0) return p;
      return a.nextDueDate < b.nextDueDate ? -1 : a.nextDueDate > b.nextDueDate ? 1 : 0;
    });
}

export function sortPendingDocs(tasks: PendingDocTask[], todayISO: string) {
  return tasks
    .map((t) => ({ ...t, status: classifyDueStatus(t.dueDate, todayISO, 7, t.done) }))
    .sort((a, b) => {
      const p = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (p !== 0) return p;
      return a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0;
    });
}

export function computePostLoanSummary(
  check30: Check30Item[],
  revals: RevaluationItem[],
  state: PostLoanState,
  todayISO: string
): PostLoanSummary {
  const isUrgent = (s: TaskStatus) => s === 'OVERDUE' || s === 'SOON';

  const check30Urgent = check30.filter((x) => isUrgent(x.status)).length;
  const revalUrgent = revals.filter((x) => isUrgent(x.status)).length;
  const insuranceUrgent = sortInsuranceTasks(state.insuranceTasks, todayISO).filter((x) =>
    isUrgent(x.status)
  ).length;
  const periodicUrgent = sortPeriodicTasks(state.periodicTasks, todayISO).filter((x) =>
    isUrgent(x.status)
  ).length;
  const pendingDocsUrgent = sortPendingDocs(state.pendingDocs, todayISO).filter((x) =>
    isUrgent(x.status)
  ).length;

  return {
    check30Urgent,
    revalUrgent,
    insuranceUrgent,
    periodicUrgent,
    pendingDocsUrgent,
    totalUrgent:
      check30Urgent + revalUrgent + insuranceUrgent + periodicUrgent + pendingDocsUrgent,
  };
}
