import type {
  DepositRateConfig,
  FtpConfig,
  NimCalculationResult,
  RateCustomerSegment,
} from '../types/rates';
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
    docRef: '1251 & 1469/NHNo.HNI-KH&QLRR',
    effectiveDate: '2024-09-09',
    isDraftOldData: true,
    adjustRuleNote:
      'Kỳ xác định lại FTP bán: Vay ≤ 12T (DN1–DN6) tối đa 03 tháng; Vay > 12T (DN7–DN12) tối đa 06 tháng; Thấu chi / Thẻ / Đặc thù / Tiền mặt theo thông báo TGĐ. Ngày xác định lại FTP bán: ngày mùng 5 đầu kỳ điều chỉnh tiếp theo (tương ứng ngày định lại LSCV).',
    sellRows: [
      { id: 'ftp_dn1', code: 'DN1', termLabel: 'Đến 3T', segment: 'CA_NHAN', rate: 3.6, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn2', code: 'DN2', termLabel: 'Đến 3T', segment: 'TO_CHUC', rate: 3.6, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn3', code: 'DN3', termLabel: 'Trên 3T – 6T', segment: 'CA_NHAN', rate: 4.3, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn4', code: 'DN4', termLabel: 'Trên 3T – 6T', segment: 'TO_CHUC', rate: 4.3, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn5', code: 'DN5', termLabel: 'Trên 6T – 12T mới', segment: 'CA_NHAN', rate: 5.5, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn6', code: 'DN6', termLabel: 'Trên 6T – 12T mới', segment: 'TO_CHUC', rate: 5.3, adjustCycle: 'Tối đa 3T' },
      { id: 'ftp_dn7', code: 'DN7', termLabel: 'Trên 12T – 36T', segment: 'CA_NHAN', rate: 5.5, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn8', code: 'DN8', termLabel: 'Trên 12T – 36T', segment: 'TO_CHUC', rate: 5.7, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn9', code: 'DN9', termLabel: 'Trên 36T – 60T', segment: 'CA_NHAN', rate: 5.6, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn10', code: 'DN10', termLabel: 'Trên 36T – 60T', segment: 'TO_CHUC', rate: 5.8, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn11', code: 'DN11', termLabel: 'Trên 60T', segment: 'CA_NHAN', rate: 5.7, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn12', code: 'DN12', termLabel: 'Trên 60T', segment: 'TO_CHUC', rate: 5.9, adjustCycle: 'Tối đa 6T' },
      { id: 'ftp_dn13', code: 'DN13', termLabel: 'Thấu chi', segment: 'CA_NHAN', rate: 3.7, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn14', code: 'DN14', termLabel: 'Thấu chi', segment: 'TO_CHUC', rate: 3.7, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn15', code: 'DN15', termLabel: 'Thẻ tín dụng', segment: 'CA_NHAN', rate: 3.3, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_dn16', code: 'DN16', termLabel: 'Dư nợ đặc thù / NQ30a', segment: 'CHUNG', rate: 3.3, adjustCycle: 'Theo TB TGĐ' },
      { id: 'ftp_tm', code: 'TM', termLabel: 'Tồn quỹ tiền mặt', segment: 'CHUNG', rate: 2.7, adjustCycle: 'Theo TB TGĐ' },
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
