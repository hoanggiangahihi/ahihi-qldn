import { describe, expect, it } from 'vitest';
import type { LoanRecord } from '../types/loan';
import type { CollateralLtvRule, PolicyRuleItem } from '../types/policy';
import type { BankScreenItem, LoanCase, PromoPackage, QuickNote } from '../types/workflow';
import { runGlobalSearch } from '../utils/globalSearchEngine';

const SAMPLE_LOANS: LoanRecord[] = [
  {
    cif: '1401000001234',
    branchCode: '1401',
    customerName: 'Nguyễn Văn An',
    customerType: 'CA_NHAN',
    customerTypeName: 'Cá nhân',
    lavNo: '1401LAV202600001',
    lavDate: '2026-01-10',
    lavMaturityDate: '2027-06-10',
    ldsNo: '1401LDS202600111',
    ldsDate: '2026-01-15',
    ldsMaturityDate: '2027-06-10',
    interestRate: 7.5,
    balance: 500_000_000,
    overdueInterest: 0,
    loanType: 'Vay ngắn hạn',
    nextPrincipalDate: '2026-12-10',
    nextInterestDate: '2026-12-10',
    debtGroup: 2,
    debtGroupLabel: 'Nhóm 2',
    isBadDebt: false,
    officerCode: 'HN1NHGIANG',
    officerName: 'Ngô Hoàng Giang',
    creditType: 'Line of Credit',
    loanPurpose: 'Bán buôn vật liệu xây dựng',
    customerAddress: 'Số 8 C3 khu TT Tô Hiệu, Hà Đông',
    udpCode1: 'CSTD-TCV-NQ02',
    udpCode2: 'NLĐ3-359-2025',
  },
];

const SAMPLE_POLICIES: PolicyRuleItem[] = [
  {
    id: 'p1',
    category: 'CHO_VAY_THAU_CHI',
    title: 'Quy định thấu chi QĐ 1499 & 4468',
    docRef: 'QĐ 1499',
    effectiveDate: '2026-01-01',
    status: 'ACTIVE',
    summary: 'Hạn mức thấu chi linh hoạt cho cá nhân có lương qua Agribank.',
    keyNumbers: 'Lãi quá hạn 150% lãi suất trong hạn',
    conditions: 'Có hợp đồng lao động ổn định',
    exclusions: 'Không áp dụng cho nợ xấu',
    internalNote: 'Ghi chú mật nội bộ CBTD xyz',
    updatedAt: '2026-01-01',
  },
];

const SAMPLE_LTV: CollateralLtvRule[] = [
  {
    id: 'l1',
    collateralType: 'BDS',
    label: 'Bất động sản thổ cư',
    maxLtvPercent: 75,
    valuationCycleMonths: 12,
    docRef: 'QĐ 123',
    note: 'Tối đa 75% giá trị định giá',
  },
];

const SAMPLE_PROMOS: PromoPackage[] = [
  {
    id: 'pr1',
    name: 'Gói ưu đãi mua nhà ở xã hội',
    group: 'TRUNG_DAI_HAN_SXKD_DS',
    docRef: 'CV 1888',
    tiers: [{ id: 't1', months: 12, rate: 6.1, minTermMonths: 60 }],
    regularRate: 8.5,
    floatFormula: 'Thả nổi theo sàn',
    prepaymentFee: 'Miễn phí từ năm 4',
    conditions: 'Khách hàng thuộc diện mua NOXH',
    internalNote: 'Nội bộ ưu tiên',
    validFrom: '',
    validTo: '',
    updatedAt: '2026-01-01',
  },
];

