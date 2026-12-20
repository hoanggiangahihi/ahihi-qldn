import { describe, expect, it } from 'vitest';
import {
  buildDepositListedZaloText,
  calculateNim,
  createDefaultDepositRateConfig,
  createDefaultFtpConfig,
  getBenchmark12MDepositRate,
} from '../utils/ratesEngine';

describe('Nghiệp vụ Tab 2 & Tab 3 Mục 6 (ratesEngine)', () => {
  it('Dữ liệu khởi tạo Huy động (1247/1248) & FTP (1251/1469) khớp số liệu chuẩn', () => {
    const dep = createDefaultDepositRateConfig();
    const ftp = createDefaultFtpConfig();

    expect(dep.isDraftOldData).toBe(true);
    expect(ftp.isDraftOldData).toBe(true);
    expect(getBenchmark12MDepositRate(dep)).toBe(4.7);

    const findSell = (code: string) => ftp.sellRows.find((r) => r.code === code)?.rate;
    const findBuy = (code: string) => ftp.buyRows.find((r) => r.code === code)?.rate;

    expect(findSell('DN7')).toBe(5.5);
    expect(findSell('DN9')).toBe(5.6);
    expect(findSell('DN11')).toBe(5.7);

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
      offeredRate: 7.8,
      ftpConfig: ftp,
    });
    expect(loanGood?.nim).toBe(2.3);
    expect(loanGood?.status).toBe('GOOD');

    const loanWarn = calculateNim({
      mode: 'CHO_VAY',
      rowId: 'ftp_dn7',
      offeredRate: 6.0,
      ftpConfig: ftp,
    });
    expect(loanWarn?.nim).toBe(0.5);
    expect(loanWarn?.status).toBe('WARNING');
    expect(loanWarn?.hints.join(' ')).toContain('CN-7399-2024-TH2');

    const loanNeg = calculateNim({
      mode: 'CHO_VAY',
      rowId: 'ftp_dn11',
      offeredRate: 5.2,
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
});
