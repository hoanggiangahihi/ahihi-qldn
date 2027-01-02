import { describe, expect, it } from 'vitest';
import {
  applyWorkbenchAssignment,
  buildSelfEvalPayload,
  calcKpiScore,
  computeIpcasKpiSnapshot,
  computeMonthlySalarySummary,
  createDefaultKpis,
  createDefaultSalaryKpiState,
  EXCHANGE_SCHEMA,
  getKvtForProfile,
  normalizeSalaryKpiState,
} from '../utils/salaryKpiEngine';
import type { LoanRecord } from '../types/loan';

describe('salaryKpiEngine (Quy chế lương 2027 — 07 nhóm KPIs)', () => {
  it('tạo đúng 07 nhóm KPIs chuẩn Slide 15 với tổng tỷ trọng 100%', () => {
    const kpis = createDefaultKpis();
    expect(kpis).toHaveLength(7);
    const totalWeight = kpis.reduce((acc, k) => acc + k.weight, 0);
    expect(totalWeight).toBe(100);
    expect(kpis.map((k) => k.key)).toEqual([
      'nguon_von',
      'du_no',
      'chat_luong_td',
      'phi_dich_vu',
      'thu_no_xlrr',
      'tai_chinh',
      'phat_trien_kh_spdv',
    ]);
  });

  it('phân biệt chính xác 2 loại dấu (*): CAP_GROWTH không cộng H_C vs RISK_LIMIT vượt trừ điểm', () => {
    const cap = calcKpiScore({
      key: 'du_no', label: '2. Dư nợ (*)', unit: 'tỷ', limitType: 'CAP_GROWTH',
      isLimit: false, weight: 25, plan: 100, actual: 130,
    });
    expect(cap.score).toBe(100);
    expect(cap.excessPct).toBe(0);
    expect(cap.cappedOverLimit).toBe(true);

    const risk = calcKpiScore({
      key: 'chat_luong_td', label: '3. Chất lượng TD (*)', unit: '%', limitType: 'RISK_LIMIT',
      isLimit: true, weight: 15, plan: 1.0, actual: 1.4,
    });
    expect(risk.breached).toBe(true);
    expect(risk.score).toBe(60);

    const normal = calcKpiScore({
      key: 'nguon_von', label: '1. Nguồn vốn', unit: 'tỷ', limitType: 'NORMAL',
      isLimit: false, weight: 20, plan: 100, actual: 125,
    });
    expect(normal.score).toBe(100);
    expect(normal.excessPct).toBe(25);
    expect(normal.cappedOverLimit).toBe(false);
  });

  it('tính đúng hệ số K_vt theo Điều 19 & đính chính Nhóm 2 PGD (29/12/2026)', () => {
    expect(getKvtForProfile('LANH_DAO_PGD', 1, 1)).toBe(1.1);
    expect(getKvtForProfile('LANH_DAO_PGD', 2, 1)).toBe(1.05);
    expect(getKvtForProfile('LANH_DAO_PGD', 3, 1)).toBe(1.0);
    expect(getKvtForProfile('CBTD', 1, 1)).toBe(1.0);
    expect(getKvtForProfile('CBTD', 1, 2)).toBe(1.15);
    expect(getKvtForProfile('CBTD', 1, 3)).toBe(1.2);
    expect(getKvtForProfile('GDV', 2, 2)).toBe(1.1);
    expect(getKvtForProfile('KIEM_SOAT', 2, 3)).toBe(1.15);
    expect(getKvtForProfile('GDV', 3, 3)).toBe(1.1);
  });

  it('tính đúng D_KPI không bù chéo vượt 100% và ước tính Kỳ 1/Kỳ 2', () => {
    const state = createDefaultSalaryKpiState('2027-01-05', 'Nguyễn Thị B');
    const ms = state.months['2027-01'];
    ms.kpis = [
      { key: 'du_no', label: 'Dư nợ', unit: 'tỷ', limitType: 'CAP_GROWTH', isLimit: false, weight: 50, plan: 100, actual: 140 },
      { key: 'nguon_von', label: 'Nguồn vốn', unit: 'tỷ', limitType: 'NORMAL', isLimit: false, weight: 30, plan: 100, actual: 80 },
      { key: 'chat_luong_td', label: 'Chất lượng TD', unit: '%', limitType: 'RISK_LIMIT', isLimit: true, weight: 20, plan: 1.0, actual: 0.7 },
    ];
    const sum = computeMonthlySalarySummary(state.profile, ms);
    expect(sum.dKpi).toBe(94); // 50 + 24 + 20
    expect(sum.kpiDetails[0].excessPct).toBe(0);
    expect(sum.kpiDetails[0].cappedOverLimit).toBe(true);
    expect(sum.dCm).toBe(100);
    expect(sum.hCv).toBe(0.958);
    expect(sum.estimatedKy1 + sum.estimatedKy2).toBe(sum.estimatedTotal);
  });

  it('tính đúng snapshot KPI gồm Nợ xấu, Nhóm 2 và Nhóm 5 từ Nút 4', () => {
    const loans = [
      { cif: '1401000000001', balance: 2_000_000_000, debtGroup: 'Nhóm 1' },
      { cif: '1401000000002', balance: 1_000_000_000, debtGroup: 'Nhóm 2' },
      { cif: '1401000000003', balance: 2_000_000_000, debtGroup: 'Nhóm 5' },
    ] as unknown as LoanRecord[];
    const snap = computeIpcasKpiSnapshot(loans);
    expect(snap.totalCustomersCount).toBe(3);
    expect(snap.duNoTy).toBe(5);
    expect(snap.noXauTy).toBe(2);
    expect(snap.tyLeNoXauPct).toBe(40);
    expect(snap.noNhom2Ty).toBe(1);
    expect(snap.tyLeNhom2Pct).toBe(20);
    expect(snap.noNhom5Ty).toBe(2);
    expect(snap.tyLeNhom5Pct).toBe(40);
  });

  it('tự động nâng cấp dữ liệu cũ 6 chỉ tiêu (no_xau -> chat_luong_td + thêm tai_chinh)', () => {
    const oldState = createDefaultSalaryKpiState('2027-01-01', 'Nguyễn Thị B');
    oldState.months['2027-01'].kpis = [
      { key: 'du_no', label: 'Dư nợ cũ', unit: 'tỷ đồng', isLimit: false, weight: 30, plan: 50, actual: 20 },
      { key: 'no_xau', label: 'Nợ xấu cũ', unit: '%', isLimit: true, weight: 15, plan: 1.0, actual: 0.5 },
    ];
    const migrated = normalizeSalaryKpiState(oldState);
    const kpis = migrated.months['2027-01'].kpis;
    expect(kpis).toHaveLength(7);
    expect(kpis.map((k) => k.key)).toEqual([
      'nguon_von',
      'du_no',
      'chat_luong_td',
      'phi_dich_vu',
      'thu_no_xlrr',
      'tai_chinh',
      'phat_trien_kh_spdv',
    ]);
    expect(kpis.find((k) => k.key === 'du_no')?.plan).toBe(50);
    expect(kpis.find((k) => k.key === 'chat_luong_td')?.actual).toBe(0.5);
    expect(kpis.some((k) => k.key === 'tai_chinh')).toBe(true);
  });

  it('round-trip đồng bộ JSON 2 chiều Workbench <-> AHi_Giang', () => {
    const state = createDefaultSalaryKpiState('2027-01-01', 'Nguyễn Thị B');
    const assignment = {
      schema: EXCHANGE_SCHEMA,
      kind: 'PGD_ASSIGNMENT' as const,
      exportedAt: '2027-01-01T00:00:00.000Z',
      month: '2027-01',
      officerCode: 'CB01',
      officerName: 'Nguyễn Thị B',
      roleKey: 'CBTD' as const,
      workGroup: 1 as const,
      cmnvLevel: 2 as const,
      salaryProfile: {
        ngachA1: 'ngach_7', bacA1: 3, ngachA2: 'ngach_45', bacA2: 3,
        allowances: ['dat_do_vung_1'], mtn: 3700000, mvt: 10500000, pc: 2000000,
        kvt: 1.15, a1: 5700000, a2: 12075000,
      },
      weights: { tKpi: 70, tCm: 30 },
      kpiTargets: createDefaultKpis(),
      assignedTasks: [
        { id: 't1', title: 'Rà soát nợ nhóm 2', complexity: 3 as const, dueDate: '2027-01-20', status: 'OPEN' as const },
      ],
    };
    const { nextState, month } = applyWorkbenchAssignment(state, JSON.stringify(assignment));
    expect(month).toBe('2027-01');
    expect(nextState.months['2027-01'].kpis).toHaveLength(7);
    const evalOut = buildSelfEvalPayload(nextState.profile, nextState.months['2027-01']);
    expect(evalOut.schema).toBe(EXCHANGE_SCHEMA);
    expect(evalOut.kind).toBe('OFFICER_SELF_EVAL');
    expect(evalOut.kpiSelfActuals).toHaveLength(7);
  });
});