const SAMPLE_SCREENS: BankScreenItem[] = [
  {
    id: 's1',
    code: 'DPCB20',
    title: 'Quản lý hạn mức thấu chi',
    category: 'Thấu chi',
    note: 'Tra cứu tài khoản thấu chi',
    pinned: true,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

const SAMPLE_NOTES: QuickNote[] = [
  {
    id: 'n1',
    customerName: 'Trần Thị Mai',
    phone: '0912345678',
    content: 'Bổ sung sao kê lương mật nội bộ',
    pinned: false,
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

const SAMPLE_CASES: LoanCase[] = [
  {
    id: 'c1',
    customerName: 'Lê Minh Quân',
    phone: '0987654321',
    loanAmount: 1_000_000_000,
    termMonths: 120,
    promoRate: 6.5,
    promoMonths: 12,
    regularRate: 9.0,
    purpose: 'MUA_NHA_DAT',
    status: 'ACTIVE',
    steps: [],
    agreedTerms: {
      packageName: '',
      collateralDesc: 'Sổ đỏ Cầu Giấy',
      feeAndInsurance: '',
      appointmentDate: '',
      missingDocsNote: '',
      extraNote: '',
    },
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
  },
];

describe('globalSearchEngine', () => {
  const baseInput = {
    isViewer: false,
    loans: SAMPLE_LOANS,
    overdueLdsSet: new Set<string>(['1401LDS202600111']),
    policyRules: SAMPLE_POLICIES,
    ltvRules: SAMPLE_LTV,
    promoPackages: SAMPLE_PROMOS,
    quickNotes: SAMPLE_NOTES,
    loanCases: SAMPLE_CASES,
    bankScreens: SAMPLE_SCREENS,
    hasGasConfigured: true,
  };

  it('tìm khách hàng theo tên không dấu, LDS, mã UDP và địa chỉ', () => {
    for (const query of ['nguyen van an', '1401LDS202600111', 'CSTD-TCV-NQ02', 'To Hieu']) {
      const groups = runGlobalSearch({ ...baseInput, query });
      const custGroup = groups.find((g) => g.kind === 'CUSTOMER');
      expect(custGroup?.items.length).toBe(1);
      expect(custGroup?.items[0].cif).toBe('1401000001234');
      expect(custGroup?.items[0].badge).toBe('QH 1');
    }
  });

  it('tìm quy định theo điều kiện/con số (150%, LTV) và ẩn internalNote khi isViewer=true', () => {
    const ownerRes = runGlobalSearch({ ...baseInput, query: '150%' });
    expect(ownerRes.find((g) => g.kind === 'POLICY')?.items[0].title).toContain('1499');

    const ltvRes = runGlobalSearch({ ...baseInput, query: 'LTV' });
    expect(ltvRes.find((g) => g.kind === 'POLICY')?.items.some((x) => x.title.includes('75%') || x.badge === '≤ 75%')).toBe(true);

    const ownerSecret = runGlobalSearch({ ...baseInput, query: 'cbtd xyz' });
    expect(ownerSecret.find((g) => g.kind === 'POLICY')?.items.length).toBe(1);

    const viewerSecret = runGlobalSearch({ ...baseInput, isViewer: true, query: 'cbtd xyz' });
    expect(viewerSecret.find((g) => g.kind === 'POLICY')).toBeUndefined();
  });

  it('tìm gói ưu đãi, màn hình ít dùng và ẩn note/hồ sơ nội bộ khi isViewer=true', () => {
    const promoRes = runGlobalSearch({ ...baseInput, query: 'noxh' });
    expect(promoRes.find((g) => g.kind === 'PROMO')?.items[0].title).toContain('nhà ở xã hội');

    const screenRes = runGlobalSearch({ ...baseInput, query: 'dpcb20' });
    expect(screenRes.find((g) => g.kind === 'SCREEN')?.items[0].badge).toBe('DPCB20');

    const ownerCase = runGlobalSearch({ ...baseInput, query: 'cau giay' });
    expect(ownerCase.find((g) => g.kind === 'CASE')?.items.length).toBe(1);

    const viewerCase = runGlobalSearch({ ...baseInput, isViewer: true, query: 'cau giay' });
    expect(viewerCase.find((g) => g.kind === 'CASE')).toBeUndefined();

    const viewerNote = runGlobalSearch({ ...baseInput, isViewer: true, query: 'tran thi mai' });
    expect(viewerNote.find((g) => g.kind === 'NOTE')).toBeUndefined();
  });
});
