import { describe, expect, it } from 'vitest';
import { createDefaultFinancialPlan } from '../types/planner';
import {
  buildMissingDocsZaloText,
  classifyPackageStatus,
  computeCaseProgress,
  createCaseFromPlan,
  createCaseFromQuickNote,
  createDefault9Steps,
  createDefaultPromoPackages,
} from '../utils/workflowEngine';

describe('Nghiệp vụ Nút 2, Nút 3, Nút 6 (workflowEngine)', () => {
  it('Đúng thứ tự 9 bước: 5 -> 2 -> 1 -> 3 -> 4 -> 6 -> 7 -> 8 -> 9', () => {
    const steps = createDefault9Steps();
    expect(steps.length).toBe(9);
    expect(steps[0].title).toContain('hồ sơ pháp lý');
    expect(steps[1].title).toContain('Tra cứu CIC');
    expect(steps[2].title).toContain('Tư vấn gói vay');
    expect(steps[3].title).toContain('Thẩm định TSBD');
    expect(steps[4].title).toContain('Chấm điểm xếp hạng');
    expect(steps[5].title).toContain('Trình phê duyệt');
    expect(steps[6].title).toContain('Hợp đồng thế chấp');
    expect(steps[7].title).toContain('Đăng ký giao dịch bảo đảm');
    expect(steps[8].title).toContain('Giải ngân');
  });

  it('Hỗ trợ làm dở nhiều bước song song & xuất Zalo giấy tờ còn thiếu', () => {
    const plan = { ...createDefaultFinancialPlan(), customerName: 'Trần Văn B' };
    const loanCase = createCaseFromPlan(plan);

    // Bước 3 đã tự tích mục 2 (Tính kế hoạch tài chính)
    const prog1 = computeCaseProgress(loanCase);
    expect(prog1.inProgressSteps).toBe(1);
    expect(prog1.percent).toBeGreaterThan(0);

    // Tích toàn bộ Bước 2 (Tra cứu CIC) -> completedSteps = 1
    loanCase.steps[1].items.forEach((it) => {
      it.done = true;
    });
    const prog2 = computeCaseProgress(loanCase);
    expect(prog2.completedSteps).toBe(1);
    expect(prog2.missingItems.length).toBe(6);

    const zalo = buildMissingDocsZaloText(loanCase);
    expect(zalo).toContain('Trần Văn B');
    expect(zalo).toContain('CCCD / VNeID');
  });

  it('Chuyển ghi chú nhanh ở Nút 2 sang Hồ sơ 9 bước ở Nút 3', () => {
    const loanCase = createCaseFromQuickNote({
      id: 'n1',
      customerName: 'Lê Thị C',
      phone: '0912345678',
      content: 'Vay 2 tỷ mua nhà, hẹn thứ 2 nộp sổ đỏ',
      pinned: true,
      createdAt: '2026-12-19',
      updatedAt: '2026-12-19',
    });
    expect(loanCase.customerName).toBe('Lê Thị C');
    expect(loanCase.steps.length).toBe(9);
    expect(loanCase.agreedTerms.extraNote).toContain('hẹn thứ 2');
  });

  it('Phân loại hiệu lực gói ưu đãi: Còn hạn / Sắp hết hạn (<=15d) / Hết hạn', () => {
    const pkgs = createDefaultPromoPackages('2026-12-19');
    const pkg = { ...pkgs[0] };

    expect(classifyPackageStatus({ ...pkg, validTo: '2027-02-01' }, '2026-12-19')).toBe('ACTIVE');
    expect(classifyPackageStatus({ ...pkg, validTo: '2026-12-30' }, '2026-12-19')).toBe(
      'EXPIRING_SOON'
    );
    expect(classifyPackageStatus({ ...pkg, validTo: '2026-12-10' }, '2026-12-19')).toBe('EXPIRED');
  });
});
