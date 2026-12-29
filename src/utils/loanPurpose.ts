import type { PolicyCategory } from '../types/policy';
import type {
  FinancialPlanInput,
  LegacyLoanPurpose,
  LoanPurpose,
} from '../types/planner';

export interface PurposeConfig {
  label: string;
  shortLabel: string;
  defaultTerm: number;
  maxTerm: number;
  shortTermLocked: boolean;
  isOverdraft: boolean;
  unsecured: boolean;
  policyCategory: PolicyCategory;
  docs: string[];
}

export const PURPOSE_ORDER: LoanPurpose[] = [
  'MUA_NHA_DAT',
  'NOXH',
  'DO_DUNG_SINH_HOAT',
  'PT_DOI_SONG',
  'TIN_CHAP_LUONG',
  'PT_KINH_DOANH',
  'DAU_TU_XD_KD',
  'BS_VLD',
  'THAU_CHI_TSBD',
  'THAU_CHI_TIN_CHAP',
];

export const PURPOSE_CONFIG: Record<LoanPurpose, PurposeConfig> = {
  MUA_NHA_DAT: {
    label: 'Mua nhà ở, đất ở',
    shortLabel: 'Mua nhà, đất ở',
    defaultTerm: 240,
    maxTerm: 360,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Hợp đồng đặt cọc / Hợp đồng mua bán công chứng',
      'Hóa đơn, chứng từ chuyển tiền thanh toán vốn tự có',
    ],
  },
  NOXH: {
    label: 'Mua nhà ở xã hội (NQ33)',
    shortLabel: 'Mua NOXH',
    defaultTerm: 240,
    maxTerm: 300,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_NOXH',
    docs: [
      'Giấy tờ chứng minh đối tượng & điều kiện mua NOXH (NQ33/NĐ 100/2024)',
      'Hợp đồng mua bán / thuê mua NOXH với chủ đầu tư',
      'Hóa đơn, chứng từ chuyển tiền thanh toán vốn tự có',
    ],
  },
  DO_DUNG_SINH_HOAT: {
    label: 'Mua sắm đồ dùng sinh hoạt',
    shortLabel: 'Đồ dùng sinh hoạt',
    defaultTerm: 36,
    maxTerm: 60,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Báo giá / Hợp đồng / Hóa đơn mua sắm đồ dùng sinh hoạt',
      'Chứng từ thanh toán phần vốn đối ứng',
    ],
  },
  PT_DOI_SONG: {
    label: 'Mua sắm phương tiện phục vụ đời sống',
    shortLabel: 'PT phục vụ đời sống',
    defaultTerm: 60,
    maxTerm: 96,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Hợp đồng mua bán / Báo giá / Hóa đơn mua xe ô tô, phương tiện',
      'Chứng từ thanh toán phần vốn đối ứng',
    ],
  },
  TIN_CHAP_LUONG: {
    label: 'Tiêu dùng tín chấp theo lương (không TSBĐ)',
    shortLabel: 'Tín chấp theo lương',
    defaultTerm: 36,
    maxTerm: 60,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: true,
    policyCategory: 'CHO_VAY_TIN_CHAP',
    docs: [
      'Hợp đồng lao động, xác nhận lương & sao kê TK nhận lương tại Agribank',
      'Phương án sử dụng vốn tiêu dùng',
    ],
  },
  PT_KINH_DOANH: {
    label: 'Mua sắm phương tiện phục vụ kinh doanh',
    shortLabel: 'PT phục vụ kinh doanh',
    defaultTerm: 60,
    maxTerm: 84,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Hợp đồng mua bán / Báo giá phương tiện',
      'Giấy chứng nhận ĐKKD / Hộ kinh doanh',
      'Phương án sản xuất kinh doanh, hợp đồng đầu vào/đầu ra, hóa đơn chứng từ',
    ],
  },
  DAU_TU_XD_KD: {
    label: 'Đầu tư xây dựng phục vụ kinh doanh',
    shortLabel: 'Đầu tư XD phục vụ KD',
    defaultTerm: 84,
    maxTerm: 120,
    shortTermLocked: false,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Giấy phép xây dựng (nếu thuộc diện phải xin phép) / Dự toán chi phí',
      'Hợp đồng thi công, biên nhận đặt cọc, biên bản nghiệm thu, hóa đơn VLXD',
      'Giấy chứng nhận ĐKKD / Hộ kinh doanh, phương án sản xuất kinh doanh',
    ],
  },
  BS_VLD: {
    label: 'Bổ sung vốn lưu động kinh doanh (món / hạn mức)',
    shortLabel: 'Bổ sung vốn lưu động',
    defaultTerm: 12,
    maxTerm: 12,
    shortTermLocked: true,
    isOverdraft: false,
    unsecured: false,
    policyCategory: 'CHO_VAY_THONG_THUONG',
    docs: [
      'Giấy chứng nhận ĐKKD / Hộ kinh doanh',
      'Phương án sản xuất kinh doanh, hợp đồng đầu vào/đầu ra, hóa đơn chứng từ',
    ],
  },
  THAU_CHI_TSBD: {
    label: 'Vay thấu chi – có TSBĐ (4468-PL05)',
    shortLabel: 'Thấu chi có TSBĐ',
    defaultTerm: 12,
    maxTerm: 12,
    shortTermLocked: true,
    isOverdraft: true,
    unsecured: false,
    policyCategory: 'CHO_VAY_THAU_CHI',
    docs: [
      'Giấy đề nghị cấp hạn mức thấu chi & Phương án sử dụng vốn',
      'Hồ sơ TSBĐ QSDĐ ở / nhà ở (PL05/TC - QĐ 4468)',
      'Sao kê tài khoản thanh toán tại Agribank',
    ],
  },
  THAU_CHI_TIN_CHAP: {
    label: 'Vay thấu chi – không TSBĐ (4468-PL01)',
    shortLabel: 'Thấu chi tín chấp',
    defaultTerm: 12,
    maxTerm: 12,
    shortTermLocked: true,
    isOverdraft: true,
    unsecured: true,
    policyCategory: 'CHO_VAY_THAU_CHI',
    docs: [
      'Giấy đề nghị cấp hạn mức thấu chi & Phương án sử dụng vốn phục vụ đời sống',
      'Sao kê tài khoản thanh toán / tài khoản nhận lương tại Agribank',
      'Chứng từ chứng minh mục đích tiêu dùng / đời sống (nếu áp dụng theo quy định)',
    ],
  },
};

