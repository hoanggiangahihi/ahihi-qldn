import type { RepaymentMethod } from './planner';

export type RateCustomerSegment = 'CA_NHAN' | 'TO_CHUC';

export type CreditRatingBand = 'A1_A4' | 'A5_A8' | 'A9_A12' | 'CUSTOM';

export interface DepositRateRow {
  id: string;
  termLabel: string;
  individualRate: number;
  orgRate: number;
  isBenchmark12M?: boolean;
}

export interface DepositVipCapRow {
  id: string;
  termLabel: string;
  largeOrgMax: number;
  largeIndMax: number;
  vipOrgMax: number;
  vipIndMax: number;
}

export interface DepositRateConfig {
  docRef: string;
  effectiveDate: string; // YYYY-MM-DD
  isDraftOldData?: boolean;
  listedRows: DepositRateRow[];
  vipCapNote: string;
  vipCapRows: DepositVipCapRow[];
  updatedAt: string;
}

export interface FtpSellRow {
  id: string;
  code: string;
  termLabel: string;
  segment: RateCustomerSegment | 'CHUNG';
  rate: number;
  adjustCycle: string;
}

export interface FtpBuyRow {
  id: string;
  code: string;
  termLabel: string;
  segment: RateCustomerSegment | 'CHUNG';
  rate: number;
}

export interface FtpConfig {
  docRef: string;
  effectiveDate: string; // YYYY-MM-DD
  isDraftOldData?: boolean;
  adjustRuleNote: string;
  sellRows: FtpSellRow[];
  buyRows: FtpBuyRow[];
  updatedAt: string;
}

export interface NimCalculationResult {
  mode: 'CHO_VAY' | 'HUY_DONG';
  ftpCode: string;
  ftpLabel: string;
  ftpRate: number;
  offeredRate: number;
  nim: number;
  status: 'GOOD' | 'WARNING' | 'NEGATIVE';
  statusLabel: string;
  hints: string[];
}

export interface FtpPricingInput {
  segment: RateCustomerSegment;
  packageId?: string;
  loanAmount: number;
  termMonths: number;
  promoMonths: number;
  promoRate: number;
  regularRate: number;
  floorRate: number;
  repaymentMethod: RepaymentMethod;
  ftpRowId: string;
  ftpBaseRate: number;
  ftpOverride?: boolean;
  liquidityPremium: number;
  cirRate: number;
  ratingBand: CreditRatingBand;
  elRate: number;
  nonInterestFeeRate: number;
  targetNetNim: number;
  marketCeilingRate: number;
}

export interface FtpPricingScenario {
  id: string;
  name: string;
  input: FtpPricingInput;
  createdAt: string;
  updatedAt: string;
}

export interface FtpSensitivityRow {
  key: 'BREAKEVEN' | 'EXPECTED' | 'OPTIMAL' | 'PLUS_50BPS';
  label: string;
  rate: number;
  grossNim: number;
  netNim: number;
  year1NetProfit: number;
  isOptimal?: boolean;
}

export interface FtpPricingAlert {
  level: 'ERROR' | 'WARNING' | 'INFO';
  text: string;
}

export interface FtpPricingResult {
  totalFtp: number;
  breakEvenBeforeFee: number;
  breakEvenAfterFee: number;
  expectedGrossNim: number;
  expectedNetNim: number;
  optimalRate: number;
  negotiationMin: number;
  negotiationMax: number;
  promoAvgBalance: number;
  promoNetProfit: number;
  year1AvgBalance: number;
  year1NetProfit: number;
  fullTermAvgBalance: number;
  fullTermGrossNim: number;
  fullTermNetNim: number;
  fullTermNetProfit: number;
  customerFirstMonthPayment: number;
  customerAfterPromoPayment: number;
  customerTotalInterest: number;
  sensitivityRows: FtpSensitivityRow[];
  status: 'GOOD' | 'WARNING' | 'NEGATIVE';
  alerts: FtpPricingAlert[];
}
