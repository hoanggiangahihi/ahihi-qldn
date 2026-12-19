import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { createDefaultFinancialPlan } from '../types/planner';
import { calculateFinancialPlan } from '../utils/loanCalculator';
import { buildPlannerExcelBuffer } from '../utils/plannerExport';

describe('Nghiệp vụ Nút 1 (loanCalculator + plannerExport)', () => {
  it('Đối chiếu chính xác từng đồng với file mẫu Ke_hoach_tai_chinh - Quế.xlsx', () => {
    const input = createDefaultFinancialPlan();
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
      ...createDefaultFinancialPlan(),
      targetMonthlyPayment: 15_000_000, // < 21_880_000
    };
    const res = calculateFinancialPlan(input);
    expect(res.reverse.feasible).toBe(false);
    expect(res.reverse.shortfall).toBe(6_880_000);
    expect(res.reverse.suggestedMaxLoan).toBeGreaterThan(0);
  });

  it('Chế độ tính ngược: tính đúng khi mức trả đủ gốc + lãi', () => {
    const input = {
      ...createDefaultFinancialPlan(),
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
});
