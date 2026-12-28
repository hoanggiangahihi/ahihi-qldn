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
    expect(
      rules.some(
        (r) =>
          r.id === 'policy_thau_chi_4468' &&
          r.status === 'ACTIVE' &&
          r.docRef.includes('4468') &&
          (r.replacesDocRef || '').includes('1499')
      )
    ).toBe(true);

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

  it('never leaks internal policy/FTP notes into buildPlannerZaloText', () => {
    const plan = createDefaultFinancialPlan();
    const res = calculateFinancialPlan(plan);
    const zaloText = buildPlannerZaloText(plan, res);
    expect(zaloText).not.toContain('21043');
    expect(zaloText).not.toContain('15266');
    expect(zaloText).not.toContain('Nội bộ CBTD');
  });
});
