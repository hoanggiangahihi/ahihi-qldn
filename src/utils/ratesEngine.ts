import { createDefaultFinancialPlan } from '../types/planner';
import type {
  CreditRatingBand,
  DepositRateConfig,
  FtpConfig,
  FtpPricingAlert,
  FtpPricingInput,
  FtpPricingResult,
  FtpSellRow,
  FtpSensitivityRow,
  NimCalculationResult,
  RateCustomerSegment,
} from '../types/rates';
import { buildRepaymentSchedule, calculateFinancialPlan } from './loanCalculator';
import { formatDateVN } from './vn';
import { formatRateVN } from './workflowEngine';

export function createDefaultDepositRateConfig(): DepositRateConfig {
  return {
    docRef: '1247 & 1248/NHNo.HNI-KH&QLRR',
    effectiveDate: '2024-07-31',
    isDraftOldData: true,
    listedRows: [
      { id: 'dep_kkh', termLabel: 'KKH & < 1 tháng', individualRate: 0.2, orgRate: 0.2 },
      { id: 'dep_1_2t', termLabel: '1 – 2 tháng', individualRate: 1.7, orgRate: 1.6 },
      { id: 'dep_3_5t', termLabel: '3 – 5 tháng', individualRate: 2.0, orgRate: 1.9 },
      { id: 'dep_6_11t', termLabel: '6 – 11 tháng', individualRate: 3.0, orgRate: 2.9 },
      {
        id: 'dep_12_18t',
        termLabel: '12 – 18 tháng',
        individualRate: 4.7,
        orgRate: 4.2,
        isBenchmark12M: true,
      },
      { id: 'dep_24_36t', termLabel: '24 – 36 tháng', individualRate: 4.8, orgRate: 4.2 },
    ],
    vipCapNote:
      'Áp dụng 01 giao dịch ≥ 500 triệu (Cá nhân) hoặc ≥ 5 tỷ (Tổ chức). Hạng Gold / Platinum (QĐ 2345) đồng thời đáp ứng quy mô tiền gửi. Trường hợp NIM.NV < 0, TSC hỗ trợ FTP đảm bảo NIM.NV 0,1%/năm (<6T) và 0,2%/năm (6T–<12T).',
    vipCapRows: [
      {
        id: 'cap_kkh',
        termLabel: 'KKH & < 1 tháng',
        largeOrgMax: 0.3,
        largeIndMax: 0.3,
        vipOrgMax: 0.5,
        vipIndMax: 0.5,
      },
      {
        id: 'cap_1_3t',
        termLabel: '1T – < 3T',
        largeOrgMax: 2.2,
        largeIndMax: 2.2,
        vipOrgMax: 2.5,
        vipIndMax: 2.5,
      },
      {
        id: 'cap_3_6t',
        termLabel: '3T – < 6T',
        largeOrgMax: 2.7,
        largeIndMax: 2.7,
        vipOrgMax: 3.0,
        vipIndMax: 3.0,
      },
      {
        id: 'cap_6_12t',
        termLabel: '6T – < 12T',
        largeOrgMax: 3.5,
        largeIndMax: 3.5,
        vipOrgMax: 4.0,
        vipIndMax: 4.0,
      },
      {
        id: 'cap_12_24t',
        termLabel: '12T – < 24T',
        largeOrgMax: 4.7,
        largeIndMax: 4.8,
        vipOrgMax: 4.8,
        vipIndMax: 4.9,
      },
      {
        id: 'cap_24t_plus',
        termLabel: 'Từ 24T trở lên',
        largeOrgMax: 4.8,
        largeIndMax: 4.9,
        vipOrgMax: 4.9,
        vipIndMax: 5.0,
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultFtpConfig(): FtpConfig {
  return {
    docRef: '17529/NHNo-ALCO (Bán vốn) & 1251/1469/NHNo.HNI (Mua vốn)',
    effectiveDate: '2026-10-09',
    isDraftOldData: false,
    adjustRuleNote:
      'Giá bán vốn VND theo VB 17529/NHNo-ALCO (08/10/2026), áp dụng cho khoản giải ngân từ 09/10/2026. Kỳ xác định lại FTP bán: Vay ≤ 12T (DN1–DN6) tối đa 03 tháng; Vay > 12T (DN7–DN12) tối đa 06 tháng (ngày mùng 5 đầu kỳ điều chỉnh). Lưu ý CV 21043/NHNo-ALCO (27/11/2026): bắt buộc khai báo đầy đủ kỳ định lại lãi suất trên IPCAS để tránh bị thu phí FTP bán bổ sung. Bảng FTP mua vốn (NV1–NV13) tạm giữ mốc 09/2024 chờ cập nhật mới.',
    sellRows: [
      { id: 'ftp_dn1', code: 'DN1', termLabel: 'Đến 3T', segment: 'CA_NHAN', rate: 5.8, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn2', code: 'DN2', termLabel: 'Đến 3T', segment: 'TO_CHUC', rate: 5.8, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn3', code: 'DN3', termLabel: 'Trên 3T – 6T', segment: 'CA_NHAN', rate: 6.3, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn4', code: 'DN4', termLabel: 'Trên 3T – 6T', segment: 'TO_CHUC', rate: 6.3, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn5', code: 'DN5', termLabel: 'Trên 6T – 12T', segment: 'CA_NHAN', rate: 6.8, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn6', code: 'DN6', termLabel: 'Trên 6T – 12T', segment: 'TO_CHUC', rate: 6.8, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn7', code: 'DN7', termLabel: 'Trên 12T – 36T', segment: 'CA_NHAN', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn8', code: 'DN8', termLabel: 'Trên 12T – 36T', segment: 'TO_CHUC', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn9', code: 'DN9', termLabel: 'Trên 36T – 60T', segment: 'CA_NHAN', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn10', code: 'DN10', termLabel: 'Trên 36T – 60T', segment: 'TO_CHUC', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn11', code: 'DN11', termLabel: 'Trên 60T', segment: 'CA_NHAN', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn12', code: 'DN12', termLabel: 'Trên 60T', segment: 'TO_CHUC', rate: 7.3, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn13', code: 'DN13', termLabel: 'Thấu chi', segment: 'CA_NHAN', rate: 6.8, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn14', code: 'DN14', termLabel: 'Thấu chi', segment: 'TO_CHUC', rate: 6.8, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn15', code: 'DN15', termLabel: 'Thẻ tín dụng', segment: 'CA_NHAN', rate: 3.3, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn16', code: 'DN16', termLabel: 'Dư nợ đặc thù', segment: 'CHUNG', rate: 3.3, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_tm', code: 'TM', termLabel: 'Tồn quỹ tiền mặt', segment: 'CHUNG', rate: 3.0, adjustCycle: 'Theo TB TGĐ' },
    ],
    buyRows: [
      { id: 'ftp_nv1', code: 'NV1', termLabel: 'KKH & < 1T', segment: 'CA_NHAN', rate: 2.7 },
      { id: 'ftp_nv2', code: 'NV2', termLabel: 'KKH & < 1T', segment: 'TO_CHUC', rate: 2.4 },
      { id: 'ftp_nv3', code: 'NV3', termLabel: '1T – < 3T', segment: 'CA_NHAN', rate: 2.7 },
      { id: 'ftp_nv4', code: 'NV4', termLabel: '1T – < 3T', segment: 'TO_CHUC', rate: 2.9 },
      { id: 'ftp_nv5', code: 'NV5', termLabel: '3T – < 6T', segment: 'CA_NHAN', rate: 3.1 },
      { id: 'ftp_nv6', code: 'NV6', termLabel: '3T – < 6T', segment: 'TO_CHUC', rate: 3.1 },
      { id: 'ftp_nv7', code: 'NV7', termLabel: '6T – < 12T', segment: 'CA_NHAN', rate: 3.8 },
      { id: 'ftp_nv8', code: 'NV8', termLabel: '6T – < 12T', segment: 'TO_CHUC', rate: 3.8 },
      { id: 'ftp_nv9', code: 'NV9', termLabel: '12T', segment: 'CA_NHAN', rate: 5.2 },
      { id: 'ftp_nv10', code: 'NV10', termLabel: '12T', segment: 'TO_CHUC', rate: 5.1 },
      { id: 'ftp_nv11', code: 'NV11', termLabel: 'Trên 12T', segment: 'CA_NHAN', rate: 5.2 },
      { id: 'ftp_nv12', code: 'NV12', termLabel: 'Trên 12T', segment: 'TO_CHUC', rate: 5.1 },
      { id: 'ftp_nv13', code: 'NV13', termLabel: 'KBNN, Ký quỹ, VCD, TCTD...', segment: 'CHUNG', rate: 1.0 },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function getBenchmark12MDepositRate(config: DepositRateConfig): number {
  const row =
    config.listedRows.find((r) => r.isBenchmark12M) ||
    config.listedRows.find((r) => r.termLabel.includes('12'));
  return row ? row.individualRate : 0;
}

export function buildDepositListedZaloText(
  config: DepositRateConfig,
  segment: RateCustomerSegment = 'CA_NHAN'
): string {
  const who = segment === 'CA_NHAN' ? 'Khách hàng Cá nhân' : 'Khách hàng Tổ chức';
  const lines = config.listedRows.map((r) => {
    const rate = segment === 'CA_NHAN' ? r.individualRate : r.orgRate;
    return `  • ${r.termLabel}: ${formatRateVN(rate)}%/năm`;
  });
  const effLine = config.effectiveDate
    ? `(Biểu lãi suất niêm yết áp dụng từ ${formatDateVN(config.effectiveDate)}, lãi suất thực tế theo quy định Agribank tại thời điểm gửi)`
    : '';
  return [
    `Em gửi mình biểu lãi suất tiền gửi tiết kiệm niêm yết (lĩnh lãi cuối kỳ) dành cho ${who} tại Agribank:`,
    ...lines,
    effLine,
  ]
    .filter(Boolean)
    .join('\n');
}

export function calculateNim(params: {
  mode: 'CHO_VAY' | 'HUY_DONG';
  rowId: string;
  offeredRate: number;
  ftpConfig: FtpConfig;
}): NimCalculationResult | null {
  const { mode, rowId, offeredRate, ftpConfig } = params;

  if (mode === 'CHO_VAY') {
    const row = ftpConfig.sellRows.find((r) => r.id === rowId);
    if (!row) return null;
    const nim = Math.round((offeredRate - row.rate) * 100) / 100;
    const status: NimCalculationResult['status'] =
      nim < 0 ? 'NEGATIVE' : nim < 1.25 ? 'WARNING' : 'GOOD';
    const statusLabel =
      status === 'NEGATIVE'
        ? 'Âm biên cho vay (LSCV < FTP bán)'
        : status === 'WARNING'
          ? 'Biên mỏng (< 1,25%/năm)'
          : 'Biên sinh lời tốt (≥ 1,25%/năm)';

    const hints: string[] = [];
    if (['DN7', 'DN8', 'DN9', 'DN10', 'DN11', 'DN12'].includes(row.code)) {
      if (nim >= 1.5) {
        hints.push(
          'Đạt ngưỡng NIM.DN tối thiểu 1,50%/năm (gói 938 kỳ 12T/18T) và 1,25%/năm (kỳ 6T).'
        );
      } else if (nim >= 1.25) {
        hints.push(
          'Đạt ngưỡng NIM.DN tối thiểu 1,25%/năm (gói 938 kỳ 6T); thấp hơn mốc 1,50% của kỳ 12T/18T.'
        );
      } else {
        hints.push(
          'Thấp hơn ngưỡng NIM.DN tối thiểu gói 938 (1,25%–1,50%/năm) — kiểm tra FTP đặc thù.'
        );
      }
      if (nim <= 1.5) {
        hints.push(
          'Chênh lệch LSCV − FTP bán ≤ 1,5%/năm: khớp điều kiện mã ưu đãi phí CN-7399-2024-TH2 (giảm 1,5% GBV nếu thuộc gói Trả nợ TCTD khác).'
        );
      }
    } else if (['DN1', 'DN2', 'DN3', 'DN4', 'DN5', 'DN6'].includes(row.code) && nim <= 2.0) {
      hints.push(
        'Chênh lệch LSCV − FTP bán ≤ 2,0%/năm: khớp điều kiện mã ưu đãi phí CN-7399-2024-TH1 (giảm 1,0% GBV nếu thuộc gói Trả nợ TCTD khác).'
      );
    }

    return {
      mode,
      ftpCode: row.code,
      ftpLabel: row.termLabel,
      ftpRate: row.rate,
      offeredRate,
      nim,
      status,
      statusLabel,
      hints,
    };
  }

  const row = ftpConfig.buyRows.find((r) => r.id === rowId);
  if (!row) return null;
  const nim = Math.round((row.rate - offeredRate) * 100) / 100;
  const status: NimCalculationResult['status'] =
    nim < 0 ? 'NEGATIVE' : nim < 0.2 ? 'WARNING' : 'GOOD';
  const statusLabel =
    status === 'NEGATIVE'
      ? 'Âm biên huy động (LS chào > FTP mua)'
      : status === 'WARNING'
        ? 'Biên huy động mỏng (< 0,20%/năm)'
        : 'Biên huy động tốt (≥ 0,20%/năm)';

  const hints: string[] = [];
  if (nim < 0) {
    hints.push(
      'NIM.NV âm — kiểm tra chính sách KH lớn / VIP (TSC hỗ trợ FTP đảm bảo NIM.NV 0,1% cho <6T và 0,2% cho 6T–<12T nếu đủ điều kiện).'
    );
  } else {
    hints.push('Biên huy động dương so với giá mua vốn nội bộ hiện hành.');
  }

  return {
    mode,
    ftpCode: row.code,
    ftpLabel: row.termLabel,
    ftpRate: row.rate,
    offeredRate,
    nim,
    status,
    statusLabel,
    hints,
  };
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

export function migrateFtpConfig(existing: FtpConfig): { config: FtpConfig; changed: boolean } {
  const isLegacy =
    existing.isDraftOldData === true || existing.docRef.includes('1251 & 1469');
  if (!isLegacy) {
    return { config: existing, changed: false };
  }
  const latest = createDefaultFtpConfig();
  return {
    config: {
      ...latest,
      buyRows: existing.buyRows && existing.buyRows.length > 0 ? existing.buyRows : latest.buyRows,
      updatedAt: new Date().toISOString(),
    },
    changed: true,
  };
}

export const CREDIT_RATING_EL_MAP: Record<
  Exclude<CreditRatingBand, 'CUSTOM'>,
  { label: string; elRate: number }
> = {
  A1_A4: { label: 'Hạng A1 – A4 (Rủi ro thấp)', elRate: 0.25 },
  A5_A8: { label: 'Hạng A5 – A8 (Trung bình)', elRate: 0.45 },
  A9_A12: { label: 'Hạng A9 – A12 (Rủi ro cao hơn)', elRate: 0.85 },
};

export function resolveFtpSellRowByTerm(
  ftpConfig: FtpConfig,
  segment: RateCustomerSegment,
  termMonths: number
): FtpSellRow | undefined {
  let targetCode: string;
  if (termMonths <= 3) {
    targetCode = segment === 'CA_NHAN' ? 'DN1' : 'DN2';
  } else if (termMonths <= 6) {
    targetCode = segment === 'CA_NHAN' ? 'DN3' : 'DN4';
  } else if (termMonths <= 12) {
    targetCode = segment === 'CA_NHAN' ? 'DN5' : 'DN6';
  } else if (termMonths <= 36) {
    targetCode = segment === 'CA_NHAN' ? 'DN7' : 'DN8';
  } else if (termMonths <= 60) {
    targetCode = segment === 'CA_NHAN' ? 'DN9' : 'DN10';
  } else {
    targetCode = segment === 'CA_NHAN' ? 'DN11' : 'DN12';
  }
  return (
    ftpConfig.sellRows.find((r) => r.code === targetCode) ||
    ftpConfig.sellRows.find((r) => r.segment === segment || r.segment === 'CHUNG') ||
    ftpConfig.sellRows[0]
  );
}

export function createDefaultFtpPricingInput(ftpConfig: FtpConfig): FtpPricingInput {
  const row = resolveFtpSellRowByTerm(ftpConfig, 'CA_NHAN', 180);
  return {
    segment: 'CA_NHAN',
    loanAmount: 2_000_000_000,
    termMonths: 180,
    promoMonths: 18,
    promoRate: 8.5,
    regularRate: 9.5,
    floorRate: 7.8,
    repaymentMethod: 'REDUCING_AGRI',
    ftpRowId: row?.id || 'ftp_dn11',
    ftpBaseRate: row?.rate ?? 7.3,
    ftpOverride: false,
    liquidityPremium: 0.75,
    cirRate: 0.85,
    ratingBand: 'A5_A8',
    elRate: 0.45,
    nonInterestFeeRate: 0.25,
    targetNetNim: 1.2,
    marketCeilingRate: 9.8,
  };
}

export function calculateFtpPricing(input: FtpPricingInput): FtpPricingResult {
  const termMonths = Math.max(1, Math.round(input.termMonths || 1));
  const promoMonths = Math.max(0, Math.min(termMonths, Math.round(input.promoMonths || 0)));
  const loanAmount = Math.max(0, input.loanAmount || 0);

  const totalFtp = round2(input.ftpBaseRate + input.liquidityPremium);
  const breakEvenBeforeFee = round2(totalFtp + input.cirRate + input.elRate);
  const breakEvenAfterFee = round2(breakEvenBeforeFee - input.nonInterestFeeRate);

  const initialRate = promoMonths > 0 ? input.promoRate : input.regularRate;
  const expectedGrossNim = round2(initialRate - totalFtp);
  const expectedNetNim = round2(initialRate - breakEvenAfterFee);

  const optimalRate = round2(Math.max(input.floorRate, breakEvenAfterFee + input.targetNetNim));
  const negotiationMin = round2(Math.max(input.floorRate, breakEvenAfterFee));
  const negotiationMax = round2(
    Math.max(
      negotiationMin,
      Math.min(input.marketCeilingRate, Math.max(optimalRate + 0.3, initialRate))
    )
  );

  const planInput = {
    ...createDefaultFinancialPlan(),
    loanAmount,
    termMonths,
    promoMonths,
    promoRate: input.promoRate,
    regularRate: input.regularRate,
    repaymentMethod: input.repaymentMethod,
  };
  const plan = calculateFinancialPlan(planInput);
  const schedule = buildRepaymentSchedule(planInput);

  let promoBalSum = 0;
  let promoNetProfitSum = 0;
  let year1BalSum = 0;
  let year1MonthsCount = 0;
  let fullBalSum = 0;
  let fullGrossNimWeightedSum = 0;
  let fullNetNimWeightedSum = 0;
  let fullNetProfitSum = 0;
  let customerTotalInterest = 0;

  for (let i = 0; i < schedule.length; i++) {
    const row = schedule[i];
    const m = row.month;
    const opening = row.openingBalance;
    customerTotalInterest += row.interest;
    const monthRate = m <= promoMonths ? input.promoRate : input.regularRate;
    const monthGrossNim = monthRate - totalFtp;
    const monthNetNim = monthRate - breakEvenAfterFee;

    fullBalSum += opening;
    fullGrossNimWeightedSum += opening * monthGrossNim;
    fullNetNimWeightedSum += opening * monthNetNim;
    fullNetProfitSum += (opening * (monthNetNim / 100)) / 12;

    if (m <= promoMonths) {
      promoBalSum += opening;
      promoNetProfitSum += (opening * (monthNetNim / 100)) / 12;
    }

    if (m <= 12) {
      year1BalSum += opening;
      year1MonthsCount += 1;
    }
  }

  const promoAvgBalance = promoMonths > 0 ? Math.round(promoBalSum / promoMonths) : 0;
  const promoNetProfit = Math.round(promoNetProfitSum);

  const year1AvgBalance = year1MonthsCount > 0 ? Math.round(year1BalSum / year1MonthsCount) : 0;
  const year1Fraction = year1MonthsCount / 12;
  const year1NetProfit = Math.round(year1AvgBalance * (expectedNetNim / 100) * year1Fraction);

  const fullTermAvgBalance = schedule.length > 0 ? Math.round(fullBalSum / schedule.length) : 0;
  const fullTermGrossNim = fullBalSum > 0 ? round2(fullGrossNimWeightedSum / fullBalSum) : 0;
  const fullTermNetNim = fullBalSum > 0 ? round2(fullNetNimWeightedSum / fullBalSum) : 0;
  const fullTermNetProfit = Math.round(fullNetProfitSum);

  const buildSensitivityRow = (
    key: FtpSensitivityRow['key'],
    label: string,
    rate: number,
    isOptimal?: boolean
  ): FtpSensitivityRow => {
    const r = round2(rate);
    const grossNim = round2(r - totalFtp);
    const netNim = round2(r - breakEvenAfterFee);
    const y1Profit = Math.round(year1AvgBalance * (netNim / 100) * year1Fraction);
    return {
      key,
      label,
      rate: r,
      grossNim,
      netNim,
      year1NetProfit: y1Profit,
      isOptimal,
    };
  };

  const sensitivityRows: FtpSensitivityRow[] = [
    buildSensitivityRow('BREAKEVEN', 'Điểm Hòa vốn (sau phí)', breakEvenAfterFee),
    buildSensitivityRow('EXPECTED', 'Lãi suất Dự kiến Hiện tại', initialRate),
    buildSensitivityRow('OPTIMAL', 'Đề xuất Tối ưu (Mục tiêu NIM)', optimalRate, true),
    buildSensitivityRow('PLUS_50BPS', 'Kịch bản Cộng thêm +0,50%', optimalRate + 0.5),
  ];

  const alerts: FtpPricingAlert[] = [];
  if (initialRate < input.floorRate) {
    alerts.push({
      level: 'ERROR',
      text: `Lãi suất dự kiến (${formatRateVN(initialRate)}%) đang thấp hơn Sàn quy định (${formatRateVN(input.floorRate)}%). Cần nâng LSCV hoặc chọn gói phù hợp.`,
    });
  }
  if (expectedNetNim < 0) {
    alerts.push({
      level: 'ERROR',
      text: `NIM Ròng kỳ đầu bị âm (${formatRateVN(expectedNetNim)}%). Khoản vay chưa đủ bù Tổng FTP (${formatRateVN(totalFtp)}%), CIR và EL.`,
    });
  } else if (expectedNetNim < input.targetNetNim) {
    alerts.push({
      level: 'WARNING',
      text: `NIM Ròng kỳ đầu (${formatRateVN(expectedNetNim)}%) mỏng hơn mục tiêu (${formatRateVN(input.targetNetNim)}%). Nên đàm phán lên ${formatRateVN(optimalRate)}% hoặc bán chéo dịch vụ ngoài lãi.`,
    });
  }

  if (optimalRate > input.marketCeilingRate) {
    alerts.push({
      level: 'WARNING',
      text: `LS Đề xuất Tối ưu (${formatRateVN(optimalRate)}%) vượt Trần cạnh tranh (${formatRateVN(input.marketCeilingRate)}%). Gợi ý: tăng thu phí ngoài lãi (bảo hiểm, TKTT, dịch vụ) để hạ điểm hòa vốn thay vì giảm biên.`,
    });
  }

  alerts.push({
    level: 'INFO',
    text: 'Lưu ý CV 21043/NHNo-ALCO: Bắt buộc khai báo đầy đủ kỳ định lại lãi suất trên IPCAS khi giải ngân để tránh bị áp phí FTP bán bổ sung.',
  });

  const status: FtpPricingResult['status'] =
    initialRate < input.floorRate || expectedNetNim < 0
      ? 'NEGATIVE'
      : expectedNetNim < input.targetNetNim || optimalRate > input.marketCeilingRate
        ? 'WARNING'
        : 'GOOD';

  return {
    totalFtp,
    breakEvenBeforeFee,
    breakEvenAfterFee,
    expectedGrossNim,
    expectedNetNim,
    optimalRate,
    negotiationMin,
    negotiationMax,
    promoAvgBalance,
    promoNetProfit,
    year1AvgBalance,
    year1NetProfit,
    fullTermAvgBalance,
    fullTermGrossNim,
    fullTermNetNim,
    fullTermNetProfit,
    customerFirstMonthPayment: plan.forward.totalPaymentPromo,
    customerAfterPromoPayment: plan.forward.totalPaymentAfter,
    customerTotalInterest: Math.round(customerTotalInterest),
    sensitivityRows,
    status,
    alerts,
  };
}
