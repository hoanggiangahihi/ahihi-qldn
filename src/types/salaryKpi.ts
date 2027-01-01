export type SalaryRoleKey = 'CBTD' | 'GDV' | 'KIEM_SOAT' | 'LANH_DAO_PGD';

export interface OfficerSalaryProfile {
  officerName: string;
  officerCode: string;
  roleKey: SalaryRoleKey;
  workGroup: 1 | 2 | 3;
  cmnvLevel: 1 | 2 | 3;
  mtn: number;
  pc: number;
  mvt: number;
  kvt: number;
  a1: number;
  a2: number;
  tKpi: number;
  tCm: number;
  nextA1Date?: string;
}

export type KpiLimitType = 'NORMAL' | 'CAP_GROWTH' | 'RISK_LIMIT';

export interface KpiTargetItem {
  key: string;
  label: string;
  unit: string;
  limitType?: KpiLimitType;
  isLimit: boolean;
  components?: string;
  guideNote?: string;
  weight: number;
  plan: number;
  actual: number;
}

export interface MonthlyWorkTaskItem {
  id: string;
  sourceKey?: string;
  title: string;
  docRef?: string;
  complexity: 1 | 2 | 3 | 4 | 5;
  dueDate: string;
  status: 'OPEN' | 'DONE';
  evidence?: string;
  note?: string;
  completedDate?: string;
}

export interface MonthlySalaryEvalState {
  month: string; // YYYY-MM
  nTc: number;
  nTt: number;
  nLeaveFull: number;
  nStudyFail: number;
  dKl: number;
  dCl: number;
  dTd: number;
  dTr: number;
  kpis: KpiTargetItem[];
  tasks: MonthlyWorkTaskItem[];
  note: string;
  lastSyncedFromWorkbenchAt?: string;
}

export interface SalaryKpiState {
  profile: OfficerSalaryProfile;
  months: Record<string, MonthlySalaryEvalState>;
}

export interface KhoanLuongAssignmentPayload {
  schema: 'agribank_khoan_luong_v1';
  kind: 'PGD_ASSIGNMENT';
  exportedAt: string;
  month: string;
  officerCode: string;
  officerName: string;
  roleKey: SalaryRoleKey;
  workGroup: 1 | 2 | 3;
  cmnvLevel: 0 | 1 | 2 | 3;
  salaryProfile: {
    ngachA1: string;
    bacA1: number;
    ngachA2: string;
    bacA2: number;
    allowances: string[];
    mtn: number;
    mvt: number;
    pc: number;
    kvt: number;
    a1: number;
    a2: number;
  };
  weights: { tKpi: number; tCm: number };
  kpiTargets: KpiTargetItem[];
  assignedTasks: MonthlyWorkTaskItem[];
}

export interface KhoanLuongSelfEvalPayload {
  schema: 'agribank_khoan_luong_v1';
  kind: 'OFFICER_SELF_EVAL';
  exportedAt: string;
  month: string;
  officerCode: string;
  officerName: string;
  kpiSelfActuals: Array<{ key: string; actual: number }>;
  completedTasks: MonthlyWorkTaskItem[];
  selfScores: {
    dKpi: number;
    dCm: number;
    dKl: number;
    dCl: number;
    dTd: number;
    dTr: number;
    dCv: number;
    hCv: number;
  };
  note: string;
}
