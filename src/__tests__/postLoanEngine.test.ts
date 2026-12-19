import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { LoanRecord } from '../types/loan';
import { DEFAULT_POST_LOAN_STATE, type CollateralRecord } from '../types/postLoan';
import {
  addDaysISO,
  addMonthsISO,
  computeCheck30List,
  computeRevaluationList,
} from '../utils/postLoanEngine';
import { parseXlsBuffer } from '../utils/xlsParser';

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
    ldsDate: '2026-11-10',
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

describe('Nghiệp vụ Nút 5 (postLoanEngine + SK TSBD)', () => {
  it('Cộng ngày và cộng tháng chuẩn xác (bao gồm năm nhuận 29/02)', () => {
    expect(addDaysISO('2026-11-19', 30)).toBe('2026-12-19');
    expect(addMonthsISO('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonthsISO('2025-12-19', 12)).toBe('2026-12-19');
  });

  it('KT 30 ngày: tính hạn +30 ngày và đổi trạng thái khi tích hoàn thành', () => {
    const today = '2026-12-19';
    const loans = [
      makeLoan({ ldsNo: 'LDS_OV', ldsDate: '2026-11-01' }), // hạn 01/12 -> OVERDUE
      makeLoan({ ldsNo: 'LDS_SOON', ldsDate: '2026-11-22' }), // hạn 22/12 -> SOON
      makeLoan({ ldsNo: 'LDS_DONE', ldsDate: '2026-11-05' }),
    ];

    const state = {
      ...DEFAULT_POST_LOAN_STATE,
      check30Records: {
        LDS_DONE: { ldsNo: 'LDS_DONE', done: true, doneDate: today, updatedAt: today },
      },
    };

    const res = computeCheck30List(loans, state, today);
    expect(res.map((x) => [x.ldsNo, x.status])).toEqual([
      ['LDS_OV', 'OVERDUE'],
      ['LDS_SOON', 'SOON'],
      ['LDS_DONE', 'DONE'],
    ]);
  });

  it('ĐGL 12 tháng: lọc bỏ CCTG/CK mặc định và hỗ trợ cập nhật ngày định giá mới', () => {
    const today = '2026-12-19';
    const loans = [makeLoan({ cif: '1401000000001' })];
    const collaterals: CollateralRecord[] = [
      {
        clno: 'LCL_BDS',
        collateralType: '[Bất động sản]',
        ownerCif: '1401000000001',
        ownerName: 'Nguyễn Văn A',
        borrowerCif: '1401000000001',
        borrowerName: 'Nguyễn Văn A',
        appraisedValue: 2_000_000_000,
        appraisedDate: '2025-11-01', // +12m = 2026-11-01 -> OVERDUE
        expiryDate: '',
        insuranceAmount: 0,
        insuranceDate: '',
        location: 'Hà Nội',
        statusName: 'Pledge',
        pledgeNo: 'P1',
      },
      {
        clno: 'LCL_CCTG',
        collateralType: '[Chứng chỉ tiền gửi]',
        ownerCif: '1401000000001',
        ownerName: 'Nguyễn Văn A',
        borrowerCif: '1401000000001',
        borrowerName: 'Nguyễn Văn A',
        appraisedValue: 500_000_000,
        appraisedDate: '2025-01-01',
        expiryDate: '',
        insuranceAmount: 0,
        insuranceDate: '',
        location: '',
        statusName: 'Pledge',
        pledgeNo: 'P2',
      },
    ];

    const list1 = computeRevaluationList(
      collaterals,
      loans,
      'MINE',
      DEFAULT_POST_LOAN_STATE,
      today,
      false
    );
    expect(list1.length).toBe(1);
    expect(list1[0].status).toBe('OVERDUE');

    // Ghi đè ngày ĐGL mới hôm nay -> nhảy hạn +12 tháng -> UPCOMING
    const stateUpdated = {
      ...DEFAULT_POST_LOAN_STATE,
      revalOverrides: {
        LCL_BDS: { clno: 'LCL_BDS', lastRevalDate: today, updatedAt: today },
      },
    };
    const list2 = computeRevaluationList(collaterals, loans, 'MINE', stateUpdated, today, false);
    expect(list2[0].status).toBe('UPCOMING');
    expect(list2[0].nextRevalDate).toBe('2027-12-19');
  });

  it('Kiểm chứng tổng số trên file SK TSBD + SK DN thật (nếu có)', () => {
    const dnPath = path.resolve(__dirname, '../../../SK DN G 30 11 2026.XLS');
    const tsPath = path.resolve(__dirname, '../../../SK TSBD _ PGD Thanh Xuan Nam.XLS');
    if (!fs.existsSync(dnPath) || !fs.existsSync(tsPath)) return;

    const dnBuf = fs.readFileSync(dnPath);
    const tsBuf = fs.readFileSync(tsPath);
    const parsedDn = parseXlsBuffer(
      dnBuf.buffer.slice(dnBuf.byteOffset, dnBuf.byteOffset + dnBuf.byteLength),
      'SK DN'
    );
    const parsedTs = parseXlsBuffer(
      tsBuf.buffer.slice(tsBuf.byteOffset, tsBuf.byteOffset + tsBuf.byteLength),
      'SK TSBD'
    );

    expect(parsedTs.reportType).toBe('SK_TSBD');
    const revalAllWithFin = computeRevaluationList(
      parsedTs.collaterals,
      parsedDn.loans,
      'MINE',
      DEFAULT_POST_LOAN_STATE,
      '2026-12-19',
      true
    );
    expect(revalAllWithFin.length).toBe(120);

    const revalNoFin = computeRevaluationList(
      parsedTs.collaterals,
      parsedDn.loans,
      'MINE',
      DEFAULT_POST_LOAN_STATE,
      '2026-12-19',
      false
    );
    expect(revalNoFin.length).toBe(108);
    expect(revalNoFin.filter((x) => x.status === 'OVERDUE').length).toBe(95);
    expect(revalNoFin.filter((x) => x.status === 'SOON').length).toBe(2);
  });
});
