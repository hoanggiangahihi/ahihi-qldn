import type { LoanRecord } from '../types/loan';
import type { Check30Item, RevaluationItem } from './postLoanEngine';
import type { LoanCase } from '../types/workflow';
import type {
  KhoanLuongAssignmentPayload,
  KhoanLuongSelfEvalPayload,
  KpiTargetItem,
  MonthlySalaryEvalState,
  MonthlyWorkTaskItem,
  OfficerSalaryProfile,
  SalaryKpiState,
  SalaryRoleKey,
} from '../types/salaryKpi';

export const EXCHANGE_SCHEMA = 'agribank_khoan_luong_v1' as const;

export const DEFAULT_ROLE_WEIGHTS: Record<SalaryRoleKey, { tKpi: number; tCm: number; label: string }> = {
  CBTD: { tKpi: 70, tCm: 30, label: 'CBTD / QHKH' },
  GDV: { tKpi: 60, tCm: 40, label: 'Giao dịch viên (GDV)' },
  KIEM_SOAT: { tKpi: 50, tCm: 50, label: 'Kiểm soát' },
  LANH_DAO_PGD: { tKpi: 50, tCm: 50, label: 'Lãnh đạo PGD' },
};

// Hệ số Kvt theo Điều 19 (Slide 44 ngày 29/12/2026) & phân nhóm PGD (Slide 35 ngày 29/12/2026)
export const KVT_MANAGER: Record<1 | 2 | 3, number> = { 1: 1.1, 2: 1.05, 3: 1.0 };

export const KVT_CMNV: Record<1 | 2 | 3, Record<1 | 2 | 3, number>> = {
  1: { 1: 1.0, 2: 1.0, 3: 1.0 },
  2: { 1: 1.15, 2: 1.1, 3: 1.05 },
  3: { 1: 1.2, 2: 1.15, 3: 1.1 },
};

export const WORK_GROUP_OPTIONS: Array<{ value: 1 | 2 | 3; label: string; cap3Ratio: number }> = [
  { value: 1, label: 'Nhóm 1 — PGD KD trực tiếp (trần Cấp 3: 60%)', cap3Ratio: 0.6 },
  { value: 2, label: 'Nhóm 2 — PGD CMNV còn lại (ĐC 29/12, trần 40%)', cap3Ratio: 0.4 },
  { value: 3, label: 'Nhóm 3 — Phòng Tổng hợp khác (trần 20%)', cap3Ratio: 0.2 },
];

export function getKvtForProfile(
  roleKey: SalaryRoleKey,
  workGroup: 1 | 2 | 3,
  cmnvLevel: 1 | 2 | 3
): number {
  const g: 1 | 2 | 3 = workGroup === 2 || workGroup === 3 ? workGroup : 1;
  if (roleKey === 'LANH_DAO_PGD') {
    return KVT_MANAGER[g];
  }
  const lv: 1 | 2 | 3 = cmnvLevel === 2 || cmnvLevel === 3 ? cmnvLevel : 1;
  return KVT_CMNV[lv][g];
}

