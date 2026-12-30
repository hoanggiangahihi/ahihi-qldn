import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import type { LnmaRecord, LoanRecord } from '../types/loan';
import type { CollateralRecord } from '../types/postLoan';
import {
  classifySectorTT15,
  computeKpi,
  computeOfficerSummaries,
  computePortfolioBreakdown,
  computeTable1,
  computeTable2,
  filterByScope,
  formatCollateralAreaM2,
  getCustomerCollaterals,
  getLoanTermKey,
  normalizeOfficerKey,
  resolveCollateralForCustomer,
} from '../utils/loanEngine';
import { mergeLoansWithLnma, parseXlsBuffer } from '../utils/xlsParser';
import { buildExcelBuffer } from '../utils/excelExport';
import { buildAiContextSummary } from '../utils/aiContext';
import { formatBillionVN, formatExportFilename, formatPercentVN } from '../utils/vn';

function makeLoan(overrides: Partial<LoanRecord>): LoanRecord {
  return {
    cif: '1401000000001',
    branchCode: '1401',
    customerName: 'Nguyễn Văn A',
    customerType: 'CA_NHAN',
    customerTypeName: 'Cá nhân',
    lavNo: '1401LAV202600001',
    lavDate: '2026-01-10',
    lavMaturityDate: '2027-06-10',
    ldsNo: '1401LDS202600001',
    ldsDate: '2026-01-15',
    ldsMaturityDate: '2027-06-10',
    interestRate: 7.5,
    balance: 100_000_000,
    overdueInterest: 0,
    loanType: 'Vay dài hạn (TK 213)',
    nextPrincipalDate: '2026-12-20',
    nextInterestDate: '2026-12-20',
    debtGroup: 1,
    debtGroupLabel: 'Nhóm 1',
    isBadDebt: false,
    officerCode: 'HN1NHGIANG',
    officerName: 'Ngô Hoàng Giang',
    creditType: 'Single Credit',
    ...overrides,
  };
}

