import { describe, expect, it } from 'vitest';
import { createDefaultFinancialPlan } from '../types/planner';
import {
  BANK_SCREEN_TSBD_BAO_LANH_ID,
  buildMissingDocsZaloText,
  buildPromoZaloText,
  classifyPackageStatus,
  computeCaseProgress,
  createCaseFromPlan,
  createCaseFromQuickNote,
  createDefault9Steps,
  createDefaultBankScreens,
  createDefaultPromoPackages,
  HNI_938_PROMO_ID,
  HNI_NLD_AGRIBANK_18416_ID,
  HNI_REFINANCE_TCTD_PROMO_ID,
  HNI_REGULAR_RATES_2026_ID,
  migrateBankScreens,
  migratePromoPackages,
  needsPromoV4Migration,
  TCTD_KHAC_STOPPED_DATE,
} from '../utils/workflowEngine';
import { buildLoanFeeZaloText } from '../components/LoanFeeScheduleTab';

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

  it('Gói chuẩn mặc định gồm 938, LSCV thông thường, NLĐ Agribank 18416 & TCTD khác (đã dừng)', () => {
    const pkgs = createDefaultPromoPackages('2026-12-24');
    expect(pkgs).toHaveLength(4);
    const [pkg, reg, nld, tctd] = pkgs;

    expect(pkg.id).toBe(HNI_938_PROMO_ID);
    expect(pkg.group).toBe('TRUNG_DAI_HAN_SXKD_DS');
    expect(pkg.docRef).toContain('938');
    expect(pkg.docRef).toContain('1869');
    expect(pkg.tiers).toHaveLength(3);
    expect(pkg.tiers[0]).toMatchObject({ months: 6, rate: 7.8, minTermMonths: 18 });
    expect(pkg.tiers[1]).toMatchObject({ months: 12, rate: 8.3, minTermMonths: 36 });
    expect(pkg.tiers[2]).toMatchObject({ months: 18, rate: 8.5, minTermMonths: 60 });
    expect(pkg.regularRate).toBe(9.3);
    expect(pkg.validTo).toBe('2026-12-31');
    expect(classifyPackageStatus(pkg, '2026-12-24')).toBe('EXPIRING_SOON');

    expect(reg.id).toBe(HNI_REGULAR_RATES_2026_ID);
    expect(reg.group).toBe('LS_THONG_THUONG');
    expect(reg.docRef).toContain('22289');
    expect(reg.docRef).toContain('18246');
    expect(reg.tiers.map((t) => t.rate)).toEqual([6.1, 6.3, 7.3, 8.5, 8.8]);
    expect(classifyPackageStatus(reg, '2026-12-24')).toBe('ACTIVE');

    expect(nld.id).toBe(HNI_NLD_AGRIBANK_18416_ID);
    expect(nld.group).toBe('TIEU_DUNG');
    expect(nld.docRef).toContain('18416');
    expect(nld.validFrom).toBe('2026-10-21');
    expect(classifyPackageStatus(nld, '2026-12-24')).toBe('ACTIVE');

    expect(tctd.id).toBe(HNI_REFINANCE_TCTD_PROMO_ID);
    expect(tctd.group).toBe('TRA_NO_TCTD_KHAC');
    expect(tctd.name).toContain('ĐÃ DỪNG');
    expect(tctd.docRef).toContain('15024');
    expect(tctd.validTo).toBe(TCTD_KHAC_STOPPED_DATE);
    expect(classifyPackageStatus(tctd, '2026-12-24')).toBe('EXPIRED');
  });

  it('Copy Zalo tách hoàn toàn ghi chú nội bộ và hiển thị kỳ hạn vay tối thiểu', () => {
    const [pkg, reg, nld, tctd] = createDefaultPromoPackages('2026-12-24');
    const zalo = buildPromoZaloText(pkg);

    expect(zalo).toContain('7,8%');
    expect(zalo).toContain('8,3%');
    expect(zalo).toContain('8,5%');
    expect(zalo).toContain('3 năm (36 tháng)');
    expect(zalo).toContain('5 năm (60 tháng)');
    expect(zalo).toContain('9,3%');
    expect(zalo).toContain('31/12/2026');

    expect(zalo).not.toContain('ALCO-CSTDH');
    expect(zalo).not.toContain('FTP');
    expect(zalo).not.toContain('NIM');
    expect(zalo).not.toContain('A1');
    expect(zalo).not.toContain('80101');
    expect(zalo).not.toContain('938/NHNo-ALCO');
    expect(zalo).not.toContain('22289');

    const zaloReg = buildPromoZaloText(reg);
    expect(zaloReg).toContain('6,1%');
    expect(zaloReg).toContain('8,5%');
    expect(zaloReg).not.toContain('22289');
    expect(zaloReg).not.toContain('18246');
    expect(zaloReg).not.toContain('InstantKB');
    expect(zaloReg).not.toContain('2268');
    expect(zaloReg).not.toContain('2345');

    const zaloNld = buildPromoZaloText(nld);
    expect(zaloNld).toContain('Người lao động Agribank');
    expect(zaloNld).not.toContain('18416');
    expect(zaloNld).not.toContain('17516');
    expect(zaloNld).not.toContain('359/QĐ');
    expect(zaloNld).not.toContain('Điều 134');

    const zaloTctd = buildPromoZaloText(tctd);
    expect(zaloTctd).toContain('6%/năm');
    expect(zaloTctd).not.toContain('15024');
    expect(zaloTctd).not.toContain('CN-7399-2024-TH1');
    expect(zaloTctd).not.toContain('180303');
    expect(zaloTctd).not.toContain('Lnog01');
    expect(zaloTctd).not.toContain('RMS');
    expect(zaloTctd).not.toContain('A1');
    expect(zaloTctd).not.toContain('11459');
    expect(zaloTctd).not.toContain('920/NHNo');

    const feeZalo = buildLoanFeeZaloText();
    expect(feeZalo).toContain('0,5%');
    expect(feeZalo).toContain('2% – 4%');
    expect(feeZalo).toContain('1,5% – 3%');
    expect(feeZalo).toContain('1% – 2%');
    expect(feeZalo).not.toContain('LN/1B');
    expect(feeZalo).not.toContain('DP/LN');
    expect(feeZalo).not.toContain('2929');
    expect(feeZalo).not.toContain('2803');
  });

  it('Migration nâng cấp gói TCTD khác sang đã dừng, bổ sung gói mới và giữ gói người dùng tự sửa', () => {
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
    expect(res1.packages).toHaveLength(4);

    const edited938 = {
      ...createDefaultPromoPackages()[0],
      name: 'Gói 938 đã chỉnh tay',
    };
    const oldTctd = {
      ...createDefaultPromoPackages()[3],
      name: 'Gói TCTD cũ chưa dừng',
      validTo: '',
    };
    const customUserPkg = {
      ...createDefaultPromoPackages()[0],
      id: 'promo_custom_user',
      name: 'Gói tự nhập của tôi',
      docRef: 'CV 999/NHNo',
    };
    expect(needsPromoV4Migration([edited938, oldTctd, customUserPkg])).toBe(true);

    const res2 = migratePromoPackages([edited938, oldTctd, customUserPkg]);
    expect(res2.changed).toBe(true);
    expect(res2.packages.find((p) => p.id === HNI_938_PROMO_ID)?.name).toBe('Gói 938 đã chỉnh tay');
    expect(res2.packages.find((p) => p.id === 'promo_custom_user')?.name).toBe('Gói tự nhập của tôi');
    expect(res2.packages.find((p) => p.id === HNI_REFINANCE_TCTD_PROMO_ID)?.validTo).toBe(
      TCTD_KHAC_STOPPED_DATE
    );
    expect(needsPromoV4Migration(res2.packages)).toBe(false);
  });

  it('Nút 7 mặc định có mục Cách nhập tài sản bảo lãnh (bên thứ 3) và migrate an toàn không trùng', () => {
    const defaults = createDefaultBankScreens('2026-12-24');
    expect(defaults).toHaveLength(3);

    const tsbd = defaults.find((s) => s.id === BANK_SCREEN_TSBD_BAO_LANH_ID);
    expect(tsbd).toBeDefined();
    expect(tsbd?.category).toBe('TSBD');
    expect(tsbd?.pinned).toBe(true);
    expect(tsbd?.title).toContain('bảo lãnh');
    expect(tsbd?.note).toContain('mã chủ tài sản');
    expect(tsbd?.note).toContain('bên thứ 3');
    expect(tsbd?.note).toContain('Người vay');
    expect(tsbd?.note).toContain('Đánh giá');

    const legacyScreens = [
      ...defaults.filter((s) => s.id !== BANK_SCREEN_TSBD_BAO_LANH_ID),
      {
        id: 'screen_custom',
        code: 'CUSTOM01',
        title: 'Màn hình tự thêm',
        category: 'Khác',
        note: 'Ghi chú riêng',
        pinned: false,
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    ];

    const res1 = migrateBankScreens(legacyScreens, '2026-12-24');
    expect(res1.changed).toBe(true);
    expect(res1.screens).toHaveLength(4);
    expect(res1.screens.find((s) => s.id === 'screen_custom')?.title).toBe('Màn hình tự thêm');
    expect(res1.screens.find((s) => s.id === BANK_SCREEN_TSBD_BAO_LANH_ID)).toBeDefined();

    const res2 = migrateBankScreens(res1.screens, '2026-12-24');
    expect(res2.changed).toBe(false);
    expect(res2.screens).toHaveLength(4);
  });
});