export const SALARY_GLOSSARY_ITEMS: Array<{ term: string; desc: string }> = [
  { term: 'A1 (Lương cơ bản)', desc: 'Lương theo thâm niên (Mtn) + phụ cấp (Vùng I: 2,0tr; Tổ trưởng PGD: 1,0tr; độc hại quầy loại II: 550k).' },
  { term: 'A2 (Lương vị trí)', desc: 'A2 = Mvt × K_A2 × K_vt. Gắn vị trí, nhóm phòng & cấp độ CMNV (Nhóm 1: 1,0 / 1,15 / 1,2).' },
  { term: 'A2_TT & A2_K', desc: 'A2_TT (ngày thực tế + đi học đạt) CÓ nhân H_CV. A2_K (phép/lễ, đi học KĐ ×0,5) KHÔNG nhân H_CV.' },
  { term: 'A3 (Thù lao hiệu quả)', desc: 'Chia từ quỹ khoán tài chính theo A2 × H_CVN (KHÔNG chặn trần 1,0 cuối năm).' },
  { term: 'CASA', desc: 'Tỷ lệ tiền gửi không kỳ hạn / tổng nguồn vốn — nguồn vốn giá rẻ tăng hiệu quả tài chính.' },
  { term: '(*) Hạn mức tăng trưởng', desc: 'VD Nhóm 2 Dư nợ: vượt hạn mức KHÔNG tính vượt KH và KHÔNG được cộng hệ số H_C.' },
  { term: '(*) Mức tối đa rủi ro', desc: 'VD Nhóm 3 Chất lượng TD (Nợ xấu, nhóm 2, nhóm 5): cao hơn mức giao sẽ bị giảm điểm.' },
  { term: 'D_TR (Không trừ trùng)', desc: 'Trừ tuân thủ nội quy, quy trình, kỷ luật KH, kiểm tra NV. Mỗi lỗi chỉ trừ 1 lần, không trừ trùng D_CL/D_TD.' },
  { term: 'H_CV / H_C / H_CVN', desc: 'H_CV tháng tối đa 1,0. Cuối năm: H_CVN = TB(H_CV các tháng) + Hệ số cộng H_C.' },
  { term: 'Yếu tố khách quan', desc: 'Chính sách, điều chỉnh KH, thiên tai/dịch bệnh được HĐL xem xét. Chậm tiến độ bị thu hồi KH không phải khách quan.' },
  { term: 'Phân nhóm PGD (Đính chính 29/12/2026)', desc: 'PGD tín dụng, QLN, KT cho vay, tư vấn/bán SPDV tại quầy thuộc Nhóm 1 (trần Cấp 3: 60%). Lĩnh vực CMNV còn lại tại PGD thuộc Nhóm 2 (trần 40%). Nhóm 3 chỉ còn Phòng Tổng hợp còn lại.' },
  { term: 'K_vt đặc thù, 11 ngày & 70%', desc: 'QL nhiều lĩnh vực lấy nhóm cao nhất; NV ≥2 lĩnh vực lấy nhóm chính. Không tính nâng bậc: <11 ngày bỏ qua, ≥11 ngày tính 1 tháng. Đổi vị trí tăng >70% khoảng cách 2 bậc liền kề reset mốc xét A2; bảo lưu tối đa 12T (Đ15).' },
  { term: 'Mốc triển khai 2027', desc: 'Chốt dữ liệu 31/12/2026 → Hiệu lực 01/01/2027 → Nộp CX-05 trước 31/01/2027 → CN I ban hành QC giao khoán chậm nhất 31/03/2027.' },
];

