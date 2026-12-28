export type PolicyCategory =
  | 'CHO_VAY_THONG_THUONG'
  | 'CHO_VAY_CAM_CO'
  | 'CHO_VAY_NOXH'
  | 'CHO_VAY_TRA_NO_TCTD_KHAC'
  | 'CHO_VAY_TIN_CHAP'
  | 'CHO_VAY_THAU_CHI'
  | 'TSBD'
  | 'FTP_LAI_SUAT';

export type PolicyStatus = 'ACTIVE' | 'DRAFT_TEMPLATE';

export type CollateralTypeKey =
  | 'BDS'
  | 'SO_TIET_KIEM'
  | 'O_TO'
  | 'MAY_MOC'
  | 'KHONG_TSBD'
  | 'KHAC';

export interface PolicyRuleItem {
  id: string;
  category: PolicyCategory;
  title: string;
  docRef: string;
  effectiveDate: string; // YYYY-MM-DD hoặc mô tả ngắn
  replacesDocRef?: string;
  status: PolicyStatus;
  summary: string;
  keyNumbers: string;
  conditions: string;
  exclusions: string;
  internalNote: string;
  collateralTypes?: CollateralTypeKey[];
  updatedAt: string;
}

export interface CollateralLtvRule {
  id: string;
  collateralType: CollateralTypeKey;
  label: string;
  maxLtvPercent: number;
  valuationCycleMonths?: number;
  docRef: string;
  note: string;
}

export interface SituationFilterInput {
  segment: 'CA_NHAN' | 'TO_CHUC';
  category: PolicyCategory;
  collateralType: CollateralTypeKey;
  collateralValue: number;
  loanAmount: number;
}

export interface SituationMatchResult {
  matchedRules: PolicyRuleItem[];
  collateralRule: CollateralLtvRule | null;
  maxLoanByLtv: number;
  actualLtvPercent: number | null;
  isOverLtv: boolean;
  warnings: string[];
}

export interface ContextualNoteItem {
  id: string;
  level: 'danger' | 'warn' | 'info';
  title: string;
  detail: string;
  docRef?: string;
}