export const SHORT_TERM_LOCKED_PURPOSES: LoanPurpose[] = PURPOSE_ORDER.filter(
  (p) => PURPOSE_CONFIG[p].shortTermLocked
);

export function normalizeLoanPurpose(
  raw: string | LoanPurpose | LegacyLoanPurpose | undefined,
  termMonths = 0
): LoanPurpose {
  if (raw && (PURPOSE_ORDER as string[]).includes(raw)) return raw as LoanPurpose;
  switch (raw) {
    case 'MUA_BDS':
    case 'XAY_SUA_NHA':
      return 'MUA_NHA_DAT';
    case 'TIEU_DUNG_OTO':
      return 'PT_DOI_SONG';
    case 'THAU_CHI':
      return 'THAU_CHI_TIN_CHAP';
    case 'SXKD':
      return termMonths > 0 && termMonths <= 12 ? 'BS_VLD' : 'DAU_TU_XD_KD';
    default:
      return 'MUA_NHA_DAT';
  }
}

export function normalizeFinancialPlan(p: FinancialPlanInput): FinancialPlanInput {
  return {
    ...p,
    purpose: normalizeLoanPurpose(p.purpose as string, p.termMonths),
    hasPromo: p.hasPromo === undefined ? (p.promoMonths || 0) > 0 : p.hasPromo,
  };
}

export function isOverdraftPurpose(p: string | undefined): boolean {
  return PURPOSE_CONFIG[normalizeLoanPurpose(p)].isOverdraft;
}

export function isShortTermLocked(p: string | undefined): boolean {
  return PURPOSE_CONFIG[normalizeLoanPurpose(p)].shortTermLocked;
}

export function getPurposeLabel(p: string | undefined): string {
  return PURPOSE_CONFIG[normalizeLoanPurpose(p)].label;
}