export function createDefaultKpis(): KpiTargetItem[] {
  return [
    {
      key: 'nguon_von',
      label: '1. Nguồn vốn',
      unit: 'tỷ đồng',
      limitType: 'NORMAL',
      isLimit: false,
      weight: 20,
      plan: 0,
      actual: 0,
      components: 'Tiền gửi dân cư/TCKT, VND/USD; tăng trưởng; bình quân; CASA; số lượng KH tiền gửi (cả kênh trực tuyến)',
      guideNote: 'Vượt 100% tính tối đa 100đ/tháng; phần vượt lưu xét hệ số cộng H_C cuối năm.',
    },
    {
      key: 'du_no',
      label: '2. Dư nợ (*)',
      unit: 'tỷ đồng',
      limitType: 'CAP_GROWTH',
      isLimit: false,
      weight: 25,
      plan: 0,
      actual: 0,
      components: 'Tổng dư nợ (*), dư nợ tăng trưởng (*), tỷ lệ trung dài hạn (*); bình quân; KHCN/KHPN; NN&NT; số KH vay',
      guideNote: '(*) Hạn mức tăng trưởng: vượt giới hạn KHÔNG tính vượt KH, KHÔNG cộng H_C.',
    },
    {
      key: 'chat_luong_td',
      label: '3. Chất lượng tín dụng (*)',
      unit: '%',
      limitType: 'RISK_LIMIT',
      isLimit: true,
      weight: 15,
      plan: 1.0,
      actual: 0,
      components: 'Tỷ lệ nợ xấu nội bảng (*), nợ nhóm 2 (*), nợ nhóm 5 (*)',
      guideNote: '(*) Mức tối đa về rủi ro/chất lượng: ≤ kế hoạch đạt 100đ; cao hơn mức giao sẽ bị giảm điểm.',
    },
    {
      key: 'phi_dich_vu',
      label: '4. Doanh thu phí dịch vụ',
      unit: 'triệu đồng',
      limitType: 'NORMAL',
      isLimit: false,
      weight: 10,
      plan: 0,
      actual: 0,
      components: 'Tổng thu DV; thanh toán, TTQT, kiều hối, bảo lãnh, thẻ, E-banking, ngân quỹ, KDNH…; Bancassurance; KH NHĐT',
      guideNote: 'Gồm phí DV truyền thống, Bancassurance và KH sử dụng Agribank Plus / E-banking / OTT.',
    },
    {
      key: 'thu_no_xlrr',
      label: '5. Thu nợ đã XLRR',
      unit: 'triệu đồng',
      limitType: 'NORMAL',
      isLimit: false,
      weight: 10,
      plan: 0,
      actual: 0,
      components: 'Thu nợ đã xử lý rủi ro',
      guideNote: 'Đo bằng số tiền thực thu từ các khoản nợ đã xử lý rủi ro trong kỳ.',
    },
    {
      key: 'tai_chinh',
      label: '6. Tài chính',
      unit: 'triệu đồng',
      limitType: 'NORMAL',
      isLimit: false,
      weight: 10,
      plan: 0,
      actual: 0,
      components: 'Chênh lệch thu – chi chưa lương trước/sau trích lập DPRR của KH, danh mục do NLĐ quản lý',
      guideNote: 'Phản ánh hiệu quả sinh lời ròng của danh mục KH do cán bộ quản lý.',
    },
    {
      key: 'phat_trien_kh_spdv',
      label: '7. Phát triển KH, SPDV',
      unit: 'KH/SP',
      limitType: 'NORMAL',
      isLimit: false,
      weight: 10,
      plan: 0,
      actual: 0,
      components: 'TKTT, thẻ tín dụng, thanh toán hóa đơn, KH mới, KH mục tiêu, chỉ tiêu khác',
      guideNote: 'Theo dõi số lượng phát triển mới KH, TKTT, thẻ tín dụng, thanh toán hóa đơn.',
    },
  ];
}

export function normalizeSalaryKpiState(raw: SalaryKpiState): SalaryKpiState {
  const defaults = createDefaultKpis();
  const byKey = new Map(defaults.map((d) => [d.key, d]));
  const nextMonths: Record<string, MonthlySalaryEvalState> = {};
  for (const [ym, ms] of Object.entries(raw.months || {})) {
    const seen = new Set<string>();
    const migrated: KpiTargetItem[] = [];
    for (const item of ms.kpis || []) {
      const nextKey = item.key === 'no_xau' ? 'chat_luong_td' : item.key;
      if (seen.has(nextKey)) continue;
      seen.add(nextKey);
      const def = byKey.get(nextKey);
      if (def) {
        const limitType = item.limitType || def.limitType;
        migrated.push({
          ...def,
          ...item,
          key: nextKey,
          label: item.key === 'no_xau' ? def.label : item.label || def.label,
          limitType,
          isLimit: limitType === 'RISK_LIMIT',
          components: item.components || def.components,
          guideNote: item.guideNote || def.guideNote,
        });
      } else {
        migrated.push({
          ...item,
          key: nextKey,
          limitType: item.limitType || (item.isLimit ? 'RISK_LIMIT' : 'NORMAL'),
        });
      }
    }
    for (const def of defaults) {
      if (!seen.has(def.key)) {
        migrated.push({ ...def });
      }
    }
    const orderMap = new Map(defaults.map((d, idx) => [d.key, idx]));
    const sorted = migrated
      .map((item, idx) => ({
        item,
        rank: orderMap.has(item.key) ? (orderMap.get(item.key) as number) : 1000 + idx,
      }))
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.item);
    nextMonths[ym] = { ...ms, kpis: sorted };
  }
  return { ...raw, months: nextMonths };
}

