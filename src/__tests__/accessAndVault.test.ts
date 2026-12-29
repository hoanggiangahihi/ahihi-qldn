import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isOwnerLockedRoute,
  isRouteAllowedForRole,
  normalizeAccessRole,
  resolveInitialRoleForMigration,
} from '../utils/accessControl';
import {
  buildPersonalBackupJson,
  mergePersonalBackup,
  parsePersonalBackupJson,
  readPersonalMirror,
  writePersonalMirror,
  type PersonalBackupPayload,
} from '../utils/localVault';
import { runGlobalSearch } from '../utils/globalSearchEngine';
import { DEFAULT_SETTINGS, type LoanRecord } from '../types/loan';
import type { BankScreenItem, LoanCase, PromoPackage, QuickNote } from '../types/workflow';
import type { PolicyRuleItem } from '../types/policy';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('accessControl (3 chế độ SHARED / OWNER / VIEWER)', () => {
  it('DEFAULT_SETTINGS mặc định là SHARED và không chứa thông tin cá nhân của Chủ sở hữu', () => {
    expect(DEFAULT_SETTINGS.accessRole).toBe('SHARED');
    expect(DEFAULT_SETTINGS.officerCode).toBe('');
    expect(DEFAULT_SETTINGS.officerName).toBe('');
    expect(DEFAULT_SETTINGS.gasUrl).toBe('');
    expect(DEFAULT_SETTINGS.gasApiKey).toBe('');
  });

  it('normalizeAccessRole chuẩn hóa an toàn về SHARED nếu giá trị lạ', () => {
    expect(normalizeAccessRole('OWNER')).toBe('OWNER');
    expect(normalizeAccessRole('VIEWER')).toBe('VIEWER');
    expect(normalizeAccessRole('SHARED')).toBe('SHARED');
    expect(normalizeAccessRole(undefined)).toBe('SHARED');
    expect(normalizeAccessRole('ADMIN')).toBe('SHARED');
  });

  it('resolveInitialRoleForMigration giữ OWNER cho máy cũ và đặt SHARED cho máy mới', () => {
    expect(resolveInitialRoleForMigration(undefined, false)).toBe('SHARED');
    expect(resolveInitialRoleForMigration(undefined, true)).toBe('OWNER');
    expect(resolveInitialRoleForMigration({ accessRole: 'OWNER' }, false)).toBe('OWNER');
    expect(resolveInitialRoleForMigration({ accessRole: 'VIEWER' }, true)).toBe('VIEWER');
    expect(resolveInitialRoleForMigration({ accessRole: 'SHARED' }, true)).toBe('SHARED');
    expect(resolveInitialRoleForMigration({ gasUrl: 'https://script.google.com/exec' }, false)).toBe(
      'OWNER'
    );
  });

  it('SHARED bị chặn BTN4 và BTN5, được phép dùng đầy đủ các nút còn lại', () => {
    expect(isOwnerLockedRoute('SHARED', 'BTN4')).toBe(true);
    expect(isOwnerLockedRoute('SHARED', 'BTN5')).toBe(true);
    expect(isOwnerLockedRoute('SHARED', 'BTN1')).toBe(false);
    expect(isOwnerLockedRoute('SHARED', 'BTN2')).toBe(false);
    expect(isOwnerLockedRoute('SHARED', 'BTN3')).toBe(false);
    expect(isOwnerLockedRoute('SHARED', 'BTN6')).toBe(false);
    expect(isOwnerLockedRoute('SHARED', 'BTN7')).toBe(false);
    expect(isOwnerLockedRoute('SHARED', 'BTN8')).toBe(false);

    expect(isRouteAllowedForRole('SHARED', 'BTN4')).toBe(false);
    expect(isRouteAllowedForRole('SHARED', 'BTN5')).toBe(false);
    expect(isRouteAllowedForRole('SHARED', 'BTN2')).toBe(true);
    expect(isRouteAllowedForRole('SHARED', 'BTN3')).toBe(true);
    expect(isRouteAllowedForRole('OWNER', 'BTN4')).toBe(true);
    expect(isRouteAllowedForRole('OWNER', 'BTN5')).toBe(true);
    expect(isRouteAllowedForRole('VIEWER', 'BTN4')).toBe(true);
    expect(isRouteAllowedForRole('VIEWER', 'BTN5')).toBe(false);
  });
});

