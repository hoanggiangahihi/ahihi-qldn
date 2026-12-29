export interface CollateralRecord {
  clno: string; // Mã TSBD: 1401LCL...
  collateralType: string; // cltpcdnm: [Bất động sản], [Động sản], [Chứng chỉ tiền gửi]...
  ownerCif: string; // custseqownrno (13 số)
  ownerName: string; // ownr
  borrowerCif: string; // custseqclcustno (13 số)
  borrowerName: string; // custnm
  extraBorrowerCifs?: string[]; // Trường hợp 1 TSBD dùng chung cho nhiều CIF vay
  appraisedValue: number; // apprvlu
  appraisedDate: string; // aprdt: YYYY-MM-DD
  expiryDate: string; // exprdt: YYYY-MM-DD
  insuranceAmount: number; // insramt
  insuranceDate: string; // insrdt: YYYY-MM-DD
  location: string; // clloc
  statusName: string; // clstscdnm
  pledgeNo: string; // plgno
  serialNo?: string; // seriano (cột BH)
  area?: number; // qtysz (cột Y)
  unit?: string; // unit (cột BF)
}

export interface Check30Record {
  ldsNo: string;
  done: boolean;
  doneDate?: string;
  note?: string;
  updatedAt: string;
}

export interface RevalOverride {
  clno: string;
  lastRevalDate: string; // YYYY-MM-DD
  newValue?: number;
  note?: string;
  updatedAt: string;
}

export interface InsuranceTask {
  id: string;
  clno?: string;
  cif?: string;
  customerName: string;
  assetDesc: string;
  insurer: string;
  policyFee?: number;
  expiryDate: string; // YYYY-MM-DD
  note?: string;
  updatedAt: string;
}

export interface PeriodicCheckTask {
  id: string;
  cif: string;
  customerName: string;
  cycleMonths: 6 | 12;
  lastCheckDate: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD
  note?: string;
  updatedAt: string;
}

export interface PendingDocTask {
  id: string;
  cif?: string;
  ldsNo?: string;
  customerName: string;
  docName: string;
  dueDate: string; // YYYY-MM-DD
  done: boolean;
  doneDate?: string;
  note?: string;
  updatedAt: string;
}

export interface PostLoanState {
  check30CutoffDays: number; // Mặc định 60 ngày gần nhất (hoặc 0 = từ 01/01/2026)
  check30Records: Record<string, Check30Record>;
  revalOverrides: Record<string, RevalOverride>;
  insuranceTasks: InsuranceTask[];
  periodicTasks: PeriodicCheckTask[];
  pendingDocs: PendingDocTask[];
}

export const DEFAULT_POST_LOAN_STATE: PostLoanState = {
  check30CutoffDays: 60,
  check30Records: {},
  revalOverrides: {},
  insuranceTasks: [],
  periodicTasks: [],
  pendingDocs: [],
};
