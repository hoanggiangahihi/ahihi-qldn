export interface CollateralPledgeDetail {
  borrowerCif: string;
  loanBorrowerCif?: string; // custnoln (cột AF trong lncl05)
  borrowerName?: string; // custnm (cột I trong lncl05)
  pledgeNo?: string; // plgno (cột N)
  pledgeAmount?: number; // plgamt (cột P)
  guaranteeScope?: number; // prioavbldtl (cột AJ)
}

export interface CollateralRecord {
  clno: string; // Mã TSBD: 1401LCL... (cột C ở lncl05 / cột A ở file cũ)
  collateralType: string; // cltpcd / cltpcdnm: [Bất động sản], [Động sản], [Chứng chỉ tiền gửi]...
  ownerCif: string; // custseqownrno (13 số)
  ownerName: string; // ownr (cột G ở lncl05 / cột D ở file cũ)
  borrowerCif: string; // custseqclcustno (13 số)
  borrowerName: string; // custnm (cột I ở lncl05)
  extraBorrowerCifs?: string[]; // Trường hợp 1 TSBD dùng chung cho nhiều CIF vay
  appraisedValue: number; // apprvlu
  appraisedDate: string; // aprdt: YYYY-MM-DD
  expiryDate: string; // exprdt: YYYY-MM-DD
  insuranceAmount: number; // insramt
  insuranceDate: string; // insrdt: YYYY-MM-DD
  location: string; // clloc
  statusName: string; // clstscdnm
  pledgeNo: string; // plgno
  serialNo?: string; // seriano (cột BR ở lncl05 / cột BH ở file cũ)
  area?: number; // qtysz (cột BI ở lncl05 / cột Y ở file cũ)
  unit?: string; // unit (cột BP ở lncl05 / cột BF ở file cũ)
  pledgeAmount?: number; // plgamt (cột P trong lncl05)
  guaranteeScope?: number; // prioavbldtl (cột AJ trong lncl05)
  pledgeDetails?: CollateralPledgeDetail[]; // Chi tiết theo từng dòng thế chấp khi 1 clno dùng chung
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
