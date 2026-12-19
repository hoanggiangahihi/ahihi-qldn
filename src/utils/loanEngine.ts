import type {
  AppSettings,
  DueLabel,
  LavStatus,
  LoanRecord,
  PortfolioKpi,
  ScopeMode,
  Table1Row,
  Table2Row,
} from '../types/loan';
import {
  compareViName,
  formatShortDateVN,
  getMonthBounds,
  removeDiacritics,
} from './vn';

/**
 * Lọc danh sách theo phạm vi: Của tôi (theo mã/tên CBTD cấu hình) hoặc Toàn PGD.
 */
export function filterByScope(
  loans: LoanRecord[],
  scope: ScopeMode,
  settings: Pick<AppSettings, 'officerCode' | 'officerName'>
): { loans: LoanRecord[]; fallbackUsed: boolean } {
  if (scope === 'ALL' || loans.length === 0) {
    return { loans, fallbackUsed: false };
  }

  const targetCode = settings.officerCode.trim().toUpperCase();
  const targetName = removeDiacritics(settings.officerName);

  const matched = loans.filter((item) => {
    const code = item.officerCode.trim().toUpperCase();
    const name = removeDiacritics(item.officerName);
    if (targetCode && code && code === targetCode) return true;
    if (targetName && name && name === targetName) return true;
    return false;
  });

  if (matched.length > 0) {
    return { loans: matched, fallbackUsed: false };
  }

  // Nếu file chỉ có duy nhất 1 CBTD và chưa khớp tên cấu hình, vẫn giữ dữ liệu kèm cờ cảnh báo nhẹ
  const uniqueOfficers = new Set(loans.map((l) => l.officerCode || l.officerName).filter(Boolean));
  if (uniqueOfficers.size <= 1) {
    return { loans, fallbackUsed: true };
  }

  return { loans: [], fallbackUsed: false };
}

/**
 * Bảng 1 (Những LDS đến hạn):
 * - Chỉ hiện LDS có ngày đến hạn Gốc (AO) HOẶC Lãi (AP) <= cuối tháng hiện tại.
 * - Nếu Gốc và Lãi lệch ngày: xếp theo ngày gần/sớm hơn, kèm ghi chú ngày còn lại.
 * - Thứ tự: Quá hạn lên đầu -> Ngày đến hạn tăng dần -> Tên KH (tiếng Việt) -> Ngày LDS (J) tăng dần.
 */
export function computeTable1(loans: LoanRecord[], todayISO: string): Table1Row[] {
  const { endOfThisMonthISO } = getMonthBounds(todayISO);
  const rows: Table1Row[] = [];

  for (const loan of loans) {
    const ao = loan.nextPrincipalDate;
    const ap = loan.nextInterestDate;
    if (!ao && !ap) continue; // Thấu chi trống cả 2 cột tự động bỏ qua

    let earliestDate = '';
    let dueLabel: DueLabel = 'Gốc';
    let mismatchNote = '';

    if (ao && ap) {
      if (ao === ap) {
        earliestDate = ao;
        dueLabel = 'Gốc & Lãi';
      } else if (ao < ap) {
        earliestDate = ao;
        dueLabel = 'Gốc';
        mismatchNote = `Lãi: ${formatShortDateVN(ap, todayISO)}`;
      } else {
        earliestDate = ap;
        dueLabel = 'Lãi';
        mismatchNote = `Gốc: ${formatShortDateVN(ao, todayISO)}`;
      }
    } else if (ao) {
      earliestDate = ao;
      dueLabel = 'Gốc';
    } else {
      earliestDate = ap;
      dueLabel = 'Lãi';
    }

    if (earliestDate > endOfThisMonthISO) continue;

    rows.push({
      ...loan,
      earliestDate,
      dueLabel,
      mismatchNote,
      isOverdue: earliestDate < todayISO,
      isDueToday: earliestDate === todayISO,
    });
  }

  return rows.slice().sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.earliestDate !== b.earliestDate) {
      return a.earliestDate < b.earliestDate ? -1 : 1;
    }
    const nameCmp = compareViName(a.customerName, b.customerName);
    if (nameCmp !== 0) return nameCmp;
    if (a.ldsDate !== b.ldsDate) {
      return a.ldsDate < b.ldsDate ? -1 : 1;
    }
    return a.ldsNo < b.ldsNo ? -1 : a.ldsNo > b.ldsNo ? 1 : 0;
  });
}

/**
 * Bảng 2 (Các LAV quá hạn, hết hạn tháng này, hết hạn tháng sau):
 * - Mỗi LAV chỉ hiện đúng 1 dòng dù có nhiều LDS.
 * - Dư nợ = tổng cột R (dsbsbal) của tất cả LDS thuộc LAV đó.
 */
