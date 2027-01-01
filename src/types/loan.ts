export type CustomerType = 'CA_NHAN' | 'TO_CHUC';

export type ScopeMode = 'MINE' | 'ALL';

export type AccessRole = 'SHARED' | 'OWNER' | 'VIEWER';

export type UiTheme = 'agribank-mono' | 'liquid-mono';

export interface OfficerSummary {
  officerCode: string; // Khóa chuẩn hóa để lọc (in hoa mã CBTD hoặc 'NAME:...')
  officerName: string; // Tên hiển thị CBTD
  customerCount: number;
  ldsCount: number;
  totalBalance: number;
  badDebtBalance: number;
  badDebtRatio: number;
  group2Balance: number;
  overdueLdss: number;
}

export interface LoanRecord {
  cif: string; // 13 chữ số: 4 số mã chi nhánh (1401) + 9 số CIF
  branchCode: string; // 4 số mã chi nhánh (1401)
  customerName: string;
  customerType: CustomerType;
  customerTypeName: string;
  lavNo: string; // Cột D (apprseq): 1401LAV...
  lavDate: string; // Cột E (apprdt): YYYY-MM-DD
  lavMaturityDate: string; // Cột F (apprmatdt): YYYY-MM-DD
  ldsNo: string; // Cột I (dsbsseq): 1401LDS...
  ldsDate: string; // Cột J (dsbsdt): YYYY-MM-DD
  ldsMaturityDate: string; // Cột K (dsbsmatdt): YYYY-MM-DD
  interestRate: number; // Cột L (sprd)
  balance: number; // Cột R (dsbsbal)
  overdueInterest: number; // Cột AH (pstintamt)
  loanType: string; // Cột AK (lntpcd)
  nextPrincipalDate: string; // Cột AO (nxtrpmtschddt): YYYY-MM-DD hoặc ''
  nextInterestDate: string; // Cột AP (nxtintschddt): YYYY-MM-DD hoặc ''
  debtGroup: number; // Cột BJ (AQCCDFIN): 1..5
  debtGroupLabel: string; // 'Nhóm 1'..'Nhóm 5'
  isBadDebt: boolean; // Nhóm 3 đến Nhóm 5
  officerCode: string; // Cột CI (Officeruser)
  officerName: string; // Cột AG (ofcnm)
  creditType: string; // Cột CC (credittype)
  sectorCode?: string; // Cột BH (fndprpstpcd_code): mã ngành kinh tế / mã mục đích
  loanPurpose?: string; // Cột BG (fndprpstpcd): tên mục đích vay
  customerAddress?: string; // Cột BA (addr1): địa chỉ khách hàng
  udpCode1?: string; // Cột CG (udpcd1): mã UDP 1
  udpCode2?: string; // Cột CH (udpcd2): mã UDP 2
  phone?: string; // Bổ sung từ lnma01 nếu có
  duePrincipalAmt?: number; // Bổ sung từ Goc den han_lnma01 nếu có
  dueInterestAmt?: number; // Bổ sung từ Lai den han_lnma01 nếu có
  duePrincipalDate?: string; // Cột B (matdt) từ Goc den han_lnma01: YYYY-MM-DD
  dueInterestDate?: string; // Cột B (matdt) từ Lai den han_lnma01: YYYY-MM-DD
}

export interface LnmaRecord {
  aplno: string; // 1401LDS...
  cif: string; // custseqno
  customerName: string;
  matdt: string; // Cột B (matdt): YYYY-MM-DD (ngày đến hạn kỳ trả gốc/lãi)
  apprMatDt?: string; // Cột AY (appr_matdt): YYYY-MM-DD (ngày đáo hạn HĐ LAV)
  amt: number; // Cột J (amt)
  phone: string;
  type: 'GOC' | 'LAI';
  officerName: string;
}

export interface ReminderStatus {
  ldsNo: string;
  reminded: boolean;
  remindedAt?: string;
  promisedDate?: string;
  note?: string;
  updatedAt: string;
}

export type DueLabel = 'Gốc' | 'Lãi' | 'Gốc & Lãi';

export interface Table1Row extends LoanRecord {
  earliestDate: string; // min(AO, AP) trong định dạng YYYY-MM-DD
  dueLabel: DueLabel;
  mismatchNote: string; // Ví dụ: 'Lãi: 30/12'
  isOverdue: boolean; // earliestDate < todayISO
  isDueToday: boolean; // earliestDate === todayISO
  isPrincipalDueThisMonth: boolean;
  isInterestDueThisMonth: boolean;
  displayPrincipalAmt?: number;
  displayInterestAmt?: number;
  displayTotalDueAmt?: number;
}