describe('globalSearchEngine ở chế độ SHARED', () => {
  const sampleLoan: LoanRecord = {
    cif: '1401000009999',
    branchCode: '1401',
    customerName: 'Nguyễn Văn Bí Mật',
    customerType: 'CA_NHAN',
    customerTypeName: 'Cá nhân',
    lavNo: '1401LAV1',
    lavDate: '2026-01-01',
    lavMaturityDate: '2027-01-01',
    ldsNo: '1401LDS1',
    ldsDate: '2026-01-01',
    ldsMaturityDate: '2027-01-01',
    interestRate: 8,
    balance: 1_000_000_000,
    overdueInterest: 0,
    loanType: 'Ngắn hạn',
    nextPrincipalDate: '2026-12-01',
    nextInterestDate: '2026-12-01',
    debtGroup: 1,
    debtGroupLabel: 'Nhóm 1',
    isBadDebt: false,
    officerCode: 'TEST',
    officerName: 'CBTD Test',
    creditType: 'Line',
  };

  const sampleNote: QuickNote = {
    id: 'n-shared',
    customerName: 'Khách Riêng Của Tôi',
    phone: '0900000000',
    content: 'Chốt vay 2 tỷ thế chấp nhà',
    pinned: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const sampleCase: LoanCase = {
    id: 'c-shared',
    customerName: 'Hồ Sơ Cá Nhân',
    phone: '0911111111',
    loanAmount: 1_500_000_000,
    termMonths: 120,
    promoRate: 6.5,
    promoMonths: 12,
    regularRate: 9,
    purpose: 'MUA_NHA_DAT',
    agreedTerms: {
      collateralDesc: 'Sổ đỏ Đống Đa',
      packageName: '',
      feeAndInsurance: '',
      appointmentDate: '',
      missingDocsNote: '',
      extraNote: '',
    },
    steps: [],
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const samplePolicy: PolicyRuleItem[] = [
    {
      id: 'pol-1',
      category: 'CHO_VAY_THAU_CHI',
      title: 'Quy định thấu chi',
      docRef: 'QĐ 4468',
      effectiveDate: '2026-01-01',
      status: 'ACTIVE',
      summary: 'Tóm tắt thấu chi',
      keyNumbers: '150%',
      conditions: '',
      exclusions: '',
      internalNote: '',
      updatedAt: '2026-01-01',
    },
  ];

  const samplePromo: PromoPackage[] = [
    {
      id: 'pr-1',
      name: 'Gói ưu đãi mua nhà',
      group: 'TRUNG_DAI_HAN_BDS',
      docRef: 'CV 100',
      tiers: [{ id: 't1', months: 12, rate: 6.5 }],
      regularRate: 9,
      floatFormula: '',
      prepaymentFee: '',
      conditions: '',
      validFrom: '',
      validTo: '',
      updatedAt: '2026-01-01',
    },
  ];

  const sampleScreen: BankScreenItem[] = [
    {
      id: 'scr-1',
      code: 'DPCB20',
      title: 'Thấu chi',
      category: 'IPCAS',
      note: '',
      pinned: false,
      createdAt: '2026-01-01',
      updatedAt: '2026-01-01',
    },
  ];

  it('ẩn khách hàng Nút 4 và điều hướng Nút 4/5/SYNC nhưng giữ NOTE/CASE/POLICY/PROMO/SCREEN', () => {
    const base = {
      isViewer: false,
      isShared: true,
      loans: [sampleLoan],
      overdueLdsSet: new Set(['1401LDS1']),
      policyRules: samplePolicy,
      ltvRules: [],
      promoPackages: samplePromo,
      quickNotes: [sampleNote],
      loanCases: [sampleCase],
      bankScreens: sampleScreen,
      hasGasConfigured: true,
    };

    expect(
      runGlobalSearch({ ...base, query: 'bi mat' }).find((g) => g.kind === 'CUSTOMER')
    ).toBeUndefined();
    expect(
      runGlobalSearch({ ...base, query: 'sau cho vay' }).find((g) => g.kind === 'ACTION')
    ).toBeUndefined();
    expect(
      runGlobalSearch({ ...base, query: 'dong bo drive' }).find((g) => g.kind === 'ACTION')
    ).toBeUndefined();

    expect(
      runGlobalSearch({ ...base, query: 'khach rieng' }).find((g) => g.kind === 'NOTE')?.items
        .length
    ).toBe(1);
    expect(
      runGlobalSearch({ ...base, query: 'dong da' }).find((g) => g.kind === 'CASE')?.items.length
    ).toBe(1);
    expect(
      runGlobalSearch({ ...base, query: '4468' }).find((g) => g.kind === 'POLICY')?.items.length
    ).toBe(1);
    expect(
      runGlobalSearch({ ...base, query: 'mua nha' }).find((g) => g.kind === 'PROMO')?.items.length
    ).toBe(1);
    expect(
      runGlobalSearch({ ...base, query: 'dpcb20' }).find((g) => g.kind === 'SCREEN')?.items.length
    ).toBe(1);
  });
});

describe('localVault (mirror backup & sao lưu/khôi phục JSON)', () => {
  const originalLs = (globalThis as { localStorage?: Storage }).localStorage;

  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = createMemoryStorage();
  });

  afterEach(() => {
    if (originalLs === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = originalLs;
    }
  });

  it('buildPersonalBackupJson loại bỏ mọi trường secret và parse kiểm tra chặt chẽ', () => {
    const raw = buildPersonalBackupJson({
      roleAtExport: 'OWNER',
      savedPlans: [],
      quickNotes: [
        {
          id: 'q1',
          customerName: 'A',
          phone: '',
          content: 'Note 1',
          pinned: false,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      loanCases: [],
      // Giả lập lỡ truyền kèm secret
      ...({
        gasUrl: 'https://secret.example.com',
        gasApiKey: 'SUPER_SECRET_KEY',
        geminiApiKey: 'AIzaSecret',
        pinCode: '123456',
      } as Record<string, unknown>),
    });

    expect(raw).not.toContain('SUPER_SECRET_KEY');
    expect(raw).not.toContain('secret.example.com');
    expect(raw).not.toContain('AIzaSecret');
    expect(raw).not.toContain('123456');

    const parsed = parsePersonalBackupJson(raw);
    expect(parsed.quickNotes.length).toBe(1);
    expect(() => parsePersonalBackupJson('{invalid')).toThrow();
    expect(() => parsePersonalBackupJson('{"schemaVersion":99}')).toThrow();
  });

  it('mergePersonalBackup giữ bản mới hơn theo updatedAt và gộp đủ bản ghi chưa có', () => {
    const current: PersonalBackupPayload = {
      schemaVersion: 1,
      exportedAt: '2026-12-20T00:00:00.000Z',
      roleAtExport: 'OWNER',
      savedPlans: [],
      quickNotes: [
        {
          id: 'n1',
          customerName: 'KH 1',
          phone: '',
          content: 'Bản mới trên máy',
          pinned: false,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-20T00:00:00.000Z',
        },
      ],
      loanCases: [],
      customDocTypes: ['Mẫu A'],
    };

    const incoming: PersonalBackupPayload = {
      schemaVersion: 1,
      exportedAt: '2026-12-25T00:00:00.000Z',
      roleAtExport: 'OWNER',
      savedPlans: [],
      quickNotes: [
        {
          id: 'n1',
          customerName: 'KH 1',
          phone: '',
          content: 'Bản cũ trong file',
          pinned: false,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
        {
          id: 'n2',
          customerName: 'KH 2',
          phone: '',
          content: 'Ghi chú bổ sung',
          pinned: true,
          createdAt: '2026-12-15T00:00:00.000Z',
          updatedAt: '2026-12-15T00:00:00.000Z',
        },
      ],
      loanCases: [],
      customDocTypes: ['Mẫu A', 'Mẫu B'],
    };

    const merged = mergePersonalBackup(current, incoming);
    expect(merged.quickNotes.find((x) => x.id === 'n1')?.content).toBe('Bản mới trên máy');
    expect(merged.quickNotes.find((x) => x.id === 'n2')?.content).toBe('Ghi chú bổ sung');
    expect(merged.customDocTypes).toEqual(['Mẫu A', 'Mẫu B']);
  });

  it('writePersonalMirror và readPersonalMirror hoạt động ổn định', () => {
    const ok = writePersonalMirror({
      quickNotes: [
        {
          id: 'm1',
          customerName: 'Mirror KH',
          phone: '',
          content: 'Dữ liệu dự phòng',
          pinned: true,
          createdAt: '2026-12-01T00:00:00.000Z',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });
    expect(ok).toBe(true);
    const read = readPersonalMirror();
    expect(read?.quickNotes?.[0]?.customerName).toBe('Mirror KH');
  });
});