export function computeTable2(loans: LoanRecord[], todayISO: string): Table2Row[] {
  const { endOfThisMonthISO, startOfNextMonthISO, endOfNextMonthISO } = getMonthBounds(todayISO);

  const grouped = new Map<string, LoanRecord[]>();
  for (const loan of loans) {
    if (!loan.lavNo) continue;
    const list = grouped.get(loan.lavNo);
    if (list) {
      list.push(loan);
    } else {
      grouped.set(loan.lavNo, [loan]);
    }
  }

  const statusPriority: Record<LavStatus, number> = {
    OVERDUE: 0,
    THIS_MONTH: 1,
    NEXT_MONTH: 2,
  };

  const result: Table2Row[] = [];

  grouped.forEach((ldsItems, lavNo) => {
    const head = ldsItems[0];
    const matDate = head.lavMaturityDate;
    if (!matDate) return;

    let status: LavStatus | null = null;
    if (matDate < todayISO) {
      status = 'OVERDUE';
    } else if (matDate >= todayISO && matDate <= endOfThisMonthISO) {
      status = 'THIS_MONTH';
    } else if (matDate >= startOfNextMonthISO && matDate <= endOfNextMonthISO) {
      status = 'NEXT_MONTH';
    }

    if (!status) return;

    let totalBalance = 0;
    let maxDebtGroup = 1;
    for (const item of ldsItems) {
      totalBalance += item.balance || 0;
      if (item.debtGroup > maxDebtGroup) maxDebtGroup = item.debtGroup;
    }

    result.push({
      lavNo,
      cif: head.cif,
      customerName: head.customerName,
      customerType: head.customerType,
      customerTypeName: head.customerTypeName,
      lavDate: head.lavDate,
      lavMaturityDate: matDate,
      loanType: head.loanType,
      totalBalance,
      ldsCount: ldsItems.length,
      maxDebtGroup,
      isBadDebt: maxDebtGroup >= 3,
      status,
      officerCode: head.officerCode,
      officerName: head.officerName,
      ldsItems,
    });
  });

  return result.slice().sort((a, b) => {
    const pDiff = statusPriority[a.status] - statusPriority[b.status];
    if (pDiff !== 0) return pDiff;
    if (a.lavMaturityDate !== b.lavMaturityDate) {
      return a.lavMaturityDate < b.lavMaturityDate ? -1 : 1;
    }
    return compareViName(a.customerName, b.customerName);
  });
}

/**
 * Tính các chỉ số KPI tổng hợp theo đúng 5 quy ước nghiệp vụ.
 */
export function computeKpi(
  loans: LoanRecord[],
  table1Rows: Table1Row[],
  table2Rows: Table2Row[]
): PortfolioKpi {
  const customerTypeByCif = new Map<string, 'CA_NHAN' | 'TO_CHUC'>();
  const lavSet = new Set<string>();
  const ldsSet = new Set<string>();

  let totalBalance = 0;
  let badDebtBalance = 0;
  let badDebtLdss = 0;
  let group2Balance = 0;
  let group2Ldss = 0;

  for (const item of loans) {
    if (item.cif && !customerTypeByCif.has(item.cif)) {
      customerTypeByCif.set(item.cif, item.customerType);
    }
    if (item.lavNo) lavSet.add(item.lavNo);
    if (item.ldsNo) ldsSet.add(item.ldsNo);

    totalBalance += item.balance || 0;
    if (item.isBadDebt) {
      badDebtBalance += item.balance || 0;
      badDebtLdss++;
    } else if (item.debtGroup === 2) {
      group2Balance += item.balance || 0;
      group2Ldss++;
    }
  }

  let individualCustomers = 0;
  let orgCustomers = 0;
  customerTypeByCif.forEach((t) => {
    if (t === 'CA_NHAN') individualCustomers++;
    else orgCustomers++;
  });

  const overdueLdss = table1Rows.filter((r) => r.isOverdue).length;
  const thisMonthLdss = table1Rows.length - overdueLdss;

  return {
    totalCustomers: customerTypeByCif.size,
    individualCustomers,
    orgCustomers,
    totalLavs: lavSet.size,
    totalLdss: ldsSet.size || loans.length,
    totalBalance,
    badDebtBalance,
    badDebtLdss,
    badDebtRatio: totalBalance > 0 ? (badDebtBalance / totalBalance) * 100 : 0,
    group2Balance,
    group2Ldss,
    overdueLdss,
    thisMonthLdss,
    expiringLavs: table2Rows.length,
  };
}