export type LavStatus = 'OVERDUE' | 'THIS_MONTH' | 'NEXT_MONTH';

export interface Table2Row {
  lavNo: string;
  cif: string;
  customerName: string;
  customerType: CustomerType;
  customerTypeName: string;
  lavDate: string;
  lavMaturityDate: string;
  loanType: string;
  totalBalance: number;
  ldsCount: number;
  maxDebtGroup: number;
  isBadDebt: boolean;
  status: LavStatus;
  officerCode: string;
  officerName: string;
  ldsItems: LoanRecord[];
}

export interface PortfolioKpi {
  totalCustomers: number;
  individualCustomers: number;
  orgCustomers: number;
  totalLavs: number;
  totalLdss: number;
  totalBalance: number;
  badDebtBalance: number;
  badDebtLdss: number;
  badDebtRatio: number;
  group2Balance: number;
  group2Ldss: number;
  overdueLdss: number;
  thisMonthLdss: number;
  expiringLavs: number;
}

export interface DebtGroupStat {
  group: number;
  label: string;
  customerCount: number;
  ldsCount: number;
  balance: number;
  ratio: number;
}

export type LoanTermKey = 'THAU_CHI' | 'NGAN_HAN' | 'TRUNG_DAI_HAN';

export interface LoanTermStat {
  key: LoanTermKey;
  label: string;
  customerCount: number;
  ldsCount: number;
  balance: number;
  ratio: number;
}

export interface SectorDetailStat {
  sectorCode: string;
  loanPurpose: string;
  customerCount: number;
  ldsCount: number;
  balance: number;
  ratio: number;
  group2Balance: number;
  badDebtBalance: number;
  weightedAvgRate: number;
}

export interface SectorTT15Stat {
  label: string;
  customerCount: number;
  ldsCount: number;
  balance: number;
  ratio: number;
  group2Balance: number;
  badDebtBalance: number;
  weightedAvgRate: number;
  details: SectorDetailStat[];
}

export interface PortfolioBreakdown {
  totalBalance: number;
  totalCustomers: number;
  totalLdss: number;
  totalGroup2Balance: number;
  totalBadDebtBalance: number;
  weightedAvgRate: number;
  debtGroups: DebtGroupStat[];
  terms: LoanTermStat[];
  sectors: SectorTT15Stat[];
  hasSectorData: boolean;
}

export interface SyncMeta {
  lastSyncedAt: string;
  source: 'LOCAL_XLS' | 'GOOGLE_DRIVE';
  fileNames: string[];
  totalRawRows: number;
}

export interface AppSettings {
  officerCode: string;
  officerName: string;
  gasUrl: string;
  gasApiKey: string;
  accessRole?: AccessRole;
  geminiApiKey: string;
  geminiModel: string;
  aiAnonymizeDefault: boolean;
  pinEnabled: boolean;
  pinCode: string;
  autoLockMinutes: number;
  uiTheme?: UiTheme;
}

export const DEFAULT_SETTINGS: AppSettings = {
  officerCode: '',
  officerName: '',
  gasUrl: '',
  gasApiKey: '',
  accessRole: 'SHARED',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  aiAnonymizeDefault: true,
  pinEnabled: false,
  pinCode: '',
  autoLockMinutes: 5,
  uiTheme: 'agribank-mono',
};

export type LoanNoteCategory = 'DON_DOC' | 'KHOI_KIEN' | 'CHUNG';
export type LoanNoteTargetLevel = 'LDS' | 'LAV' | 'CIF';

export interface LoanNoteTemplate {
  id: string;
  category: LoanNoteCategory;
  label: string;
  numberKind?: 'SO' | 'LAN';
  hasDate?: boolean;
}

export interface LoanNote {
  id: string;
  targetLevel: LoanNoteTargetLevel;
  cif: string;
  customerName: string;
  lavNo?: string;
  ldsNo?: string;
  officerCode?: string;
  officerName?: string;
  category: LoanNoteCategory;
  docType: string;
  docNumber?: string;
  docDate: string;
  title: string;
  content: string;
  nextActionDate?: string;
  done: boolean;
  deleted?: boolean;
  createdAt: string;
  updatedAt: string;
}
