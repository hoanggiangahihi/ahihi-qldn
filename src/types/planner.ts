export type RepaymentMethod = 'REDUCING_AGRI' | 'ANNUITY' | 'INTEREST_ONLY';

export type LegacyLoanPurpose = 'MUA_BDS' | 'XAY_SUA_NHA' | 'SXKD' | 'TIEU_DUNG_OTO' | 'THAU_CHI';

export type LoanPurpose =
  | 'MUA_NHA_DAT'
  | 'NOXH'
  | 'DO_DUNG_SINH_HOAT'
  | 'PT_DOI_SONG'
  | 'TIN_CHAP_LUONG'
  | 'PT_KINH_DOANH'
  | 'DAU_TU_XD_KD'
  | 'BS_VLD'
  | 'THAU_CHI_TSBD'
  | 'THAU_CHI_TIN_CHAP';

/** 1: hàng tháng, 3: hàng quý (3T), 6: 6 tháng/lần, 0: cuối kỳ (1 lần khi đáo hạn) */
export type RepaymentFrequency = 0 | 1 | 3 | 6;

export type IncomeCategory = 'LUONG' | 'KINH_DOANH' | 'KHAC';

export interface IncomeSource {
  id: string;
  label: string;
  category: IncomeCategory;
  monthlyAmount: number;
  docs: string[];
}

export interface FinancialPlanInput {
  id: string;
  customerName: string;
  phone?: string;
  updatedAt: string;
  purpose: LoanPurpose;
  hasPromo?: boolean;
  repaymentMethod: RepaymentMethod;
  loanAmount: number;
  totalCapitalNeed: number;
  collateralValue: number;
  promoRate: number;
  promoMonths: number;
  regularRate: number;
  termMonths: number;
  targetMonthlyPayment: number;
  incomeSources: IncomeSource[];
  existingDebtPayment: number;
  minLivingReserve: number;
  note?: string;
  principalFrequency?: RepaymentFrequency;
  interestFrequency?: RepaymentFrequency;
  graceMonths?: number;
  customPeriodicPrincipal?: number;
  overduePrincipalMultiplier?: number;
  lateInterestRate?: number;
  finalPrincipalSourceNote?: string;
}

export interface ContractClausesSummary {
  regularRate: number;
  overduePrincipalMultiplier: number;
  overduePrincipalRate: number;
  lateInterestRate: number;
  estimatedMonthlyOverdueInterest: number;
  mustStateInContract: string[];
}

export interface ForwardCalcResult {
  monthlyPrincipalPromo: number;
  lastMonthPrincipal: number;
  monthlyInterestPromo: number;
  totalPaymentPromo: number;
  remainingAfterPromo: number;
  monthlyPrincipalAfter: number;
  monthlyInterestAfter: number;
  totalPaymentAfter: number;
  effectivePromoMonths: number;
  hasAfterPromo: boolean;
  principalFrequency: RepaymentFrequency;
  interestFrequency: RepaymentFrequency;
  graceMonths: number;
  periodicPrincipalPromo: number;
  periodicPrincipalAfter: number;
  averageMonthlyPaymentPromo: number;
  averageMonthlyPaymentAfter: number;
  balloonPrincipal: number;
  hasBalloonPrincipal: boolean;
  scheduleSummaryLabel: string;
}

export interface ReverseCalcResult {
  feasible: boolean;
  monthlyInterestPromo: number;
  shortfall: number;
  suggestedMaxLoan: number;
  monthlyPrincipal: number;
  estimatedMonths: number;
  estimatedYears: number;
  remainingAfterPromo: number;
  monthlyInterestAfter: number;
  totalPaymentAfter: number;
}

export interface ScheduleRow {
  month: number;
  openingBalance: number;
  principal: number;
  interest: number;
  totalPayment: number;
  closingBalance: number;
  isPromo: boolean;
}

export interface DocumentGroup {
  title: string;
  items: string[];
}

export interface FinancialPlanResult {
  loanRatio: number;
  equityAmount: number;
  equityRatio: number;
  equityWarning: boolean;
  ltvRatio: number | null;
  forward: ForwardCalcResult;
  reverse: ReverseCalcResult;
  totalIncome: number;
  netIncomeAfterExistingDebt: number;
  coverageRatioPromo: number;
  dtiPromo: number;
  dtiAfter: number;
  remainingLivingPromo: number;
  remainingLivingAfter: number;
  assessment: 'GOOD' | 'WARNING' | 'RISK';
  assessmentReasons: string[];
  documents: DocumentGroup[];
  contractClauses: ContractClausesSummary;
  estimatedSavingsOverTerm: number;
}

export function createDefaultFinancialPlan(): FinancialPlanInput {
  return {
    id: `plan_${Date.now()}`,
    customerName: '',
    phone: '',
    updatedAt: new Date().toISOString(),
    purpose: 'MUA_NHA_DAT',
    hasPromo: false,
    repaymentMethod: 'REDUCING_AGRI',
    loanAmount: 3_500_000_000,
    totalCapitalNeed: 5_100_000_000,
    collateralValue: 0,
    promoRate: 8.8,
    promoMonths: 0,
    regularRate: 8.8,
    termMonths: 240,
    targetMonthlyPayment: 35_000_000,
    incomeSources: [
      {
        id: 'inc_1',
        label: 'Lương người vay',
        category: 'LUONG',
        monthlyAmount: 45_280_000,
        docs: ['Hợp đồng lao động', 'Xác nhận lương', 'Sổ phụ TK thanh toán'],
      },
      {
        id: 'inc_2',
        label: 'Lương vợ/chồng',
        category: 'LUONG',
        monthlyAmount: 35_150_000,
        docs: ['Hợp đồng lao động', 'Xác nhận lương', 'Sổ phụ TK thanh toán'],
      },
      {
        id: 'inc_3',
        label: 'Nguồn thu kinh doanh',
        category: 'KINH_DOANH',
        monthlyAmount: 0,
        docs: ['Giấy phép kinh doanh', 'Hóa đơn, hợp đồng …'],
      },
    ],
    existingDebtPayment: 19_500_000,
    minLivingReserve: 10_000_000,
    note: '',
    overduePrincipalMultiplier: 120,
    lateInterestRate: 5,
  };
}
