import { describe, expect, it } from 'vitest';
import {
  buildDepositListedZaloText,
  calculateFtpPricing,
  calculateNim,
  createDefaultDepositRateConfig,
  createDefaultFtpConfig,
  createDefaultFtpPricingInput,
  getBenchmark12MDepositRate,
  migrateFtpConfig,
} from '../utils/ratesEngine';

describe('Nghiệp vụ Tab 2 & Tab 3 Mục 6 (ratesEngine)', () => {
  it('Dữ liệu khởi tạo Huy động (1247/1248) & FTP bán vốn (17529/NHNo-ALCO) khớp số liệu chuẩn', () => {
    const dep = createDefaultDepositRateConfig();
    const ftp = createDefaultFtpConfig();

    expect(dep.isDraftOldData).toBe(true);
    expect(ftp.isDraftOldData).toBe(false);
    expect(ftp.effectiveDate).toBe('2026-10-09');
    expect(getBenchmark12MDepositRate(dep)).toBe(4.7);

    const findSell = (code: string) => ftp.sellRows.find((r) => r.code === code)?.rate;
    const findBuy = (code: string) => ftp.buyRows.find((r) => r.code === code)?.rate;

    expect(findSell('DN1')).toBe(5.8);
    expect(findSell('DN3')).toBe(6.3);
    expect(findSell('DN5')).toBe(6.8);
    expect(findSell('DN7')).toBe(7.3);
    expect(findSell('DN9')).toBe(7.3);
    expect(findSell('DN11')).toBe(7.3);
    expect(findSell('DN13')).toBe(6.8);
    expect(findSell('DN15')).toBe(3.3);
    expect(findSell('DN16')).toBe(3.3);
    expect(findSell('TM')).toBe(3.0);

    expect(findBuy('NV3')).toBe(2.7);
    expect(findBuy('NV4')).toBe(2.9);
    expect(findBuy('NV5')).toBe(3.1);
    expect(findBuy('NV6')).toBe(3.1);
  });

  it('Copy Zalo LS huy động chỉ xuất biểu niêm yết công khai, không rò rỉ nội bộ', () => {
    const dep = createDefaultDepositRateConfig();
    const zaloInd = buildDepositListedZaloText(dep, 'CA_NHAN');
    const zaloOrg = buildDepositListedZaloText(dep, 'TO_CHUC');

    expect(zaloInd).toContain('0,2%');
    expect(zaloInd).toContain('4,7%');
    expect(zaloInd).toContain('4,8%');
    expect(zaloOrg).toContain('4,2%');

    for (const text of [zaloInd, zaloOrg]) {
      expect(text).not.toContain('Gold');
      expect(text).not.toContain('Platinum');
      expect(text).not.toContain('FTP');
      expect(text).not.toContain('NIM');
      expect(text).not.toContain('500 triệu');
      expect(text).not.toContain('5 tỷ');
      expect(text).not.toContain('1247');
      expect(text).not.toContain('1248');
    }
  });

  it('Tính nhanh NIM.DN (Cho vay) và NIM.NV (Huy động) chính xác', () => {
    const ftp = createDefaultFtpConfig();

    const loanGood = calculateNim({
      mode: 'CHO_VAY',
      rowId: 'ftp_dn7',
      offeredRate: 9.0,
      ftpConfig: ftp,
    });
    expect(loanGood?.nim).toBe(1.7);
    expect(loanGood?.status).toBe('GOOD');

    const loanWarn = calculateNim({
      mode: 'CHO_VAY',
      rowId: 'ftp_dn7',
      offeredRate: 7.8,
      ftpConfig: ftp,
    });
    expect(loanWarn?.nim).toBe(0.5);
    expect(loanWarn?.status).toBe('WARNING');
    expect(loanWarn?.hints.join(' ')).toContain('CN-7399-2024-TH2');

    const loanNeg = calculateNim({
      mode: 'CHO_VAY',
      rowId: 'ftp_dn11',
      offeredRate: 6.8,
      ftpConfig: ftp,
    });
    expect(loanNeg?.nim).toBe(-0.5);
    expect(loanNeg?.status).toBe('NEGATIVE');

    const depGood = calculateNim({
      mode: 'HUY_DONG',
      rowId: 'ftp_nv9',
      offeredRate: 4.7,
      ftpConfig: ftp,
    });
    expect(depGood?.nim).toBe(0.5);
    expect(depGood?.status).toBe('GOOD');

    const depNeg = calculateNim({
      mode: 'HUY_DONG',
      rowId: 'ftp_nv5',
      offeredRate: 3.3,
      ftpConfig: ftp,
    });
    expect(depNeg?.nim).toBe(-0.2);
    expect(depNeg?.status).toBe('NEGATIVE');
    expect(depNeg?.hints.join(' ')).toContain('NIM.NV');
  });

  it('migrateFtpConfig nâng cấp bản draft 09/2024 nhưng giữ nguyên bản người dùng tự cập nhật mới', () => {
    const legacy = {
      ...createDefaultFtpConfig(),
      docRef: '1251 & 1469/NHNo.HNI-KH&QLRR',
      isDraftOldData: true,
      buyRows: [
        { id: 'custom_nv1', code: 'NV1', termLabel: 'KKH', segment: 'CA_NHAN' as const, rate: 2.9 },
      ],
    };
    const migrated = migrateFtpConfig(legacy);
    expect(migrated.changed).toBe(true);
    expect(migrated.config.isDraftOldData).toBe(false);
    expect(migrated.config.sellRows.find((r) => r.code === 'DN7')?.rate).toBe(7.3);
    expect(migrated.config.buyRows[0].rate).toBe(2.9);

    const customLatest = {
      ...createDefaultFtpConfig(),
      docRef: 'VB Mới 2027',
      isDraftOldData: false,
    };
    const untouched = migrateFtpConfig(customLatest);
    expect(untouched.changed).toBe(false);
    expect(untouched.config.docRef).toBe('VB Mới 2027');
  });

  it('calculateFtpPricing tính chuẩn hòa vốn, LS tối ưu, độ nhạy và cảnh báo nghiệp vụ', () => {
    const ftp = createDefaultFtpConfig();
    const baseInput = {
      ...createDefaultFtpPricingInput(ftp),
      ftpBaseRate: 5.3, // Kiểm chứng công thức chuẩn (5.3 + 0.75 = 6.05)
      promoRate: 8.5,
      floorRate: 7.8,
      marketCeilingRate: 9.8,
    };

    const res = calculateFtpPricing(baseInput);
    expect(res.totalFtp).toBe(6.05);
    expect(res.breakEvenBeforeFee).toBe(7.35);
    expect(res.breakEvenAfterFee).toBe(7.1);
    expect(res.expectedGrossNim).toBe(2.45);
    expect(res.expectedNetNim).toBe(1.4);
    expect(res.optimalRate).toBe(8.3);
    expect(res.status).toBe('GOOD');
    expect(res.sensitivityRows).toHaveLength(4);
    expect(res.sensitivityRows[2].isOptimal).toBe(true);
    expect(res.sensitivityRows[2].rate).toBe(8.3);
    expect(res.alerts.some((a) => a.text.includes('21043/NHNo-ALCO'))).toBe(true);

    // Kịch bản dưới sàn & âm NIM
    const negRes = calculateFtpPricing({
      ...baseInput,
      promoRate: 6.5,
      floorRate: 7.8,
    });
    expect(negRes.status).toBe('NEGATIVE');
    expect(negRes.alerts.some((a) => a.level === 'ERROR')).toBe(true);

    // Kịch bản LS tối ưu vượt trần cạnh tranh (vẫn có NIM ròng dương)
    const ceilRes = calculateFtpPricing({
      ...createDefaultFtpPricingInput(ftp), // ftpBaseRate = 7.3 => breakEven = 9.10, optimalRate = 10.30
      promoRate: 9.5,
      marketCeilingRate: 9.8,
    });
    expect(ceilRes.optimalRate).toBe(10.3);
    expect(ceilRes.status).toBe('WARNING');
    expect(ceilRes.alerts.some((a) => a.level === 'WARNING' && a.text.includes('Trần cạnh tranh'))).toBe(true);

    // Kịch bản promoMonths = 0 không bị NaN
    const noPromoRes = calculateFtpPricing({
      ...baseInput,
      promoMonths: 0,
    });
    expect(Number.isNaN(noPromoRes.promoAvgBalance)).toBe(false);
    expect(noPromoRes.promoAvgBalance).toBe(0);
    expect(noPromoRes.promoNetProfit).toBe(0);
  });
});
