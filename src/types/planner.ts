export type RepaymentMethod = 'REDUCING_AGRI' | 'ANNUITY' | 'INTEREST_ONLY';

export type LoanPurpose = 'MUA_BDS' | 'XAY_SUA_NHA' | 'SXKD' | 'TIEU_DUNG_OTO';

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
}

export function createDefaultFinancialPlan(): FinancialPlanInput {
  return {
    id: `plan_${Date.now()}`,
    customerName: '',
    phone: '',
    updatedAt: new Date().toISOString(),
    purpose: 'MUA_BDS',
    repaymentMethod: 'REDUCING_AGRI',
    loanAmount: 3_500_000_000,
    totalCapitalNeed: 5_100_000_000,
    collateralValue: 0,
    promoRate: 7.5,
    promoMonths: 18,
    regularRate: 9.5,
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
  };
}
