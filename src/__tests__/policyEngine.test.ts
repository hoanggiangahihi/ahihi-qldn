import { describe, expect, it } from 'vitest';
import { createDefaultFinancialPlan } from '../types/planner';
import { buildPlannerZaloText, calculateFinancialPlan } from '../utils/loanCalculator';
import {
  createDefaultCollateralLtvRules,
  createDefaultPolicyRules,
  getContextualFtpNotes,
  getContextualPlannerNotes,
  matchPoliciesForSituation,
  migratePolicyRules,
} from '../utils/policyEngine';

describe('policyEngine', () => {
  const today = '2026-12-28';
  const rules = createDefaultPolicyRules(today);
  const ltvRules = createDefaultCollateralLtvRules();

  it('contains consolidated TSBD VBHN 2338/2339, NOXH NQ33, Thau chi 4468, CV 15266, CV 21043 and 4 templates', () => {
    expect(rules.some((r) => r.id === 'policy_tsbd_ltv_vbhn' && r.status === 'ACTIVE')).toBe(true);
    expect(rules.some((r) => r.id === 'policy_tsbd_thu_giu_15266' && r.docRef.includes('15266'))).toBe(true);
    expect(rules.some((r) => r.id === 'policy_ftp_phat_21043' && r.docRef.includes('21043'))).toBe(true);
    expect(
      rules.some(
        (r) =>
          r.id === 'policy_noxh_llvt_nq33' &&
          r.status === 'ACTIVE' &&
          r.docRef.includes('16354') &&
          r.docRef.includes('16445') &&
          r.docRef.includes('1735')
      )
    ).toBe(true);
    const thauChi = rules.find((r) => r.id === 'policy_thau_chi_4468');
    expect(thauChi).toBeDefined();
    expect(thauChi?.status).toBe('ACTIVE');
    expect(thauChi?.docRef).toContain('1499');
    expect(thauChi?.docRef).toContain('4468');
    expect(thauChi?.keyNumbers).toContain('PL 02/TC');
    expect(thauChi?.keyNumbers).toContain('PL 03/TC');
    expect(thauChi?.keyNumbers).toContain('150% lãi suất cho vay thấu chi trong hạn');
    expect(thauChi?.conditions).toContain('70 tuổi');
    expect(thauChi?.summary).toContain('không được rút tiền mặt');
    expect(thauChi?.exclusions).toContain('Cấm rút tiền mặt');
    expect(thauChi?.replacesDocRef || '').not.toContain('đang thiếu');
    expect(thauChi?.internalNote || '').not.toContain('đang thiếu');

    const templates = rules.filter((r) => r.status === 'DRAFT_TEMPLATE');
    expect(templates).toHaveLength(4);

    const bdsLtv = ltvRules.find((x) => x.id === 'ltv_bds_thi_truong');
    expect(bdsLtv?.maxLtvPercent).toBe(85);
  });

  it('detects LTV overflow in matchPoliciesForSituation', () => {
    const res = matchPoliciesForSituation(rules, ltvRules, {
      segment: 'CA_NHAN',
      category: 'CHO_VAY_THONG_THUONG',
      collateralType: 'BDS',
      collateralValue: 2_000_000_000,
      loanAmount: 1_900_000_000, // 95% > 85%
    });
    expect(res.isOverLtv).toBe(true);
    expect(res.maxLoanByLtv).toBe(1_700_000_000);
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(res.matchedRules.some((r) => r.category === 'TSBD')).toBe(true);
  });

  it('generates contextual notes for planner and FTP tab', () => {
    const plannerNotes = getContextualPlannerNotes(
      rules,
      ltvRules,
      'CHO_VAY_THONG_THUONG',
      'BDS',
      1_800_000_000,
      2_000_000_000
    );
    expect(plannerNotes[0]?.level).toBe('danger');
    expect(plannerNotes[0]?.docRef).toContain('2338');

    const ftpNotes = getContextualFtpNotes(rules, 7.2, 6.8, 0.4);
    expect(ftpNotes.some((n) => n.docRef?.includes('21043'))).toBe(true);
    expect(ftpNotes.some((n) => n.level === 'warn')).toBe(true);
  });

  it('migrates missing default rules and upgrades NOXH template without overwriting custom rules', () => {
    const customRule = {
      ...rules[0],
      id: 'custom_user_rule_1',
      title: 'Quy định riêng của Chi nhánh',
    };
    const oldNoxhTemplate = {
      ...rules[0],
      id: 'tpl_cho_vay_noxh',
      category: 'CHO_VAY_NOXH' as const,
      status: 'DRAFT_TEMPLATE' as const,
      title: '[Khung mẫu] NOXH cũ',
    };
    const migrated = migratePolicyRules([customRule, oldNoxhTemplate], today);
    expect(migrated.changed).toBe(true);
    expect(migrated.rules.some((r) => r.id === 'custom_user_rule_1')).toBe(true);
    expect(migrated.rules.some((r) => r.id === 'policy_noxh_llvt_nq33')).toBe(true);
    expect(migrated.rules.some((r) => r.id === 'tpl_cho_vay_noxh')).toBe(false);
    expect(migrated.rules.some((r) => r.id === 'policy_thau_chi_4468')).toBe(true);
  });

  it('upgrades old policy_thau_chi_4468 missing 1499 without overwriting user-edited card', () => {
    const oldThauChi = {
      ...rules[0],
      id: 'policy_thau_chi_4468',
      category: 'CHO_VAY_THAU_CHI' as const,
      status: 'ACTIVE' as const,
      replacesDocRef: 'SĐBS Quy định 1499/QyĐ-NHNo-TD (23/06/2023) — Lưu ý: đang thiếu bản gốc 1499, sẽ hợp nhất bổ sung khi có file',
      internalNote: 'Lưu ý đang thiếu văn bản gốc 1499/QyĐ-NHNo-TD (23/06/2023).',
    };
    const migratedOld = migratePolicyRules([oldThauChi], today);
    expect(migratedOld.changed).toBe(true);
    const upgradedCard = migratedOld.rules.find((r) => r.id === 'policy_thau_chi_4468');
    expect(upgradedCard?.keyNumbers).toContain('PL 02/TC');
    expect(upgradedCard?.replacesDocRef || '').not.toContain('đang thiếu');

    const userEditedThauChi = {
      ...rules[0],
      id: 'policy_thau_chi_4468',
      category: 'CHO_VAY_THAU_CHI' as const,
      status: 'ACTIVE' as const,
      title: 'Thấu chi đã chỉnh sửa riêng',
      replacesDocRef: 'Ghi chú riêng của CBTD',
      internalNote: 'Ghi chú nội bộ riêng',
    };
    const migratedEdited = migratePolicyRules([userEditedThauChi], today);
    const keptCard = migratedEdited.rules.find((r) => r.id === 'policy_thau_chi_4468');
    expect(keptCard?.title).toBe('Thấu chi đã chỉnh sửa riêng');
  });

  it('warns on CHO_VAY_THAU_CHI general rules and 50% BDS cap in matchPoliciesForSituation', () => {
    const res = matchPoliciesForSituation(rules, ltvRules, {
      segment: 'CA_NHAN',
      category: 'CHO_VAY_THAU_CHI',
      collateralType: 'BDS',
      collateralValue: 2_000_000_000,
      loanAmount: 1_200_000_000, // 60% > 50% PL 05/TC
    });
    expect(res.warnings.some((w) => w.includes('Không được rút tiền mặt') && w.includes('70 tuổi'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('PL 05/TC') && w.includes('50%'))).toBe(true);
  });

  it('never leaks internal policy/FTP notes into buildPlannerZaloText', () => {
    const plan = createDefaultFinancialPlan();
    const res = calculateFinancialPlan(plan);
    const zaloText = buildPlannerZaloText(plan, res);
    expect(zaloText).not.toContain('21043');
    expect(zaloText).not.toContain('15266');
    expect(zaloText).not.toContain('Nội bộ CBTD');
  });
});
