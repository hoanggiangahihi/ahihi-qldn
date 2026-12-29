import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { createDefaultFinancialPlan } from '../types/planner';
import {
  buildPlannerZaloText,
  buildRepaymentSchedule,
  calculateFinancialPlan,
} from '../utils/loanCalculator';
import { buildPlannerExcelBuffer } from '../utils/plannerExport';
import { normalizeLoanPurpose } from '../utils/loanPurpose';
import { formatRateVi, formatThousandsDot } from '../utils/vn';

const legacySamplePlan = () => ({
  ...createDefaultFinancialPlan(),
  hasPromo: true,
  promoRate: 7.5,
  promoMonths: 18,
  regularRate: 9.5,
});

describe('Nghiệp vụ Nút 1 (loanCalculator + plannerExport)', () => {
  it('Đối chiếu chính xác từng đồng với file mẫu Ke_hoach_tai_chinh - Quế.xlsx', () => {
    const input = legacySamplePlan();
    const res = calculateFinancialPlan(input);

    expect(res.equityAmount).toBe(1_600_000_000);
    expect(res.equityWarning).toBe(false);

    expect(res.forward.monthlyPrincipalPromo).toBe(14_580_000);
    expect(res.forward.lastMonthPrincipal).toBe(15_380_000);
    expect(res.forward.monthlyInterestPromo).toBe(21_880_000);
    expect(res.forward.totalPaymentPromo).toBe(36_460_000);

    expect(res.forward.remainingAfterPromo).toBe(3_237_560_000);
    expect(res.forward.monthlyInterestAfter).toBe(25_640_000);
    expect(res.forward.totalPaymentAfter).toBe(40_220_000);

    expect(res.totalIncome).toBe(80_430_000);
    expect(res.netIncomeAfterExistingDebt).toBe(60_930_000);
    expect(res.remainingLivingPromo).toBe(24_470_000);
    expect(res.remainingLivingAfter).toBe(20_710_000);
    expect(res.coverageRatioPromo).toBeCloseTo(2.20598, 4);
  });

  it('Cảnh báo đỏ khi Vốn đối ứng < 25%', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      totalCapitalNeed: 4_000_000_000,
      loanAmount: 3_500_000_000, // VĐƯ = 12.5%
    };
    const res = calculateFinancialPlan(input);
    expect(res.equityWarning).toBe(true);
  });

  it('Chế độ tính ngược: bắt lỗi khi mức trả < lãi ưu đãi (không ra số âm như Excel)', () => {
    const input = {
      ...legacySamplePlan(),
      targetMonthlyPayment: 15_000_000, // < 21_880_000
    };
    const res = calculateFinancialPlan(input);
    expect(res.reverse.feasible).toBe(false);
    expect(res.reverse.shortfall).toBe(6_880_000);
    expect(res.reverse.suggestedMaxLoan).toBeGreaterThan(0);
  });

  it('Chế độ tính ngược: tính đúng khi mức trả đủ gốc + lãi', () => {
    const input = {
      ...legacySamplePlan(),
      targetMonthlyPayment: 36_460_000,
    };
    const res = calculateFinancialPlan(input);
    expect(res.reverse.feasible).toBe(true);
    expect(res.reverse.monthlyPrincipal).toBe(14_580_000);
    expect(res.reverse.estimatedMonths).toBe(241);
  });

  it('Xuất Excel Kế hoạch tài chính gồm 2 sheet hợp lệ', async () => {
    const input = { ...createDefaultFinancialPlan(), customerName: 'Nguyễn Thị Quế' };
    const res = calculateFinancialPlan(input);
    const { buffer, filename } = await buildPlannerExcelBuffer(
      input,
      res,
      new Date(2026, 11, 19)
    );

    expect(filename).toBe('AHihi KeHoachTaiChinh - nguyen_thi_que (19-12-2026).xlsx');
    const wb = XLSX.read(buffer, { type: 'array' });
    expect(wb.SheetNames).toEqual(['Ke Hoach Tai Chinh', 'Lich Tra No']);
  });

  it('Vay đời sống ngắn hạn 12T — Lãi hàng tháng, gốc cuối kỳ (ưu đãi 12/12T)', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      purpose: 'PT_DOI_SONG' as const,
      hasPromo: true,
      repaymentMethod: 'INTEREST_ONLY' as const,
      principalFrequency: 0 as const,
      interestFrequency: 1 as const,
      loanAmount: 600_000_000,
      totalCapitalNeed: 800_000_000,
      termMonths: 12,
      promoMonths: 18, // lớn hơn termMonths -> hiệu lực tối đa 12T
      promoRate: 6.5,
      regularRate: 9.0,
    };
    const res = calculateFinancialPlan(input);
    expect(res.forward.effectivePromoMonths).toBe(12);
    expect(res.forward.hasAfterPromo).toBe(false);
    expect(res.forward.monthlyPrincipalPromo).toBe(0);
    expect(res.forward.monthlyInterestPromo).toBe(3_250_000);
    expect(res.forward.balloonPrincipal).toBe(600_000_000);
    expect(res.forward.hasBalloonPrincipal).toBe(true);
    expect(res.contractClauses.overduePrincipalMultiplier).toBe(120);
    expect(res.contractClauses.overduePrincipalRate).toBe(10.8);
    expect(res.contractClauses.lateInterestRate).toBe(5);
    expect(res.contractClauses.estimatedMonthlyOverdueInterest).toBe(5_400_000);

    const customOverdue = calculateFinancialPlan({
      ...input,
      overduePrincipalMultiplier: 150,
      lateInterestRate: 10,
    });
    expect(customOverdue.contractClauses.overduePrincipalRate).toBe(13.5);
    expect(customOverdue.contractClauses.lateInterestRate).toBe(10);
    expect(customOverdue.contractClauses.estimatedMonthlyOverdueInterest).toBe(6_750_000);

    const zalo = buildPlannerZaloText(input, res);
    expect(zalo).not.toContain('18 tháng đầu');
    expect(zalo).not.toContain('Sau ưu đãi');
    expect(zalo).toContain('600.000.000');
  });

  it('Vay ngắn hạn 12T — Ưu đãi 3/12T và 6/12T chuyển sang LS thông thường đúng kỳ', () => {
    const input3 = {
      ...createDefaultFinancialPlan(),
      repaymentMethod: 'INTEREST_ONLY' as const,
      principalFrequency: 0 as const,
      interestFrequency: 1 as const,
      loanAmount: 600_000_000,
      totalCapitalNeed: 800_000_000,
      termMonths: 12,
      hasPromo: true,
      promoMonths: 3,
      promoRate: 6.0,
      regularRate: 9.0,
    };
    const res3 = calculateFinancialPlan(input3);
    expect(res3.forward.hasAfterPromo).toBe(true);
    expect(res3.forward.effectivePromoMonths).toBe(3);
    expect(res3.forward.monthlyInterestPromo).toBe(3_000_000);
    expect(res3.forward.monthlyInterestAfter).toBe(4_500_000);

    const sched6 = buildRepaymentSchedule({ ...input3, promoMonths: 6 });
    expect(sched6).toHaveLength(12);
    expect(sched6.slice(0, 6).every((r) => r.isPromo && r.interest === 3_000_000)).toBe(true);
    expect(sched6.slice(6).every((r) => !r.isPromo && r.interest === 4_500_000)).toBe(true);
    const totalPrin = sched6.reduce((s, r) => s + r.principal, 0);
    expect(totalPrin).toBe(600_000_000);
  });

  it('Thấu chi hạn mức (THAU_CHI) — tự động lãi hàng tháng, gốc cuối kỳ & hồ sơ thấu chi', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      purpose: 'THAU_CHI_TIN_CHAP' as const,
      hasPromo: true,
      loanAmount: 200_000_000,
      totalCapitalNeed: 200_000_000,
      termMonths: 12,
      promoMonths: 12,
      promoRate: 7.2,
      regularRate: 9.6,
    };
    const res = calculateFinancialPlan(input);
    expect(res.forward.principalFrequency).toBe(0);
    expect(res.forward.interestFrequency).toBe(1);
    expect(res.forward.monthlyInterestPromo).toBe(1_200_000);
    expect(res.forward.balloonPrincipal).toBe(200_000_000);
    expect(res.documents[1].items.some((x) => x.toLowerCase().includes('thấu chi'))).toBe(true);
    expect(res.contractClauses.mustStateInContract.some((x) => x.includes('Thấu chi'))).toBe(true);
    expect(
      res.contractClauses.mustStateInContract.some((x) => x.includes('150% lãi suất thấu chi trong hạn'))
    ).toBe(true);
    expect(res.contractClauses.overduePrincipalRate).toBe(10.8);
  });

  it('Gốc trả theo Quý (3T), lãi hàng tháng — chỉ thu gốc tháng 3, 6, 9, 12', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      repaymentMethod: 'REDUCING_AGRI' as const,
      principalFrequency: 3 as const,
      interestFrequency: 1 as const,
      loanAmount: 400_000_000,
      totalCapitalNeed: 600_000_000,
      termMonths: 12,
      hasPromo: true,
      promoMonths: 12,
      promoRate: 6.0,
      regularRate: 9.0,
    };
    const res = calculateFinancialPlan(input);
    const sched = buildRepaymentSchedule(input);
    expect(res.forward.periodicPrincipalPromo).toBe(100_000_000);
    expect(sched[0].principal).toBe(0);
    expect(sched[2].principal).toBe(100_000_000);
    expect(sched[5].principal).toBe(100_000_000);
    expect(sched[8].principal).toBe(100_000_000);
    expect(sched[11].principal).toBe(100_000_000);
    expect(sched.reduce((s, r) => s + r.principal, 0)).toBe(400_000_000);
  });

  it('Ân hạn gốc 3T đầu kỳ và gốc cố định nhẹ + dồn cuối kỳ', () => {
    const inputGrace = {
      ...createDefaultFinancialPlan(),
      repaymentMethod: 'REDUCING_AGRI' as const,
      principalFrequency: 1 as const,
      interestFrequency: 1 as const,
      graceMonths: 3,
      loanAmount: 900_000_000,
      totalCapitalNeed: 1_200_000_000,
      termMonths: 12,
      hasPromo: true,
      promoMonths: 12,
    };
    const schedGrace = buildRepaymentSchedule(inputGrace);
    expect(schedGrace.slice(0, 3).every((r) => r.principal === 0)).toBe(true);
    expect(schedGrace[3].principal).toBe(100_000_000);
    expect(schedGrace.reduce((s, r) => s + r.principal, 0)).toBe(900_000_000);

    const inputCustom = {
      ...createDefaultFinancialPlan(),
      repaymentMethod: 'REDUCING_AGRI' as const,
      principalFrequency: 1 as const,
      interestFrequency: 1 as const,
      customPeriodicPrincipal: 10_000_000,
      loanAmount: 600_000_000,
      totalCapitalNeed: 800_000_000,
      termMonths: 12,
      hasPromo: true,
      promoMonths: 12,
    };
    const resCustom = calculateFinancialPlan(inputCustom);
    expect(resCustom.forward.periodicPrincipalPromo).toBe(10_000_000);
    expect(resCustom.forward.balloonPrincipal).toBe(490_000_000);
    expect(resCustom.forward.hasBalloonPrincipal).toBe(true);
  });

  it('normalizeLoanPurpose ánh xạ đúng 5 giá trị cũ sang mục đích mới', () => {
    expect(normalizeLoanPurpose('MUA_BDS')).toBe('MUA_NHA_DAT');
    expect(normalizeLoanPurpose('XAY_SUA_NHA')).toBe('MUA_NHA_DAT');
    expect(normalizeLoanPurpose('TIEU_DUNG_OTO')).toBe('PT_DOI_SONG');
    expect(normalizeLoanPurpose('THAU_CHI')).toBe('THAU_CHI_TIN_CHAP');
    expect(normalizeLoanPurpose('SXKD', 12)).toBe('BS_VLD');
    expect(normalizeLoanPurpose('SXKD', 36)).toBe('DAU_TU_XD_KD');
  });

  it('BS_VLD khóa cứng lãi hàng tháng, gốc cuối kỳ và tối đa 12 tháng', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      purpose: 'BS_VLD' as const,
      repaymentMethod: 'REDUCING_AGRI' as const,
      principalFrequency: 1 as const,
      interestFrequency: 1 as const,
      termMonths: 24,
      loanAmount: 500_000_000,
      totalCapitalNeed: 800_000_000,
    };
    const res = calculateFinancialPlan(input);
    const sched = buildRepaymentSchedule(input);
    expect(res.forward.principalFrequency).toBe(0);
    expect(res.forward.interestFrequency).toBe(1);
    expect(sched).toHaveLength(12);
  });

  it('hasPromo=false tắt ưu đãi dù promoMonths=12', () => {
    const input = {
      ...createDefaultFinancialPlan(),
      hasPromo: false,
      promoMonths: 12,
      promoRate: 6.5,
      regularRate: 8.8,
      termMonths: 120,
    };
    const res = calculateFinancialPlan(input);
    expect(res.forward.effectivePromoMonths).toBe(0);
    expect(res.forward.hasAfterPromo).toBe(false);
  });

  it('Định dạng số kiểu Việt Nam (dấu chấm hàng nghìn, dấu phẩy lãi suất)', () => {
    expect(formatRateVi(8.8)).toBe('8,8');
    expect(formatRateVi(9)).toBe('9,0');
    expect(formatThousandsDot(1_200_000_000)).toBe('1.200.000.000');
  });

  it('Thấu chi không cảnh báo tỷ lệ vốn đối ứng < 25%', () => {
    const base = {
      ...createDefaultFinancialPlan(),
      loanAmount: 300_000_000,
      totalCapitalNeed: 300_000_000,
      termMonths: 12,
    };
    expect(calculateFinancialPlan({ ...base, purpose: 'THAU_CHI_TSBD' }).equityWarning).toBe(false);
    expect(calculateFinancialPlan({ ...base, purpose: 'THAU_CHI_TIN_CHAP' }).equityWarning).toBe(
      false
    );
  });
});
