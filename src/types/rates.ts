export type RateCustomerSegment = 'CA_NHAN' | 'TO_CHUC';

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
