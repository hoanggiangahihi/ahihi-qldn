import type { LoanPurpose, LegacyLoanPurpose } from './planner';
import type { PolicyRuleItem } from './policy';
import type { DepositRateConfig, FtpConfig, FtpPricingScenario } from './rates';

export type PromoGroup =
  | 'TRUNG_DAI_HAN_SXKD_DS'
  | 'TRA_NO_TCTD_KHAC'
  | 'NGAN_HAN_SXKD'
  | 'TRUNG_DAI_HAN_BDS'
  | 'TIEU_DUNG'
  | 'ND55_NONG_NGHIEP'
  | 'LS_THONG_THUONG'
  | 'DOANH_NGHIEP';

export interface PromoRateTier {
  id: string;
  months: number;
  rate: number;
  minTermMonths?: number;
  note?: string;
  label?: string; // Nhãn hiển thị riêng (dùng cho bậc sàn LSCV không phải ưu đãi cố định)
}

export interface PromoPackage {
  id: string;
  name: string;
  group: PromoGroup;
  docRef: string;
  tiers: PromoRateTier[];
  regularRate: number;
  floatFormula: string;
  prepaymentFee: string;
  conditions: string;
  internalNote?: string;
  validFrom: string; // YYYY-MM-DD
  validTo: string; // YYYY-MM-DD
  updatedAt: string;
}

export interface QuickNote {
  id: string;
  customerName: string;
  phone: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StepSubItem {
  id: string;
  text: string;
  done: boolean;
  note?: string;
}

export interface PipelineStep {
  stepNumber: number;
  title: string;
  items: StepSubItem[];
  stepNote?: string;
}

export type LoanCaseStatus = 'ACTIVE' | 'DISBURSED' | 'CANCELLED';

export interface AgreedTerms {
  collateralDesc: string;
  packageName: string;
  feeAndInsurance: string;
  appointmentDate: string;
  missingDocsNote: string;
  extraNote: string;
}

export interface LoanCase {
  id: string;
  customerName: string;
  phone: string;
  loanAmount: number;
  termMonths: number;
  promoRate: number;
  promoMonths: number;
  regularRate: number;
  purpose: LoanPurpose | LegacyLoanPurpose;
  agreedTerms: AgreedTerms;
  steps: PipelineStep[];
  status: LoanCaseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BankScreenItem {
  id: string;
  code: string;
  title: string;
  category: string;
  note: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceData {
  promoPackages: PromoPackage[];
  quickNotes: QuickNote[];
  loanCases: LoanCase[];
  depositRates?: DepositRateConfig;
  ftpConfig?: FtpConfig;
  ftpScenarios?: FtpPricingScenario[];
  bankScreens?: BankScreenItem[];
  customDocTypes?: string[];
  policyRules?: PolicyRuleItem[];
}