describe('Nghiệp vụ Nút 4 (loanEngine + xlsParser + excelExport)', () => {
  it('Bảng 1: lọc <= cuối tháng, bỏ tháng sau & thấu chi, xử lý lệch ngày & sắp xếp 4 tầng', () => {
    const today = '2026-12-19';
    const loans: LoanRecord[] = [
      // Quá hạn 10/12
      makeLoan({
        ldsNo: 'LDS_OV',
        customerName: 'Trần Bình',
        ldsDate: '2026-05-01',
        nextPrincipalDate: '2026-12-10',
        nextInterestDate: '2026-12-10',
      }),
      // Lệch ngày: 20/12 Gốc, 30/12 Lãi
      makeLoan({
        ldsNo: 'LDS_MISMATCH',
        customerName: 'Lê An',
        ldsDate: '2026-03-01',
        nextPrincipalDate: '2026-12-20',
        nextInterestDate: '2026-12-30',
      }),
      // Cùng ngày 20/12, cùng tên Lê An nhưng Ngày LDS cũ hơn -> lên trước
      makeLoan({
        ldsNo: 'LDS_OLDER',
        customerName: 'Lê An',
        ldsDate: '2026-01-01',
        nextPrincipalDate: '2026-12-20',
        nextInterestDate: '2026-12-20',
      }),
      // Tháng sau (không được hiện ở Bảng 1)
      makeLoan({
        ldsNo: 'LDS_NEXT_MONTH',
        customerName: 'Phạm Dũng',
        nextPrincipalDate: '2027-01-05',
        nextInterestDate: '2027-01-05',
      }),
      // Thấu chi (trống cả AO & AP -> không hiện ở Bảng 1)
      makeLoan({
        ldsNo: 'LDS_OD',
        customerName: 'Thấu Chi',
        loanType: 'Thấu chi trên TK khách hàng',
        nextPrincipalDate: '',
        nextInterestDate: '',
      }),
    ];

    const t1 = computeTable1(loans, today);
    expect(t1.map((r) => r.ldsNo)).toEqual(['LDS_OV', 'LDS_OLDER', 'LDS_MISMATCH']);
    expect(t1[0].isOverdue).toBe(true);
    expect(t1[0].dueLabel).toBe('Gốc & Lãi');

    expect(t1[2].dueLabel).toBe('Gốc');
    expect(t1[2].mismatchNote).toBe('Lãi: 30/12');
  });

  it('Bảng 2: gộp 1 dòng/LAV, cộng tổng dư nợ R, phân đúng Đỏ / Cam / Vàng', () => {
    const today = '2026-12-19';
    const loans: LoanRecord[] = [
      // LAV quá hạn có 2 LDS
      makeLoan({
        lavNo: 'LAV_RED',
        ldsNo: 'LDS_R1',
        lavMaturityDate: '2026-11-30',
        balance: 200_000_000,
      }),
      makeLoan({
        lavNo: 'LAV_RED',
        ldsNo: 'LDS_R2',
        lavMaturityDate: '2026-11-30',
        balance: 300_000_000,
      }),
      // LAV hết hạn tháng này
      makeLoan({
        lavNo: 'LAV_ORANGE',
        ldsNo: 'LDS_O1',
        lavMaturityDate: '2026-12-28',
        balance: 150_000_000,
      }),
      // LAV hết hạn tháng sau
      makeLoan({
        lavNo: 'LAV_YELLOW',
        ldsNo: 'LDS_Y1',
        lavMaturityDate: '2027-01-15',
        balance: 400_000_000,
      }),
      // LAV năm sau nữa -> bỏ qua
      makeLoan({
        lavNo: 'LAV_FUTURE',
        ldsNo: 'LDS_F1',
        lavMaturityDate: '2027-03-01',
      }),
    ];

    const t2 = computeTable2(loans, today);
    expect(t2.length).toBe(3);
    expect(t2[0]).toMatchObject({
      lavNo: 'LAV_RED',
      status: 'OVERDUE',
      ldsCount: 2,
      totalBalance: 500_000_000,
    });
    expect(t2[1]).toMatchObject({ lavNo: 'LAV_ORANGE', status: 'THIS_MONTH' });
    expect(t2[2]).toMatchObject({ lavNo: 'LAV_YELLOW', status: 'NEXT_MONTH' });
  });

  it('KPI: đếm đúng CIF duy nhất, Cá nhân vs Tổ chức, LAV, LDS, Nợ xấu (Nhóm 3-5)', () => {
    const today = '2026-12-19';
    const loans: LoanRecord[] = [
      makeLoan({
        cif: '1401000000001',
        customerType: 'CA_NHAN',
        lavNo: 'LAV1',
        ldsNo: 'LDS1',
        balance: 700_000_000,
        debtGroup: 1,
        isBadDebt: false,
      }),
      makeLoan({
        cif: '1401000000001',
        customerType: 'CA_NHAN',
        lavNo: 'LAV1',
        ldsNo: 'LDS2',
        balance: 100_000_000,
        debtGroup: 2,
        isBadDebt: false,
      }),
      makeLoan({
        cif: '1401000000002',
        customerType: 'TO_CHUC',
        customerName: 'Công ty TNHH ABC',
        lavNo: 'LAV2',
        ldsNo: 'LDS3',
        balance: 200_000_000,
        debtGroup: 3,
        isBadDebt: true,
      }),
    ];

    const t1 = computeTable1(loans, today);
    const t2 = computeTable2(loans, today);
    const kpi = computeKpi(loans, t1, t2);

    expect(kpi.totalCustomers).toBe(2);
    expect(kpi.individualCustomers).toBe(1);
    expect(kpi.orgCustomers).toBe(1);
    expect(kpi.totalLavs).toBe(2);
    expect(kpi.totalLdss).toBe(3);
    expect(kpi.totalBalance).toBe(1_000_000_000);
    expect(kpi.badDebtLdss).toBe(1);
    expect(kpi.badDebtBalance).toBe(200_000_000);
    expect(kpi.badDebtRatio).toBeCloseTo(20);
  });

  it('Xuất Excel: tạo file .xlsx hợp lệ gồm 2 sheet và đúng quy ước tên file', async () => {
    const today = '2026-12-19';
    const loans = [makeLoan({ lavMaturityDate: '2026-12-25' })];
    const t1 = computeTable1(loans, today);
    const t2 = computeTable2(loans, today);
    const fixedNow = new Date(2026, 11, 19, 14, 5);

    expect(formatExportFilename(fixedNow)).toBe('AHihi NoDenHan (14h05 19-12-2026).xlsx');

    const { buffer, filename } = await buildExcelBuffer({
      table1Rows: t1,
      table2Rows: t2,
      reminders: {},
      scopeLabel: 'Danh mục cá nhân',
      todayISO: today,
      now: fixedNow,
    });

    expect(filename).toBe('AHihi NoDenHan (14h05 19-12-2026).xlsx');
    const wb = XLSX.read(buffer, { type: 'array' });
    expect(wb.SheetNames).toEqual(['LDS Den Han', 'LAV Het Han']);
  });

  it('Kiểm chứng tổng số trên file SK DN thật ở thư mục cha (nếu có)', () => {
    const samplePath = path.resolve(__dirname, '../../../SK DN G 30 11 2026.XLS');
    if (!fs.existsSync(samplePath)) return;

    const rawBuf = fs.readFileSync(samplePath);
    const arrBuf = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
    const parsed = parseXlsBuffer(arrBuf, 'SK DN G 30 11 2026.XLS');

    expect(parsed.reportType).toBe('SK_DN');
    const today = '2026-12-19';
    const t1 = computeTable1(parsed.loans, today);
    const t2 = computeTable2(parsed.loans, today);
    const kpi = computeKpi(parsed.loans, t1, t2);

    expect(kpi.totalCustomers).toBe(110);
    expect(kpi.totalLavs).toBe(126);
    expect(kpi.totalLdss).toBe(152);
    expect(t1.length).toBe(140);
    expect(kpi.overdueLdss).toBe(25);
    expect(kpi.thisMonthLdss).toBe(115);
    expect(t2.length).toBe(6);
    expect(t2.filter((x) => x.status === 'OVERDUE').length).toBe(4);
    expect(t2.filter((x) => x.status === 'THIS_MONTH').length).toBe(2);
    expect(t2.filter((x) => x.status === 'NEXT_MONTH').length).toBe(0);

    const breakdown = computePortfolioBreakdown(parsed.loans);
    expect(breakdown.hasSectorData).toBe(true);
    expect(breakdown.debtGroups.map((g) => g.group)).toEqual([1, 2, 5]);
    expect(breakdown.terms.map((t) => t.key)).toEqual(['THAU_CHI', 'NGAN_HAN', 'TRUNG_DAI_HAN']);
    expect(breakdown.terms[0].balance).toBe(0);
    expect(breakdown.sectors.length).toBe(6);
    expect(breakdown.sectors.some((s) => s.label.startsWith('Z.'))).toBe(false);
  });

  it('Định dạng tiền tỷ (formatBillionVN) & tỷ lệ (formatPercentVN)', () => {
    expect(formatBillionVN(0)).toBe('0,00 tỷ');
    expect(formatBillionVN(74_000_000)).toBe('0,07 tỷ');
    expect(formatBillionVN(217_314_000_000)).toBe('217,31 tỷ');
    expect(formatBillionVN(4_500_000)).toBe('4,5 tr');
    expect(formatBillionVN(5_000_000)).toBe('5 tr');
    expect(formatBillionVN(500_000)).toBe('500.000 đ');
    expect(formatBillionVN(100_000_000, true)).toBe('••• tỷ');
    expect(formatPercentVN(99.324)).toBe('99,32%');
    expect(formatPercentVN(0)).toBe('0,00%');
    expect(formatPercentVN(12.34, true)).toBe('••,••%');
  });

  it('Cơ cấu danh mục: ẩn nhóm nợ trống, giữ đủ 3 dòng thời hạn (gộp Trung+Dài), phân loại TT 15/2023', () => {
    expect(getLoanTermKey('Thấu chi trên TK khách hàng')).toBe('THAU_CHI');
    expect(getLoanTermKey('Vay ngắn hạn (TK 211)')).toBe('NGAN_HAN');
    expect(getLoanTermKey('Vay trung hạn (TK 212)')).toBe('TRUNG_DAI_HAN');
    expect(getLoanTermKey('Vay dài hạn (TK 213)')).toBe('TRUNG_DAI_HAN');

    expect(classifySectorTT15('240106', 'Mua nhà ở và đất ở')).toContain('T1.');
    expect(classifySectorTT15('240105', 'Các nhu cầu tiêu dùng khác')).toContain('T2.');
    expect(classifySectorTT15('10304', 'Chăn nuôi lợn')).toContain('A.');
    expect(classifySectorTT15('50402', 'Sản xuất giấy')).toContain('C.');
    expect(classifySectorTT15('70303', 'Xây dựng chuyên dụng')).toContain('F.');
    expect(classifySectorTT15('101001', 'Bán buôn khác')).toContain('G.');
    expect(classifySectorTT15('120102', 'Vận tải hành khách')).toContain('H.');
    expect(classifySectorTT15('130201', 'Nhà hàng')).toContain('I.');
    expect(classifySectorTT15('140401', 'Thể thao')).toContain('R.');
    expect(classifySectorTT15('200203', 'Dịch vụ cá nhân')).toContain('S.');
    expect(classifySectorTT15('', '')).toContain('Z.');

    const loans: LoanRecord[] = [
      makeLoan({
        cif: '1401000000001',
        ldsNo: 'LDS1',
        balance: 600_000_000,
        interestRate: 7.0,
        debtGroup: 1,
        loanType: 'Vay ngắn hạn (TK 211)',
        sectorCode: '240106',
        loanPurpose: 'Mua nhà ở và đất ở',
      }),
      makeLoan({
        cif: '1401000000001',
        ldsNo: 'LDS2',
        balance: 300_000_000,
        interestRate: 8.0,
        debtGroup: 2,
        loanType: 'Vay trung hạn (TK 212)',
        sectorCode: '240105',
        loanPurpose: 'Các nhu cầu tiêu dùng khác',
      }),
      makeLoan({
        cif: '1401000000002',
        ldsNo: 'LDS3',
        balance: 100_000_000,
        interestRate: 9.0,
        debtGroup: 5,
        isBadDebt: true,
        loanType: 'Vay dài hạn (TK 213)',
        sectorCode: '101001',
        loanPurpose: 'Bán buôn khác',
      }),
    ];

    const bd = computePortfolioBreakdown(loans);
    expect(bd.hasSectorData).toBe(true);
    expect(bd.totalCustomers).toBe(2);
    expect(bd.totalLdss).toBe(3);
    expect(bd.totalBalance).toBe(1_000_000_000);
    // Nhóm 3 & 4 trống -> bị ẩn
    expect(bd.debtGroups.map((g) => g.group)).toEqual([1, 2, 5]);
    expect(bd.debtGroups[0].ratio).toBeCloseTo(60);
    expect(bd.debtGroups[1].ratio).toBeCloseTo(30);
    expect(bd.debtGroups[2].ratio).toBeCloseTo(10);

    // Luôn đủ 3 dòng thời hạn, Trung+Dài gộp thành 400tr (40%)
    expect(bd.terms.map((t) => t.key)).toEqual(['THAU_CHI', 'NGAN_HAN', 'TRUNG_DAI_HAN']);
    expect(bd.terms[0].balance).toBe(0);
    expect(bd.terms[1].balance).toBe(600_000_000);
    expect(bd.terms[2].balance).toBe(400_000_000);
    expect(bd.terms[2].ratio).toBeCloseTo(40);

    // LS BQ gia quyền: (600*7 + 300*8 + 100*9)/1000 = 7.5%
    expect(bd.weightedAvgRate).toBeCloseTo(7.5);
    expect(bd.sectors.length).toBe(3);
    expect(bd.sectors[0].label).toContain('T1.');

    // Kiểm tra cờ dữ liệu cache cũ chưa có 2 cột ngành kinh tế
    const legacyBd = computePortfolioBreakdown([makeLoan({ sectorCode: '', loanPurpose: '' })]);
    expect(legacyBd.hasSectorData).toBe(false);
  });

  it('Xuất Excel Sheet 3 & Ngữ cảnh Hỏi AI chứa đủ 3 báo cáo (ẩn danh PII)', async () => {
    const today = '2026-12-19';
    const loans = [
      makeLoan({
        cif: '1401000000099',
        customerName: 'Khách Hàng Mẫu',
        balance: 500_000_000,
        sectorCode: '240106',
        loanPurpose: 'Mua nhà ở và đất ở',
      }),
    ];
    const t1 = computeTable1(loans, today);
    const t2 = computeTable2(loans, today);
    const kpi = computeKpi(loans, t1, t2);
    const breakdown = computePortfolioBreakdown(loans);

    const { buffer } = await buildExcelBuffer({
      table1Rows: t1,
      table2Rows: t2,
      reminders: {},
      scopeLabel: 'Danh mục cá nhân',
      todayISO: today,
      breakdown,
    });
    const wb = XLSX.read(buffer, { type: 'array' });
    expect(wb.SheetNames).toEqual(['LDS Den Han', 'LAV Het Han', 'Tong Hop Co Cau']);

    const aiText = buildAiContextSummary({
      tabName: '4. Quản lý khoản vay',
      kpi,
      table1Rows: t1,
      table2Rows: t2,
      breakdown,
      anonymize: true,
      todayISO: today,
    });
    expect(aiText).toContain('CƠ CẤU NHÓM NỢ:');
    expect(aiText).toContain('DƯ NỢ THEO THỜI HẠN:');
    expect(aiText).toContain('DƯ NỢ THEO MÃ NGÀNH KINH TẾ (TT 15/2023/TT-NHNN):');
    expect(aiText).not.toContain('Khách Hàng Mẫu');
    expect(aiText).not.toContain('1401000000099');
  });

  it('Kiểm chứng trên file SK DN toàn PGD (nếu có)', () => {
    const txnPath = path.resolve(__dirname, '../../../SK DN TXN 03 11 2026.XLS');
    if (!fs.existsSync(txnPath)) return;

    const rawBuf = fs.readFileSync(txnPath);
    const arrBuf = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
    const parsed = parseXlsBuffer(arrBuf, 'SK DN TXN 03 11 2026.XLS');
    const bd = computePortfolioBreakdown(parsed.loans);

    expect(bd.hasSectorData).toBe(true);
    expect(bd.terms[0].balance).toBeGreaterThan(0); // Có dư nợ Thấu chi
    expect(bd.sectors.length).toBe(10);
    expect(bd.sectors.some((s) => s.label.startsWith('Z.'))).toBe(false);

    const officers = computeOfficerSummaries(parsed.loans, '2026-11-03');
    expect(officers.length).toBe(6);
    const totalFromOfficers = officers.reduce((s, o) => s + o.totalBalance, 0);
    expect(totalFromOfficers).toBeCloseTo(bd.totalBalance, 0);
  });

  it('Lọc theo CBTD (filterByScope ALL + computeOfficerSummaries) cho Trưởng/Phó phòng', () => {
    const today = '2026-12-19';
    const loans: LoanRecord[] = [
      // CBTD 1: 2 LDS, 1 KH duy nhất, 1 quá hạn, 1 thấu chi trống ngày
      makeLoan({
        cif: '1401000000101',
        customerName: 'KH Một',
        ldsNo: 'LDS_A1',
        balance: 300_000_000,
        debtGroup: 1,
        isBadDebt: false,
        nextPrincipalDate: '2026-12-10',
        nextInterestDate: '2026-12-15',
        officerCode: 'HN1CBTD1',
        officerName: 'Trần Văn Bình',
      }),
      makeLoan({
        cif: '1401000000101',
        customerName: 'KH Một',
        ldsNo: 'LDS_A2',
        balance: 200_000_000,
        debtGroup: 2,
        isBadDebt: false,
        nextPrincipalDate: '',
        nextInterestDate: '',
        officerCode: 'HN1CBTD1',
        officerName: 'Trần Văn Bình',
      }),
      // CBTD 2: không có officerCode (dùng NAME:...), nợ xấu nhóm 3
      makeLoan({
        cif: '1401000000202',
        customerName: 'KH Hai',
        ldsNo: 'LDS_B1',
        balance: 800_000_000,
        debtGroup: 3,
        isBadDebt: true,
        nextPrincipalDate: '2026-12-25',
        nextInterestDate: '2026-12-25',
        officerCode: '',
        officerName: 'Lê Thị An',
      }),
    ];

    const summaries = computeOfficerSummaries(loans, today);
    expect(summaries.length).toBe(2);
    // Sắp xếp giảm dần theo dư nợ -> Lê Thị An (800tr) đứng trước Trần Văn Bình (500tr)
    expect(summaries[0].officerName).toBe('Lê Thị An');
    expect(summaries[0].officerCode).toBe(normalizeOfficerKey('', 'Lê Thị An'));
    expect(summaries[0].badDebtBalance).toBe(800_000_000);
    expect(summaries[0].badDebtRatio).toBeCloseTo(100, 4);
    expect(summaries[0].overdueLdss).toBe(0);

    expect(summaries[1].officerCode).toBe('HN1CBTD1');
    expect(summaries[1].customerCount).toBe(1);
    expect(summaries[1].ldsCount).toBe(2);
    expect(summaries[1].totalBalance).toBe(500_000_000);
    expect(summaries[1].group2Balance).toBe(200_000_000);
    expect(summaries[1].overdueLdss).toBe(1);

    const officerSettings = { officerCode: 'HN1CBTD1', officerName: 'Trần Văn Bình' };
    expect(filterByScope(loans, 'ALL', officerSettings, '').loans.length).toBe(3);
    expect(filterByScope(loans, 'ALL', officerSettings, 'HN1CBTD1').loans.map((l) => l.ldsNo)).toEqual([
      'LDS_A1',
      'LDS_A2',
    ]);
    expect(
      filterByScope(loans, 'ALL', officerSettings, summaries[0].officerCode).loans.map(
        (l) => l.ldsNo
      )
    ).toEqual(['LDS_B1']);
  });

  it('Đọc đúng Địa chỉ KH (cột BA), Mục đích sử dụng vốn (cột BG), Mã UDP (cột CG/CH) và Ngày LDS (cột J)', () => {
    const filePath = path.resolve(__dirname, '../../../SK DN TXN 25 12 2026.XLS');
    if (fs.existsSync(filePath)) {
      const buf = fs.readFileSync(filePath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const parsed = parseXlsBuffer(ab, 'SK DN TXN 25 12 2026.XLS');
      expect(parsed.reportType).toBe('SK_DN');
      expect(parsed.loans.length).toBeGreaterThan(0);
      expect(parsed.loans.some((l) => Boolean(l.customerAddress))).toBe(true);
      expect(parsed.loans.some((l) => Boolean(l.loanPurpose))).toBe(true);
      expect(parsed.loans.some((l) => Boolean(l.udpCode1 || l.udpCode2))).toBe(true);
      expect(parsed.loans.some((l) => Boolean(l.ldsDate))).toBe(true);
    }
  });

  it('mergeLoansWithLnma + computeTable1: hiển thị đúng Gốc, Lãi và Tổng (Gốc + Lãi)', () => {
    const today = '2026-11-20';
    const loans: LoanRecord[] = [
      // Chỉ đến hạn Gốc trong tháng
      makeLoan({
        ldsNo: '1401LDS_GOC_ONLY',
        nextPrincipalDate: '2026-11-25',
        nextInterestDate: '2026-12-25',
      }),
      // Chỉ đến hạn Lãi trong tháng
      makeLoan({
        ldsNo: '1401LDS_LAI_ONLY',
        nextPrincipalDate: '2026-12-25',
        nextInterestDate: '2026-11-25',
      }),
      // Đến hạn cả Gốc & Lãi cùng ngày
      makeLoan({
        ldsNo: '1401LDS_BOTH_SAME',
        nextPrincipalDate: '2026-11-25',
        nextInterestDate: '2026-11-25',
      }),
      // Đến hạn cả Gốc & Lãi lệch ngày trong cùng tháng
      makeLoan({
        ldsNo: '1401LDS_BOTH_DIFF',
        nextPrincipalDate: '2026-11-22',
        nextInterestDate: '2026-11-28',
      }),
    ];

    const lnma: LnmaRecord[] = [
      {
        aplno: '1401LDS_GOC_ONLY',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-25',
        apprMatDt: '2040-01-01',
        amt: 10_000_000,
        phone: '',
        type: 'GOC',
        officerName: '',
      },
      {
        aplno: '1401LDS_LAI_ONLY',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-25',
        apprMatDt: '2040-01-01',
        amt: 2_500_000,
        phone: '',
        type: 'LAI',
        officerName: '',
      },
      {
        aplno: ' 1401lds_both_same ',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-25',
        apprMatDt: '2045-05-05',
        amt: 15_000_000,
        phone: '',
        type: 'GOC',
        officerName: '',
      },
      {
        aplno: '1401LDS_BOTH_SAME',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-25',
        apprMatDt: '2045-05-05',
        amt: 3_200_000,
        phone: '',
        type: 'LAI',
        officerName: '',
      },
      {
        aplno: '1401LDS_BOTH_DIFF',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-22',
        apprMatDt: '2035-01-01',
        amt: 5_000_000,
        phone: '',
        type: 'GOC',
        officerName: '',
      },
      {
        aplno: '1401LDS_BOTH_DIFF',
        cif: '1401000000001',
        customerName: 'KH Mẫu',
        matdt: '2026-11-28',
        apprMatDt: '2035-01-01',
        amt: 1_100_000,
        phone: '',
        type: 'LAI',
        officerName: '',
      },
    ];

    const merged = mergeLoansWithLnma(loans, lnma);
    const t1 = computeTable1(merged, today);
    const byLds = new Map(t1.map((r) => [r.ldsNo, r]));

    expect(byLds.get('1401LDS_GOC_ONLY')?.displayPrincipalAmt).toBe(10_000_000);
    expect(byLds.get('1401LDS_GOC_ONLY')?.displayInterestAmt).toBeUndefined();
    expect(byLds.get('1401LDS_GOC_ONLY')?.displayTotalDueAmt).toBeUndefined();

    expect(byLds.get('1401LDS_LAI_ONLY')?.displayPrincipalAmt).toBeUndefined();
    expect(byLds.get('1401LDS_LAI_ONLY')?.displayInterestAmt).toBe(2_500_000);
    expect(byLds.get('1401LDS_LAI_ONLY')?.displayTotalDueAmt).toBeUndefined();

    expect(byLds.get('1401LDS_BOTH_SAME')?.displayPrincipalAmt).toBe(15_000_000);
    expect(byLds.get('1401LDS_BOTH_SAME')?.displayInterestAmt).toBe(3_200_000);
    expect(byLds.get('1401LDS_BOTH_SAME')?.displayTotalDueAmt).toBe(18_200_000);

    expect(byLds.get('1401LDS_BOTH_DIFF')?.displayPrincipalAmt).toBe(5_000_000);
    expect(byLds.get('1401LDS_BOTH_DIFF')?.displayInterestAmt).toBe(1_100_000);
    expect(byLds.get('1401LDS_BOTH_DIFF')?.displayTotalDueAmt).toBe(6_100_000);
  });

  it('Đọc thật Goc/Lai den han_lnma01 & SK TSBD (nếu có file ở thư mục cha)', () => {
    const gocPath = path.resolve(__dirname, '../../../Goc den han_lnma01 T11.2.XLS');
    const laiPath = path.resolve(__dirname, '../../../Lai den han_lnma01 T11.2.XLS');
    const tsbdPath = path.resolve(__dirname, '../../../SK TSBD _ PGD Thanh Xuan Nam.XLS');

    if (fs.existsSync(gocPath)) {
      const buf = fs.readFileSync(gocPath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const parsed = parseXlsBuffer(ab, 'Goc den han_lnma01 T11.2.XLS');
      expect(parsed.reportType).toBe('GOC_DEN_HAN');
      expect(parsed.lnmaRecords.length).toBeGreaterThan(0);
      expect(parsed.lnmaRecords.every((r) => Boolean(r.aplno && r.matdt))).toBe(true);
      expect(parsed.lnmaRecords.some((r) => Boolean(r.apprMatDt))).toBe(true);
      expect(parsed.lnmaRecords.some((r) => r.amt > 0)).toBe(true);
    }

    if (fs.existsSync(laiPath)) {
      const buf = fs.readFileSync(laiPath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const parsed = parseXlsBuffer(ab, 'Lai den han_lnma01 T11.2.XLS');
      expect(parsed.reportType).toBe('LAI_DEN_HAN');
      expect(parsed.lnmaRecords.length).toBeGreaterThan(0);
      expect(parsed.lnmaRecords.some((r) => Boolean(r.apprMatDt))).toBe(true);
      expect(parsed.lnmaRecords.some((r) => r.amt > 0)).toBe(true);
    }

    if (fs.existsSync(tsbdPath)) {
      const buf = fs.readFileSync(tsbdPath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const parsed = parseXlsBuffer(ab, 'SK TSBD _ PGD Thanh Xuan Nam.XLS');
      expect(parsed.reportType).toBe('SK_TSBD');
      expect(parsed.collaterals.length).toBeGreaterThan(0);
      expect(parsed.collaterals.some((c) => Boolean(c.clno && c.collateralType))).toBe(true);
      expect(parsed.collaterals.some((c) => Boolean(c.serialNo))).toBe(true);
      expect(parsed.collaterals.some((c) => (c.area ?? 0) > 0)).toBe(true);
      expect(parsed.collaterals.some((c) => Boolean(c.ownerName && c.appraisedValue > 0))).toBe(true);
    }
  });

  it('getCustomerCollaterals & formatCollateralAreaM2: khớp đúng bên vay và định dạng m2', () => {
    const cols: CollateralRecord[] = [
      {
        clno: 'LCL_1',
        collateralType: '[Bất động sản]',
        ownerCif: '1401000000999',
        ownerName: 'Chủ TS A',
        borrowerCif: '1401000000001',
        borrowerName: 'Người vay 1',
        appraisedValue: 2_000_000_000,
        appraisedDate: '2025-01-01',
        expiryDate: '',
        insuranceAmount: 0,
        insuranceDate: '',
        location: '',
        statusName: 'New',
        pledgeNo: '',
        serialNo: 'SR-001',
        area: 120,
      },
      {
        clno: 'LCL_2',
        collateralType: '[Bất động sản]',
        ownerCif: '1401000000002',
        ownerName: 'Chủ TS B',
        borrowerCif: '1401000000002',
        borrowerName: 'Người vay 2',
        extraBorrowerCifs: ['1401000000001'],
        appraisedValue: 5_000_000_000,
        appraisedDate: '2025-01-01',
        expiryDate: '',
        insuranceAmount: 0,
        insuranceDate: '',
        location: '',
        statusName: 'New',
        pledgeNo: '',
        serialNo: 'SR-002',
        area: 68.5,
      },
      {
        clno: 'LCL_3_NO_BORROWER',
        collateralType: '[Chứng chỉ tiền gửi]',
        ownerCif: '1401000000003',
        ownerName: 'Chủ TS C',
        borrowerCif: '',
        borrowerName: '',
        appraisedValue: 500_000_000,
        appraisedDate: '',
        expiryDate: '',
        insuranceAmount: 0,
        insuranceDate: '',
        location: '',
        statusName: '',
        pledgeNo: '',
      },
    ];

    // Khớp theo borrowerCif và extraBorrowerCifs, sắp xếp giảm dần theo giá trị
    expect(getCustomerCollaterals(cols, '1401000000001').map((c) => c.clno)).toEqual([
      'LCL_2',
      'LCL_1',
    ]);
    // KHÔNG ghép nhầm TS của bên thứ 3 vào chủ TS khi borrowerCif đã có và khác ownerCif
    expect(getCustomerCollaterals(cols, '1401000000999')).toEqual([]);
    // Fallback ownerCif khi borrowerCif rỗng
    expect(getCustomerCollaterals(cols, '1401000000003').map((c) => c.clno)).toEqual([
      'LCL_3_NO_BORROWER',
    ]);

    expect(formatCollateralAreaM2(120)).toBe('120 m2');
    expect(formatCollateralAreaM2(1250)).toBe('1.250 m2');
    expect(formatCollateralAreaM2(68.5)).toBe('68,5 m2');
    expect(formatCollateralAreaM2(0)).toBe('');
    expect(formatCollateralAreaM2(undefined)).toBe('');
  });

  it('Xuất Excel Sheet 1 chứa đúng 3 cột Gốc đến hạn, Lãi đến hạn, Tổng gốc + lãi', async () => {
    const today = '2026-11-20';
    const loans = mergeLoansWithLnma(
      [
        makeLoan({
          ldsNo: '1401LDS_EX',
          nextPrincipalDate: '2026-11-25',
          nextInterestDate: '2026-11-25',
        }),
      ],
      [
        {
          aplno: '1401LDS_EX',
          cif: '1401000000001',
          customerName: 'KH Mẫu',
          matdt: '2026-11-25',
          amt: 7_000_000,
          phone: '',
          type: 'GOC',
          officerName: '',
        },
        {
          aplno: '1401LDS_EX',
          cif: '1401000000001',
          customerName: 'KH Mẫu',
          matdt: '2026-11-25',
          amt: 1_500_000,
          phone: '',
          type: 'LAI',
          officerName: '',
        },
      ]
    );
    const t1 = computeTable1(loans, today);
    const { buffer } = await buildExcelBuffer({
      table1Rows: t1,
      table2Rows: [],
      reminders: {},
      scopeLabel: 'Danh mục cá nhân',
      todayISO: today,
    });
    const wb = XLSX.read(buffer, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['LDS Den Han'], {
      header: 1,
      defval: '',
    });
    const headerRow = rows[2] as string[];
    expect(headerRow[11]).toBe('Gốc đến hạn (VNĐ)');
    expect(headerRow[12]).toBe('Lãi đến hạn (VNĐ)');
    expect(headerRow[13]).toBe('Tổng gốc + lãi (VNĐ)');
    const dataRow = rows[3] as number[];
    expect(dataRow[11]).toBe(7_000_000);
    expect(dataRow[12]).toBe(1_500_000);
    expect(dataRow[13]).toBe(8_500_000);
  });

  it('Đọc thật SK TSBD _ PHAM VI _lncl05 & resolveCollateralForCustomer (không lộ dữ liệu KH)', () => {
    // 1. Unit test mock: 1 clno dùng chung nhiều HĐTC và dòng phụ để trống P/AJ
    const sharedCol: CollateralRecord = {
      clno: 'LCL_SHARED',
      collateralType: '[Bất động sản]',
      ownerCif: '1401000000900',
      ownerName: 'Chủ TS Gốc',
      borrowerCif: '1401000000100',
      borrowerName: 'Người vay 1',
      extraBorrowerCifs: ['1401000000200', '1401000000300'],
      appraisedValue: 6_000_000_000,
      pledgeAmount: 5_200_000_000,
      guaranteeScope: 2_600_000_000,
      appraisedDate: '2025-01-01',
      expiryDate: '',
      insuranceAmount: 0,
      insuranceDate: '',
      location: '',
      statusName: 'Pledge',
      pledgeNo: 'LCP_1',
      serialNo: 'SR-SHARED',
      area: 80,
      pledgeDetails: [
        {
          borrowerCif: '1401000000100',
          pledgeAmount: 5_200_000_000,
          guaranteeScope: 2_600_000_000,
        },
        {
          borrowerCif: '1401000000200',
          pledgeAmount: 430_000_000,
          guaranteeScope: 200_000_000,
        },
        {
          borrowerCif: '1401000000100',
          loanBorrowerCif: '1401000000300',
          pledgeAmount: undefined,
          guaranteeScope: undefined,
        },
      ],
    };

    // Người vay 2 có dòng riêng với P/AJ riêng
    expect(resolveCollateralForCustomer(sharedCol, '1401000000200')).toEqual({
      displayValue: 430_000_000,
      guaranteeScope: 200_000_000,
      ownerName: 'Chủ TS Gốc',
    });
    // Người vay 3 ở cột AF (dòng phụ trống P/AJ) -> kế thừa đúng P/AJ chung của clno
    expect(resolveCollateralForCustomer(sharedCol, '1401000000300')).toEqual({
      displayValue: 5_200_000_000,
      guaranteeScope: 2_600_000_000,
      ownerName: 'Chủ TS Gốc',
    });

    // 2. Test đọc file lncl05 thật ở thư mục cha (nếu có)
    const lncl05Path = path.resolve(
      __dirname,
      '../../../SK TSBD _ PHAM VI _lncl05 _ TXN 30 12 2026.XLS'
    );
    if (!fs.existsSync(lncl05Path)) return;

    const buf = fs.readFileSync(lncl05Path);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const parsed = parseXlsBuffer(ab, 'SK TSBD _ PHAM VI _lncl05 _ TXN 30 12 2026.XLS');

    expect(parsed.reportType).toBe('SK_TSBD');
    expect(parsed.collaterals.length).toBe(443);
    expect(parsed.collaterals.every((c) => Boolean(c.clno && c.collateralType))).toBe(true);
    expect(parsed.collaterals.every((c) => Boolean(c.ownerName))).toBe(true);
    expect(parsed.collaterals.every((c) => (c.pledgeAmount ?? 0) > 0)).toBe(true);
    expect(parsed.collaterals.every((c) => (c.guaranteeScope ?? 0) > 0)).toBe(true);
    expect(parsed.collaterals.every((c) => (c.area ?? 0) > 0)).toBe(true);
    expect(parsed.collaterals.every((c) => Boolean(c.serialNo))).toBe(true);
  });
});