export function createDefaultSalaryKpiState(todayISO: string, officerName = ''): SalaryKpiState {
  const ym = (todayISO || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const profile: OfficerSalaryProfile = {
    officerName,
    officerCode: '',
    roleKey: 'CBTD',
    workGroup: 1,
    cmnvLevel: 2,
    mtn: 3700000,
    pc: 2000000,
    mvt: 10500000,
    kvt: 1.15,
    a1: 5700000,
    a2: Math.round(10500000 * 1.15),
    tKpi: 70,
    tCm: 30,
  };
  return {
    profile,
    months: {
      [ym]: createEmptyMonthState(ym),
    },
  };
}

export function createEmptyMonthState(month: string): MonthlySalaryEvalState {
  return {
    month,
    nTc: 22,
    nTt: 22,
    nLeaveFull: 0,
    nStudyFail: 0,
    dKl: 0,
    dCl: 0,
    dTd: 0,
    dTr: 0,
    kpis: createDefaultKpis(),
    tasks: [],
    note: '',
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface KpiScoreDetail extends KpiTargetItem {
  limitType: 'NORMAL' | 'CAP_GROWTH' | 'RISK_LIMIT';
  score: number;
  pct: number;
  excessPct: number;
  cappedOverLimit: boolean;
  breached: boolean;
}

export function calcKpiScore(kpi: KpiTargetItem): KpiScoreDetail {
  const plan = Number(kpi.plan || 0);
  const actual = Number(kpi.actual || 0);
  const limitType = kpi.limitType || (kpi.isLimit ? 'RISK_LIMIT' : 'NORMAL');
  if (limitType === 'RISK_LIMIT') {
    if (plan <= 0) {
      return {
        ...kpi,
        limitType,
        score: actual <= 0 ? 100 : 0,
        pct: actual <= 0 ? 100 : 0,
        excessPct: 0,
        cappedOverLimit: false,
        breached: actual > 0,
      };
    }
    if (actual <= plan) {
      return { ...kpi, limitType, score: 100, pct: 100, excessPct: 0, cappedOverLimit: false, breached: false };
    }
    const overRatio = (actual - plan) / plan;
    return {
      ...kpi,
      limitType,
      score: round2(clamp(100 - overRatio * 100, 0, 100)),
      pct: round2((actual / plan) * 100),
      excessPct: 0,
      cappedOverLimit: false,
      breached: true,
    };
  }
  if (plan <= 0) {
    return {
      ...kpi,
      limitType,
      score: actual > 0 ? 100 : 0,
      pct: actual > 0 ? 100 : 0,
      excessPct: 0,
      cappedOverLimit: false,
      breached: false,
    };
  }
  const rawPct = (actual / plan) * 100;
  if (limitType === 'CAP_GROWTH') {
    return {
      ...kpi,
      limitType,
      score: round2(clamp(rawPct, 0, 100)),
      pct: round2(rawPct),
      excessPct: 0,
      cappedOverLimit: rawPct > 100,
      breached: false,
    };
  }
  return {
    ...kpi,
    limitType,
    score: round2(clamp(rawPct, 0, 100)),
    pct: round2(rawPct),
    excessPct: rawPct > 100 ? round2(rawPct - 100) : 0,
    cappedOverLimit: false,
    breached: false,
  };
}

export interface MonthlyScoreSummary {
  dKpi: number;
  dCm: number;
  dCv: number;
  hCv: number;
  tKpi: number;
  tCm: number;
  kpiDetails: KpiScoreDetail[];
  estimatedA1: number;
  estimatedA2: number;
  estimatedKy1: number;
  estimatedKy2: number;
  estimatedTotal: number;
}

export function computeMonthlySalarySummary(
  profile: OfficerSalaryProfile,
  monthState: MonthlySalaryEvalState
): MonthlyScoreSummary {
  const kpiDetails = (monthState.kpis || []).map(calcKpiScore);
  let wSum = 0;
  let weightedSum = 0;
  for (const k of kpiDetails) {
    const w = Math.max(0, Number(k.weight || 0));
    wSum += w;
    weightedSum += k.score * w;
  }
  const dKpi = wSum > 0 ? round2(weightedSum / wSum) : 100;
  const dCm = Math.max(0, round2(100 - (monthState.dKl || 0) - (monthState.dCl || 0) - (monthState.dTd || 0)));

  let tKpi = Number(profile.tKpi ?? 70);
  let tCm = Number(profile.tCm ?? 30);
  if (Math.abs(tKpi + tCm - 100) > 0.01 && tKpi + tCm > 0) {
    const s = tKpi + tCm;
    tKpi = round2((tKpi / s) * 100);
    tCm = round2(100 - tKpi);
  }
  const dCv = Math.max(0, round2((dKpi * tKpi) / 100 + (dCm * tCm) / 100 - (monthState.dTr || 0)));
  const hCv = round3(clamp(dCv / 100, 0, 1.0));

  const nTc = Math.max(1, Number(monthState.nTc || 22));
  const nTt = Math.max(0, Number(monthState.nTt ?? nTc));
  const nLeave = Math.max(0, Number(monthState.nLeaveFull || 0));
  const nStudyFail = Math.max(0, Number(monthState.nStudyFail || 0));
  const nHl = nLeave + nStudyFail * 0.5;

  const estimatedA1 = Math.round((profile.a1 / nTc) * (nTt + nHl));
  const a2Tt = (profile.a2 / nTc) * nTt;
  const a2K = (profile.a2 / nTc) * nHl;
  const estimatedA2 = Math.round(a2Tt * hCv + a2K);
  const ky1A2 = Math.round(profile.a2 * 0.5);
  const estimatedKy1 = estimatedA1 + ky1A2;
  const estimatedKy2 = estimatedA2 - ky1A2;

  return {
    dKpi,
    dCm,
    dCv,
    hCv,
    tKpi,
    tCm,
    kpiDetails,
    estimatedA1,
    estimatedA2,
    estimatedKy1,
    estimatedKy2,
    estimatedTotal: estimatedA1 + estimatedA2,
  };
}

export interface IpcasKpiSnapshot {
  totalLoansCount: number;
  totalCustomersCount: number;
  duNoTy: number;
  noXauTy: number;
  tyLeNoXauPct: number;
  noNhom2Ty: number;
  tyLeNhom2Pct: number;
  noNhom5Ty: number;
  tyLeNhom5Pct: number;
}

export function computeIpcasKpiSnapshot(loans: LoanRecord[]): IpcasKpiSnapshot {
  let sumDuNo = 0;
  let sumBad = 0;
  let sumN2 = 0;
  let sumN5 = 0;
  const cifSet = new Set<string>();
  for (const ln of loans) {
    const bal = Number(ln.balance || 0);
    sumDuNo += bal;
    const grp = String(ln.debtGroup || '');
    if (grp.includes('3') || grp.includes('4') || grp.includes('5')) {
      sumBad += bal;
    }
    if (grp.includes('2')) sumN2 += bal;
    if (grp.includes('5')) sumN5 += bal;
    if (ln.cif) cifSet.add(ln.cif);
  }
  return {
    totalLoansCount: loans.length,
    totalCustomersCount: cifSet.size,
    duNoTy: round2(sumDuNo / 1e9),
    noXauTy: round2(sumBad / 1e9),
    tyLeNoXauPct: sumDuNo > 0 ? round2((sumBad / sumDuNo) * 100) : 0,
    noNhom2Ty: round2(sumN2 / 1e9),
    tyLeNhom2Pct: sumDuNo > 0 ? round2((sumN2 / sumDuNo) * 100) : 0,
    noNhom5Ty: round2(sumN5 / 1e9),
    tyLeNhom5Pct: sumDuNo > 0 ? round2((sumN5 / sumDuNo) * 100) : 0,
  };
}

export function buildAutoTasksFromWork(params: {
  month: string;
  check30List: Check30Item[];
  revalList: RevaluationItem[];
  loanCases: LoanCase[];
  existingTasks: MonthlyWorkTaskItem[];
}): MonthlyWorkTaskItem[] {
  const existingKeys = new Set(params.existingTasks.map((t) => t.sourceKey).filter(Boolean));
  const out: MonthlyWorkTaskItem[] = [];

  for (const c30 of params.check30List) {
    if (!c30.dueDate || c30.done) continue;
    if (c30.dueDate.slice(0, 7) <= params.month) {
      const sk = `c30_${c30.ldsNo}`;
      if (!existingKeys.has(sk)) {
        out.push({
          id: `auto_${sk}`,
          sourceKey: sk,
          title: `Kiểm tra sử dụng vốn 30 ngày — KH ${c30.customerName}`,
          docRef: c30.ldsNo,
          complexity: 2,
          dueDate: c30.dueDate,
          status: 'OPEN',
        });
      }
    }
  }

  for (const rv of params.revalList) {
    if (!rv.nextRevalDate || rv.status === 'DONE') continue;
    if (rv.nextRevalDate.slice(0, 7) <= params.month) {
      const sk = `rv_${rv.clno}`;
      if (!existingKeys.has(sk)) {
        out.push({
          id: `auto_${sk}`,
          sourceKey: sk,
          title: `Định giá lại TSBĐ 12 tháng — ${rv.ownerName || rv.borrowerName}`,
          docRef: rv.clno || '',
          complexity: 3,
          dueDate: rv.nextRevalDate,
          status: 'OPEN',
        });
      }
    }
  }

  for (const lc of params.loanCases) {
    if (lc.status === 'DISBURSED' || lc.status === 'CANCELLED') continue;
    const sk = `case_${lc.id}`;
    if (!existingKeys.has(sk)) {
      out.push({
        id: `auto_${sk}`,
        sourceKey: sk,
        title: `Hoàn thiện hồ sơ cho vay (9 bước) — ${lc.customerName}`,
        complexity: 4,
        dueDate: `${params.month}-25`,
        status: 'OPEN',
      });
    }
  }

  return out;
}

export interface SalaryCalendarAlert {
  level: 'INFO' | 'WARN' | 'URGENT';
  title: string;
  detail: string;
}

export function getSalaryCalendarAlert(todayISO: string): SalaryCalendarAlert {
  const day = Number((todayISO || '').slice(8, 10)) || new Date().getDate();
  if (day <= 3) {
    return {
      level: 'INFO',
      title: `Mốc đầu tháng (01–03): Lập kế hoạch công tác & nhận chỉ tiêu KPI`,
      detail: 'Nạp gói giao khoán từ GĐ PGD (Workbench) và chốt danh mục công việc tháng để làm căn cứ chấm D_CM.',
    };
  }
  if (day <= 5) {
    return {
      level: 'WARN',
      title: `Mốc trước ngày 05: Chốt số liệu KPI tháng trước`,
      detail: 'Bấm cập nhật số liệu tự động từ Nút 4 (SK DN) và rà soát chứng từ minh chứng trước khi tự chấm.',
    };
  }
  if (day <= 7) {
    return {
      level: 'URGENT',
      title: `Mốc trước ngày 07: Nộp phiếu Tự đánh giá cho GĐ PGD`,
      detail: 'Xuất gói JSON Tự đánh giá từ tab "Tự đánh giá & Nộp GĐ PGD" gửi vào Workbench để duyệt H_CV.',
    };
  }
  if (day <= 10) {
    return {
      level: 'INFO',
      title: `Mốc trước ngày 10: Theo dõi duyệt H_CV trình Hội đồng lương`,
      detail: 'Phản hồi giải trình (nếu có điểm trừ) trước khi GĐ PGD gửi tổng hợp H_CV về Chi nhánh.',
    };
  }
  return {
    level: 'INFO',
    title: 'Đang trong kỳ thực hiện khoán tháng',
    detail: 'Cập nhật minh chứng ngay khi xong việc và xử lý sớm các mốc đến hạn Nút 4/5 để bảo vệ 100 điểm D_CM.',
  };
}

export function applyWorkbenchAssignment(
  current: SalaryKpiState,
  rawJson: string | KhoanLuongAssignmentPayload
): { nextState: SalaryKpiState; month: string } {
  const obj = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  if (!obj || obj.schema !== EXCHANGE_SCHEMA || obj.kind !== 'PGD_ASSIGNMENT') {
    throw new Error('File JSON không đúng định dạng Giao khoán từ Workbench (PGD_ASSIGNMENT).');
  }
  const month = obj.month || new Date().toISOString().slice(0, 7);
  const sp = obj.salaryProfile;
  const nextProfile: OfficerSalaryProfile = {
    ...current.profile,
    officerName: obj.officerName || current.profile.officerName,
    officerCode: obj.officerCode || current.profile.officerCode,
    roleKey: obj.roleKey || current.profile.roleKey,
    workGroup: obj.workGroup || current.profile.workGroup,
    cmnvLevel: (obj.cmnvLevel === 2 || obj.cmnvLevel === 3 ? obj.cmnvLevel : 1),
    mtn: sp?.mtn ?? current.profile.mtn,
    pc: sp?.pc ?? current.profile.pc,
    mvt: sp?.mvt ?? current.profile.mvt,
    kvt: sp?.kvt ?? current.profile.kvt,
    a1: sp?.a1 ?? current.profile.a1,
    a2: sp?.a2 ?? current.profile.a2,
    tKpi: obj.weights?.tKpi ?? current.profile.tKpi,
    tCm: obj.weights?.tCm ?? current.profile.tCm,
  };
  const existingMonth = current.months[month] || createEmptyMonthState(month);
  const nextMonth: MonthlySalaryEvalState = {
    ...existingMonth,
    month,
    kpis: Array.isArray(obj.kpiTargets) && obj.kpiTargets.length > 0 ? obj.kpiTargets : existingMonth.kpis,
    tasks: Array.isArray(obj.assignedTasks) ? obj.assignedTasks : existingMonth.tasks,
    lastSyncedFromWorkbenchAt: obj.exportedAt || new Date().toISOString(),
  };
  return {
    month,
    nextState: {
      profile: nextProfile,
      months: {
        ...current.months,
        [month]: nextMonth,
      },
    },
  };
}

export function buildSelfEvalPayload(
  profile: OfficerSalaryProfile,
  monthState: MonthlySalaryEvalState
): KhoanLuongSelfEvalPayload {
  const summary = computeMonthlySalarySummary(profile, monthState);
  return {
    schema: EXCHANGE_SCHEMA,
    kind: 'OFFICER_SELF_EVAL',
    exportedAt: new Date().toISOString(),
    month: monthState.month,
    officerCode: profile.officerCode,
    officerName: profile.officerName,
    kpiSelfActuals: monthState.kpis.map((k) => ({ key: k.key, actual: Number(k.actual || 0) })),
    completedTasks: monthState.tasks,
    selfScores: {
      dKpi: summary.dKpi,
      dCm: summary.dCm,
      dKl: monthState.dKl,
      dCl: monthState.dCl,
      dTd: monthState.dTd,
      dTr: monthState.dTr,
      dCv: summary.dCv,
      hCv: summary.hCv,
    },
    note: monthState.note || '',
  };
}
