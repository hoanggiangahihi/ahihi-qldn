import { describe, expect, it } from 'vitest';
import { createDefaultFinancialPlan } from '../types/planner';
import {
  buildMissingDocsZaloText,
  buildPromoZaloText,
  classifyPackageStatus,
  computeCaseProgress,
  createCaseFromPlan,
  createCaseFromQuickNote,
  createDefault9Steps,
  createDefaultPromoPackages,
  HNI_938_PROMO_ID,
  migratePromoPackages,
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

  it('Gói chuẩn mặc định 938/151/210/1115/1869 CN Hà Nội I khớp đầy đủ thông số', () => {
    const pkgs = createDefaultPromoPackages('2026-12-20');
    expect(pkgs).toHaveLength(1);
    const pkg = pkgs[0];

    expect(pkg.id).toBe(HNI_938_PROMO_ID);
    expect(pkg.group).toBe('TRUNG_DAI_HAN_SXKD_DS');
    expect(pkg.docRef).toContain('938');
    expect(pkg.docRef).toContain('151');
    expect(pkg.docRef).toContain('210');
    expect(pkg.docRef).toContain('1115');
    expect(pkg.docRef).toContain('1869');

    expect(pkg.tiers).toHaveLength(3);
    expect(pkg.tiers[0]).toMatchObject({ months: 6, rate: 7.8, minTermMonths: 18 });
    expect(pkg.tiers[1]).toMatchObject({ months: 12, rate: 8.3, minTermMonths: 36 });
    expect(pkg.tiers[2]).toMatchObject({ months: 18, rate: 8.5, minTermMonths: 60 });

    expect(pkg.regularRate).toBe(9.3);
    expect(pkg.prepaymentFee).toContain('2%');
    expect(pkg.prepaymentFee).toContain('1,5%');
    expect(pkg.prepaymentFee).toContain('1%');
    expect(pkg.validTo).toBe('2026-12-31');
    expect(classifyPackageStatus(pkg, '2026-12-20')).toBe('EXPIRING_SOON');
  });

  it('Copy Zalo tách hoàn toàn ghi chú nội bộ và hiển thị kỳ hạn vay tối thiểu', () => {
    const [pkg] = createDefaultPromoPackages('2026-12-20');
    const zalo = buildPromoZaloText(pkg);

    expect(zalo).toContain('7,8%');
    expect(zalo).toContain('8,3%');
    expect(zalo).toContain('8,5%');
    expect(zalo).toContain('18 tháng');
    expect(zalo).toContain('3 năm (36 tháng)');
    expect(zalo).toContain('5 năm (60 tháng)');
    expect(zalo).toContain('9,3%');
    expect(zalo).toContain('2%');
    expect(zalo).toContain('1,5%');
    expect(zalo).toContain('1%');
    expect(zalo).toContain('nhà ở thương mại');
    expect(zalo).toContain('31/12/2026');

    expect(zalo).not.toContain('ALCO-CSTDH');
    expect(zalo).not.toContain('FTP');
    expect(zalo).not.toContain('NIM');
    expect(zalo).not.toContain('A1');
    expect(zalo).not.toContain('80101');
    expect(zalo).not.toContain('938/NHNo-ALCO');
  });

  it('Migration thay thế 4 mẫu tham khảo cũ nhưng vẫn giữ gói người dùng tự thêm/sửa', () => {
    const legacySamples = [
      {
        ...createDefaultPromoPackages()[0],
        id: 'promo_tdh_bds',
        docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      },
      {
        ...createDefaultPromoPackages()[0],
        id: 'promo_nh_sxkd',
        docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      },
    ];
    const res1 = migratePromoPackages(legacySamples);
    expect(res1.changed).toBe(true);
    expect(res1.packages).toHaveLength(1);
    expect(res1.packages[0].id).toBe(HNI_938_PROMO_ID);

    const customUserPkg = {
      ...createDefaultPromoPackages()[0],
      id: 'promo_custom_user',
      name: 'Gói tự nhập của tôi',
      docRef: 'CV 999/NHNo',
    };
    const res2 = migratePromoPackages([...legacySamples, customUserPkg]);
    expect(res2.changed).toBe(true);
    expect(res2.packages.map((p) => p.id)).toEqual([HNI_938_PROMO_ID, 'promo_custom_user']);
  });
});
