import type {
  AppSettings,
  LoanNote,
  LoanNoteTemplate,
  LoanRecord,
  ScopeMode,
} from '../types/loan';
import { formatDateVN, removeDiacritics } from './vn';
import { addDaysISO } from './postLoanEngine';

export const DEFAULT_LOAN_NOTE_TEMPLATES: LoanNoteTemplate[] = [
  { id: 'dd1', category: 'DON_DOC', label: 'Thông báo nợ đến hạn' },
  { id: 'dd2', category: 'DON_DOC', label: 'Thông báo nợ quá hạn' },
  { id: 'dd3', category: 'DON_DOC', label: 'Thông báo đòi nợ', numberKind: 'LAN' },
  { id: 'dd4', category: 'DON_DOC', label: 'Biên bản làm việc' },
  { id: 'dd5', category: 'DON_DOC', label: 'Thông báo xử lý tài sản' },
  { id: 'kk1', category: 'KHOI_KIEN', label: 'Đơn khởi kiện' },
  { id: 'kk2', category: 'KHOI_KIEN', label: 'Biên bản giao nhận đơn khởi kiện' },
  { id: 'kk3', category: 'KHOI_KIEN', label: 'Biên bản hòa giải' },
  {
    id: 'kk4',
    category: 'KHOI_KIEN',
    label: 'Biên bản không tiến hành được thủ tục hòa giải',
  },
  { id: 'kk5', category: 'KHOI_KIEN', label: 'Bản án', numberKind: 'SO' },
  {
    id: 'kk6',
    category: 'KHOI_KIEN',
    label: 'Thông báo nộp tiền án phí sơ thẩm',
    numberKind: 'SO',
  },
  {
    id: 'kk7',
    category: 'KHOI_KIEN',
    label: 'Thông báo về việc thụ lý vụ án',
    numberKind: 'SO',
  },
  {
    id: 'kk8',
    category: 'KHOI_KIEN',
    label: 'Biên lai thu tạm ứng án phí, lệ phí tòa án',
  },
  { id: 'kk9', category: 'KHOI_KIEN', label: 'Biên bản xem xét, thẩm định tài sản' },
  {
    id: 'kk10',
    category: 'KHOI_KIEN',
    label: 'Thông báo về việc xác minh, kiểm tra hiện trạng',
    numberKind: 'SO',
  },
  { id: 'kk11', category: 'KHOI_KIEN', label: 'Đơn xin rút một phần yêu cầu khởi kiện' },
  { id: 'kk12', category: 'KHOI_KIEN', label: 'Đơn yêu cầu thi hành án' },
  {
    id: 'kk13',
    category: 'KHOI_KIEN',
    label: 'Quyết định thi hành án theo yêu cầu',
    numberKind: 'SO',
  },
  { id: 'ch1', category: 'CHUNG', label: 'Đề nghị vay thêm / Hồ sơ vay mới' },
  { id: 'ch2', category: 'CHUNG', label: 'Hẹn thẩm định lại giá trị tài sản' },
  { id: 'ch3', category: 'CHUNG', label: 'Bổ sung hồ sơ / giấy tờ' },
  { id: 'ch4', category: 'CHUNG', label: 'Ghi chú khác' },
];

export const LOAN_NOTE_CATEGORY_LABELS: Record<string, string> = {
  DON_DOC: 'Đôn đốc / Quá hạn',
  KHOI_KIEN: 'Khởi kiện / Tòa án / Thi hành án',
  CHUNG: 'Khoản vay bình thường / Khác',
};

export function findTemplate(docType: string): LoanNoteTemplate | undefined {
  return DEFAULT_LOAN_NOTE_TEMPLATES.find((t) => t.label === docType);
}

export function formatLoanNoteTitle(
  docType: string,
  docNumber: string | undefined,
  docDate: string | undefined,
  numberKind?: 'SO' | 'LAN'
): string {
  const num = (docNumber || '').trim();
  const dateStr = docDate ? formatDateVN(docDate) : '';
  let base = docType;
  if (num) {
    base += numberKind === 'LAN' ? ` lần ${num}` : ` số ${num}`;
  }
  if (!dateStr) return base;
  return numberKind === 'SO' && num ? `${base}, ngày ${dateStr}` : `${base} - ngày ${dateStr}`;
}

export function mergeLoanNotes(local: LoanNote[], remote: LoanNote[]): LoanNote[] {
  const map = new Map<string, LoanNote>();
  for (const n of [...local, ...remote]) {
    if (!n || !n.id) continue;
    const ex = map.get(n.id);
    if (!ex || (n.updatedAt || '') > (ex.updatedAt || '')) map.set(n.id, n);
  }
  return Array.from(map.values());
}

export function getActiveLoanNotes(notes: LoanNote[]): LoanNote[] {
  return notes
    .filter((n) => !n.deleted)
    .slice()
    .sort((a, b) => {
      if (a.docDate !== b.docDate) return (b.docDate || '').localeCompare(a.docDate || '');
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
}

export function filterLoanNotesByOfficer(
  notes: LoanNote[],
  scope: ScopeMode,
  settings: Pick<AppSettings, 'officerCode' | 'officerName'>,
  selectedOfficerKey = ''
): LoanNote[] {
  if (scope === 'ALL') {
    if (!selectedOfficerKey) return notes;
    return notes.filter((n) => noteOfficerKey(n) === selectedOfficerKey);
  }
  const code = settings.officerCode.trim().toUpperCase();
  const name = removeDiacritics(settings.officerName);
  return notes.filter((n) => {
    const nc = (n.officerCode || '').trim().toUpperCase();
    const nn = removeDiacritics(n.officerName || '');
    if (!nc && !nn) return true;
    return (code && nc === code) || (name && nn === name);
  });
}

function noteOfficerKey(n: LoanNote): string {
  const c = (n.officerCode || '').trim().toUpperCase();
  if (c) return c;
  const nm = removeDiacritics(n.officerName || '');
  return nm ? `NAME:${nm}` : '';
}

export function getNotesForLoan(notes: LoanNote[], loan: Pick<LoanRecord, 'ldsNo'>): LoanNote[] {
  return getActiveLoanNotes(notes).filter((n) => n.targetLevel === 'LDS' && n.ldsNo === loan.ldsNo);
}

export function getNotesForLav(notes: LoanNote[], lavNo: string): LoanNote[] {
  return getActiveLoanNotes(notes).filter((n) => n.targetLevel === 'LAV' && n.lavNo === lavNo);
}

export function getNotesForCustomer(notes: LoanNote[], cif: string): LoanNote[] {
  return getActiveLoanNotes(notes).filter((n) => n.cif === cif);
}

export function isNoteSettled(note: LoanNote, loans: LoanRecord[]): boolean {
  if (loans.length === 0) return false;
  if (note.targetLevel === 'LDS' && note.ldsNo) {
    return !loans.some((l) => l.ldsNo === note.ldsNo);
  }
  if (note.targetLevel === 'LAV' && note.lavNo) {
    return !loans.some((l) => l.lavNo === note.lavNo);
  }
  if (note.cif) return !loans.some((l) => l.cif === note.cif);
  return false;
}

export function getUpcomingLoanNoteReminders(
  notes: LoanNote[],
  todayISO: string,
  windowDays = 3
): LoanNote[] {
  const limit = addDaysISO(todayISO, windowDays);
  return notes
    .filter((n) => !n.deleted && !n.done && n.nextActionDate && n.nextActionDate <= limit)
    .slice()
    .sort((a, b) => (a.nextActionDate || '').localeCompare(b.nextActionDate || ''));
}
