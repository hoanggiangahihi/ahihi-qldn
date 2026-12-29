import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Copy,
  Check,
  Download,
  Sparkles,
  Plus,
  Trash2,
  Save,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  BookOpen,
  Lock,
} from 'lucide-react';
import type { CollateralTypeKey, PolicyCategory, PolicyRuleItem } from '../types/policy';
import {
  COLLATERAL_TYPE_LABELS,
  createDefaultCollateralLtvRules,
  getContextualPlannerNotes,
  LOAN_CATEGORY_OPTIONS,
  POLICY_CATEGORY_LABELS,
} from '../utils/policyEngine';
import {
  createDefaultFinancialPlan,
  type FinancialPlanInput,
  type FinancialPlanResult,
  type IncomeCategory,
  type IncomeSource,
  type LoanPurpose,
  type RepaymentFrequency,
  type RepaymentMethod,
} from '../types/planner';
import {
  getPurposeLabel,
  isOverdraftPurpose,
  isShortTermLocked,
  normalizeLoanPurpose,
  PURPOSE_CONFIG,
  PURPOSE_ORDER,
} from '../utils/loanPurpose';
import {
  buildPlannerZaloText,
  buildRepaymentSchedule,
  calculateFinancialPlan,
} from '../utils/loanCalculator';
import { exportPlannerExcel } from '../utils/plannerExport';
import {
  formatMillionOrBillion,
  formatRateVi,
  formatThousandsDot,
  formatVND,
  parseRateVi,
} from '../utils/vn';

interface LoanPlannerViewProps {
  readOnly?: boolean;
  plan: FinancialPlanInput;
  onChangePlan: (next: FinancialPlanInput) => void;
  result: FinancialPlanResult;
  savedPlans: FinancialPlanInput[];
  onSaveCurrentPlan: () => Promise<void>;
  onLoadPlan: (p: FinancialPlanInput) => void;
  onDeletePlan: (id: string) => Promise<void>;
  onCreateCaseFromPlan: () => Promise<void>;
  onBack: () => void;
  onOpenAi: () => void;
  policyRules?: PolicyRuleItem[];
  loanCategory?: PolicyCategory;
  collateralType?: CollateralTypeKey;
  onChangeLoanCategory?: (cat: PolicyCategory) => void;
  onChangeCollateralType?: (col: CollateralTypeKey) => void;
  onOpenPolicyLibrary?: (cat?: PolicyCategory) => void;
}

type PlannerTab = 'PLAN' | 'INCOME' | 'DOCS';

function MoneyInput({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  hint?: string;
}) {
  const formatted = value ? formatThousandsDot(value) : '';
  return (
    <div>
      <label className="block text-xs font-bold text-slate-600 mb-1">{label}</label>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={formatted}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
          onChange(digits ? Number(digits) : 0);
        }}
        placeholder="0"
        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-900 tabular-nums focus:outline-none focus:border-[#8B1D3B]"
      />
      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 tabular-nums">
        <span>{value > 0 ? `= ${formatMillionOrBillion(value)}` : '0 đ'}</span>
        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}

const SLIDER_STEP = 10_000_000;

function MoneySlider({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="-mt-1">
      <input
        type="range"
        min={0}
        max={max}
        step={SLIDER_STEP}
        value={Math.min(Math.max(0, value || 0), max)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
        style={{ accentColor: '#8B1D3B' }}
        aria-label="Thanh trượt số tiền (mỗi nấc 10 triệu)"
      />
      <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
        <span>0</span>
        <span>Mỗi nấc 10.000.000</span>
        <span>{formatMillionOrBillion(max)}</span>
      </div>
    </div>
  );
}

function RateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div>
      <label className="block text-xs font-bold text-slate-600 mb-1">{label}</label>
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          value={draft ?? formatRateVi(value)}
          onFocus={() => setDraft(formatRateVi(value).replace(/,0$/, ''))}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9.,]/g, '');
            setDraft(raw);
            const n = parseRateVi(raw);
            if (n !== null) onChange(Math.min(50, Math.max(0, n)));
          }}
          onBlur={() => setDraft(null)}
          className="w-full pl-3 pr-16 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-900 tabular-nums focus:outline-none focus:border-[#8B1D3B]"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
          %/năm
        </span>
      </div>
    </div>
  );
}

const DOC_PRESETS: Record<IncomeCategory, string[]> = {
  LUONG: ['Hợp đồng lao động', 'Xác nhận lương', 'Sổ phụ TK thanh toán'],
  KINH_DOANH: ['Giấy phép kinh doanh', 'Hóa đơn, hợp đồng …'],
  KHAC: ['Hợp đồng cho thuê / Chứng từ thu nhập khác'],
};

export function LoanPlannerView({
  readOnly = false,
  plan,
  onChangePlan,
  result,
  savedPlans,
  onSaveCurrentPlan,
  onLoadPlan,
  onDeletePlan,
  onCreateCaseFromPlan,
  onBack,
  onOpenAi,
  policyRules = [],
  loanCategory = 'CHO_VAY_THONG_THUONG',
  collateralType = 'BDS',
  onChangeLoanCategory,
  onChangeCollateralType,
  onOpenPolicyLibrary,
}: LoanPlannerViewProps) {
  const [subTab, setSubTab] = useState<PlannerTab>('PLAN');
  const [calcMode, setCalcMode] = useState<'FORWARD' | 'REVERSE'>('FORWARD');
  const [showSchedule, setShowSchedule] = useState(false);
  const [showAdvancedRepayment, setShowAdvancedRepayment] = useState(false);
  const [overdueDraft, setOverdueDraft] = useState<string | null>(null);
  const [lateRateDraft, setLateRateDraft] = useState<string | null>(null);
  const [policyBoxOpen, setPolicyBoxOpen] = useState(true);
  const [localLoanCategory, setLocalLoanCategory] = useState<PolicyCategory>(loanCategory);
  const [localCollateralType, setLocalCollateralType] = useState<CollateralTypeKey>(collateralType);
  const [scheduleLimit, setScheduleLimit] = useState<number>(24);

  const activeLoanCategory = onChangeLoanCategory ? loanCategory : localLoanCategory;
  const activeCollateralType = onChangeCollateralType ? collateralType : localCollateralType;

  const ltvRules = useMemo(() => createDefaultCollateralLtvRules(), []);
  const contextualNotes = useMemo(
    () =>
      getContextualPlannerNotes(
        policyRules,
        ltvRules,
        activeLoanCategory,
        activeCollateralType,
        plan.loanAmount,
        plan.collateralValue
      ),
    [
      policyRules,
      ltvRules,
      activeLoanCategory,
      activeCollateralType,
      plan.loanAmount,
      plan.collateralValue,
    ]
  );
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const scheduleRows = useMemo(
    () => (showSchedule ? buildRepaymentSchedule(plan) : []),
    [plan, showSchedule]
  );

  const purposeKey = normalizeLoanPurpose(plan.purpose, plan.termMonths);
  const purposeCfg = PURPOSE_CONFIG[purposeKey];
  const lockedShort = purposeCfg.shortTermLocked;
  const overdraft = isOverdraftPurpose(plan.purpose);
  const hasPromo = plan.hasPromo ?? (plan.promoMonths || 0) > 0;

  const updateField = <K extends keyof FinancialPlanInput>(key: K, val: FinancialPlanInput[K]) => {
    onChangePlan({
      ...plan,
      [key]: val,
      updatedAt: new Date().toISOString(),
    });
  };

  const applyPreset = (patch: Partial<FinancialPlanInput>, msg?: string) => {
    onChangePlan({
      ...plan,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    if (msg) showToast(msg);
  };

  const handleSelectPurpose = (val: LoanPurpose) => {
    const cfg = PURPOSE_CONFIG[val];
    const wasLocked = isShortTermLocked(plan.purpose);
    if (cfg.shortTermLocked) {
      applyPreset(
        {
          purpose: val,
          repaymentMethod: 'INTEREST_ONLY',
          principalFrequency: 0,
          interestFrequency: 1,
          graceMonths: 0,
          customPeriodicPrincipal: 0,
          termMonths: 12,
          ...(cfg.isOverdraft ? { totalCapitalNeed: plan.loanAmount } : {}),
        },
        `Đã chọn: ${cfg.label} — lãi hàng tháng, gốc cuối kỳ, tối đa 12 tháng.`
      );
      setShowAdvancedRepayment(false);
    } else {
      applyPreset(
        {
          purpose: val,
          termMonths: cfg.defaultTerm,
          ...(wasLocked || plan.repaymentMethod === 'INTEREST_ONLY'
            ? {
                repaymentMethod: 'REDUCING_AGRI' as RepaymentMethod,
                principalFrequency: 1 as RepaymentFrequency,
                interestFrequency: 1 as RepaymentFrequency,
                graceMonths: 0,
                customPeriodicPrincipal: 0,
              }
            : {}),
        },
        `Đã chọn: ${cfg.label} (mặc định ${cfg.defaultTerm} tháng).`
      );
    }
    if (onChangeLoanCategory) onChangeLoanCategory(cfg.policyCategory);
    else setLocalLoanCategory(cfg.policyCategory);
    const nextCollateral: CollateralTypeKey | null = cfg.unsecured
      ? 'KHONG_TSBD'
      : val === 'THAU_CHI_TSBD'
        ? 'BDS'
        : null;
    if (nextCollateral) {
      if (onChangeCollateralType) onChangeCollateralType(nextCollateral);
      else setLocalCollateralType(nextCollateral);
    }
  };

  const handleCopyZalo = async () => {
    const text = buildPlannerZaloText(plan, result);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedZalo(true);
      setTimeout(() => setCopiedZalo(false), 1800);
      showToast('Đã copy bảng tư vấn gửi Zalo.');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const fn = await exportPlannerExcel(plan, result);
      showToast(`Đã xuất file: ${fn}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xuất Excel.');
    } finally {
      setExporting(false);
    }
  };

  const updateIncome = (id: string, patch: Partial<IncomeSource>) => {
    updateField(
      'incomeSources',
      plan.incomeSources.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const toggleIncomeDoc = (id: string, doc: string) => {
    const target = plan.incomeSources.find((s) => s.id === id);
    if (!target) return;
    const exists = target.docs.includes(doc);
    updateIncome(id, {
      docs: exists ? target.docs.filter((d) => d !== doc) : [...target.docs, doc],
    });
  };

  const addIncomeSource = () => {
    const newItem: IncomeSource = {
      id: `inc_${Date.now()}`,
      label: 'Nguồn thu nhập khác',
      category: 'KHAC',
      monthlyAmount: 0,
      docs: [...DOC_PRESETS.KHAC],
    };
    updateField('incomeSources', [...plan.incomeSources, newItem]);
  };

  const removeIncomeSource = (id: string) => {
    updateField(
      'incomeSources',
      plan.incomeSources.filter((s) => s.id !== id)
    );
  };

  const handleSave = async () => {
    await onSaveCurrentPlan();
    showToast('Đã lưu phương án vào danh sách.');
  };

  const handleResetSample = () => {
    onChangePlan(createDefaultFinancialPlan());
    showToast('Đã nạp lại số liệu mẫu.');
  };

  const assessmentUI = {
    GOOD: {
      box: 'bg-emerald-50 border-emerald-300 text-emerald-950',
      badge: 'bg-emerald-600 text-white',
      label: 'ĐẢM BẢO TRẢ NỢ TỐT',
    },
    WARNING: {
      box: 'bg-amber-50 border-amber-300 text-amber-950',
      badge: 'bg-amber-500 text-white',
      label: 'CẦN LƯU Ý / CÂN ĐỐI THÊM',
    },
    RISK: {
      box: 'bg-red-50 border-red-300 text-red-950',
      badge: 'bg-red-600 text-white',
      label: 'KHÔNG ĐỦ NGUỒN / RỦI RO CAO',
    },
  }[result.assessment];

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-header-3d text-white px-3 md:px-5 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-2 glass-header-btn text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-amber-300 hidden sm:inline" />
              1. Dự kiến khoản vay
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyZalo}
              className="px-2.5 py-2 glass-header-btn text-xs font-bold flex items-center gap-1"
            >
              {copiedZalo ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>Zalo</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="px-2.5 py-2 rounded-2xl bg-emerald-500/95 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1 border border-white/40 shadow-md transition-transform active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">{exporting ? 'Đang xuất...' : 'Xuất Excel'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAi}
              className="px-2.5 py-2 glass-header-btn-gold text-xs font-extrabold flex items-center gap-1"
            >
              <Sparkles className="w-4 h-4" />
              <span>Hỏi AI</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      {/* Sub-tabs (3 Trang) */}
      <div className="glass-bar-sticky px-3 md:px-5 py-2.5 sticky top-[56px] z-20">
        <div className="max-w-5xl mx-auto grid grid-cols-3 gap-2.5">
          {(
            [
              ['PLAN', '1. Phương án vay'],
              ['INCOME', '2. Nguồn trả nợ'],
              ['DOCS', `3. Hồ sơ & Lưu (${savedPlans.length})`],
            ] as Array<[PlannerTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`py-2 px-2 text-xs md:text-sm font-bold ${
                subTab === key ? 'glass-tab-active' : 'glass-tab'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-5 py-4 pb-28 space-y-4">
        {/* TAB 1: PHƯƠNG ÁN VAY */}
        {subTab === 'PLAN' && (
          <>
            {/* 1. Thông tin phương án & Mục đích sử dụng vốn */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase text-slate-500">
                  Thông tin phương án
                </span>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="text-xs font-semibold text-slate-500 hover:text-[#8B1D3B] flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Mẫu chuẩn
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Tên khách hàng dự kiến
                </label>
                <input
                  type="text"
                  value={plan.customerName}
                  onChange={(e) => updateField('customerName', e.target.value)}
                  placeholder="Ví dụ: Anh Nguyễn Văn A..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Mục đích sử dụng vốn
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {PURPOSE_ORDER.map((val) => {
                    const c = PURPOSE_CONFIG[val];
                    const active = purposeKey === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleSelectPurpose(val)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold border text-left leading-snug ${
                          active
                            ? 'bg-[#8B1D3B] border-[#8B1D3B] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="block">{c.label}</span>
                        {c.shortTermLocked && (
                          <span
                            className={`block text-[10px] font-semibold mt-0.5 ${
                              active ? 'text-amber-200' : 'text-amber-700'
                            }`}
                          >
                            Tối đa 12 tháng • lãi tháng, gốc cuối kỳ
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2. Nhu cầu vốn */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              {!overdraft && (
                <>
                  <MoneyInput
                    label="Tổng nhu cầu vốn"
                    value={plan.totalCapitalNeed}
                    onChange={(n) => updateField('totalCapitalNeed', n)}
                  />
                  <MoneySlider
                    value={plan.totalCapitalNeed}
                    max={30_000_000_000}
                    onChange={(n) => updateField('totalCapitalNeed', n)}
                  />
                </>
              )}

              <MoneyInput
                label={overdraft ? 'Hạn mức thấu chi đề nghị' : 'Vốn đề nghị vay'}
                value={plan.loanAmount}
                onChange={(n) =>
                  overdraft
                    ? applyPreset({ loanAmount: n, totalCapitalNeed: n })
                    : updateField('loanAmount', n)
                }
                hint={overdraft ? undefined : `Tỷ lệ vay: ${(result.loanRatio * 100).toFixed(1)}%`}
              />
              <MoneySlider
                value={plan.loanAmount}
                max={20_000_000_000}
                onChange={(n) =>
                  overdraft
                    ? applyPreset({ loanAmount: n, totalCapitalNeed: n })
                    : updateField('loanAmount', n)
                }
              />

              {!overdraft && plan.loanAmount > plan.totalCapitalNeed && (
                <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Vốn đề nghị vay đang lớn hơn Tổng nhu cầu vốn — cần kiểm tra lại số liệu.
                </div>
              )}

              {!overdraft && (
                <div
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                    result.equityWarning
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">
                      Vốn đối ứng: {formatVND(result.equityAmount)} (
                      {(result.equityRatio * 100).toFixed(1)}%)
                    </div>
                    {result.equityWarning && (
                      <div className="text-xs font-semibold text-red-700 flex items-center gap-1 mt-0.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Cảnh báo: Tỷ lệ vốn đối ứng đang dưới 25% nhu cầu vốn!
                      </div>
                    )}
                  </div>
                  {result.ltvRatio !== null && (
                    <span className="px-2.5 py-1 rounded-lg bg-white text-xs font-extrabold border border-slate-200 tabular-nums">
                      LTV: {(result.ltvRatio * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
              )}

              {!purposeCfg.unsecured && (
                <MoneyInput
                  label="Giá trị TSBĐ dự kiến (tùy chọn để tính LTV)"
                  value={plan.collateralValue}
                  onChange={(n) => updateField('collateralValue', n)}
                  hint={
                    result.ltvRatio !== null
                      ? `Tỷ lệ vay / TSBĐ = ${(result.ltvRatio * 100).toFixed(1)}%`
                      : undefined
                  }
                />
              )}

              {purposeKey === 'THAU_CHI_TSBD' && (
                <>
                  {plan.loanAmount > 5_000_000_000 && (
                    <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-800">
                      Vượt trần PL05/TC: hạn mức thấu chi cá nhân tối đa 5 tỷ đồng.
                    </div>
                  )}
                  {plan.collateralValue > 0 && plan.loanAmount > plan.collateralValue * 0.5 && (
                    <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-800">
                      Vượt 50% giá trị TSBĐ (PL05/TC): hạn mức tối đa{' '}
                      {formatVND(plan.collateralValue * 0.5)}.
                    </div>
                  )}
                </>
              )}
              {purposeKey === 'THAU_CHI_TIN_CHAP' && (
                <>
                  {plan.loanAmount > 1_000_000_000 && (
                    <div className="p-2.5 rounded-xl border border-red-300 bg-red-50 text-xs font-semibold text-red-800">
                      Vượt trần PL01/TC: hạn mức thấu chi tín chấp tối đa 1 tỷ đồng.
                    </div>
                  )}
                  {plan.loanAmount > 200_000_000 && plan.loanAmount <= 1_000_000_000 && (
                    <div className="p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-[11px] font-semibold text-amber-900">
                      Trần PL01 tùy đối tượng: NLĐ Agribank ≤ 1 tỷ; CBCCVC ĐV hợp tác ≤ 500 tr; trả
                      lương qua Agribank ≤ 200 tr; hưu trí ≤ 30 tr; công nhân KCN/KCX ≤ 20 tr.
                    </div>
                  )}
                </>
              )}
            </section>

            {/* 3. Lãi suất */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <RateInput
                label={
                  hasPromo
                    ? 'Lãi suất ưu đãi (%/năm)'
                    : 'Lãi suất tại thời điểm vay vốn (đề xuất 8,8 %/năm)'
                }
                value={hasPromo ? plan.promoRate : plan.regularRate}
                onChange={(n) =>
                  hasPromo
                    ? updateField('promoRate', n)
                    : applyPreset({ regularRate: n, promoRate: n, promoMonths: 0 })
                }
              />
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={hasPromo}
                  onChange={(e) =>
                    e.target.checked
                      ? applyPreset({
                          hasPromo: true,
                          promoRate: plan.regularRate,
                          promoMonths: 12,
                          regularRate: 9.5,
                        })
                      : applyPreset({
                          hasPromo: false,
                          regularRate: plan.promoRate,
                          promoMonths: 0,
                        })
                  }
                  className="w-4 h-4"
                  style={{ accentColor: '#8B1D3B' }}
                />
                Đây là lãi suất ưu đãi
              </label>

              {hasPromo && (
                <div className="space-y-2.5 p-3 rounded-2xl bg-rose-50/60 border border-rose-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Số tháng ƯĐ
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={plan.promoMonths ? String(plan.promoMonths) : ''}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '').slice(0, 3);
                          updateField('promoMonths', d ? Number(d) : 0);
                        }}
                        placeholder="0"
                        className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-base font-bold tabular-nums"
                      />
                      {[3, 6, 12, 18, 24].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateField('promoMonths', m)}
                          className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                            plan.promoMonths === m
                              ? 'bg-[#8B1D3B] text-white'
                              : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {m} tháng
                        </button>
                      ))}
                    </div>
                  </div>
                  <RateInput
                    label="Lãi suất dự kiến sau ƯĐ"
                    value={plan.regularRate}
                    onChange={(n) => updateField('regularRate', n)}
                  />
                </div>
              )}
            </section>

            {/* 4. Hình thức trả nợ */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2">
              {lockedShort ? (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950 flex items-start gap-1.5">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Lãi hàng tháng, gốc cuối kỳ — cố định cho mục đích “{purposeCfg.label}” (thời
                    gian vay tối đa 12 tháng).
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-600">
                      Kịch bản trả nợ nhanh ({result.forward.scheduleSummaryLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedRepayment((v) => !v)}
                      className="text-[11px] font-bold text-[#8B1D3B] underline shrink-0"
                    >
                      {showAdvancedRepayment ? 'Thu gọn tùy chỉnh' : 'Tùy chỉnh kỳ & ân hạn'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() =>
                        applyPreset(
                          {
                            repaymentMethod: 'REDUCING_AGRI',
                            principalFrequency: 1,
                            interestFrequency: 1,
                            graceMonths: 0,
                            customPeriodicPrincipal: 0,
                          },
                          'Đã chọn: Gốc chia đều hàng tháng, lãi hàng tháng.'
                        )
                      }
                      className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                        plan.repaymentMethod === 'REDUCING_AGRI' &&
                        result.forward.principalFrequency === 1 &&
                        result.forward.interestFrequency === 1 &&
                        result.forward.graceMonths === 0 &&
                        !(plan.customPeriodicPrincipal && plan.customPeriodicPrincipal > 0)
                          ? 'bg-[#8B1D3B] border-[#8B1D3B] text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Gốc đều tháng
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyPreset(
                          {
                            repaymentMethod: 'REDUCING_AGRI',
                            principalFrequency: 3,
                            interestFrequency: 1,
                            graceMonths: 0,
                            customPeriodicPrincipal: 0,
                          },
                          'Đã chọn: Gốc trả Quý (3T), lãi hàng tháng.'
                        )
                      }
                      className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                        result.forward.principalFrequency === 3 &&
                        result.forward.interestFrequency === 1
                          ? 'bg-[#8B1D3B] border-[#8B1D3B] text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Gốc Quý (3T), lãi tháng
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyPreset(
                          {
                            repaymentMethod: 'REDUCING_AGRI',
                            principalFrequency: 3,
                            interestFrequency: 3,
                            graceMonths: 0,
                            customPeriodicPrincipal: 0,
                          },
                          'Đã chọn: Gốc & Lãi cùng trả theo Quý (3T).'
                        )
                      }
                      className={`shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                        result.forward.principalFrequency === 3 &&
                        result.forward.interestFrequency === 3
                          ? 'bg-[#8B1D3B] border-[#8B1D3B] text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      Gốc & Lãi Quý (3T)
                    </button>
                  </div>

                  {plan.repaymentMethod === 'ANNUITY' && (
                    <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                      Phương án cũ đang dùng Niên kim — chọn 1 kịch bản ở trên để chuyển sang gốc chia
                      đều.
                    </div>
                  )}

                  {showAdvancedRepayment && plan.repaymentMethod !== 'ANNUITY' && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Kỳ trả gốc
                          </label>
                          <select
                            value={result.forward.principalFrequency}
                            onChange={(e) => {
                              const freq = Number(e.target.value) as RepaymentFrequency;
                              applyPreset({
                                repaymentMethod: freq === 0 ? 'INTEREST_ONLY' : 'REDUCING_AGRI',
                                principalFrequency: freq,
                                graceMonths: freq === 0 ? 0 : plan.graceMonths || 0,
                              });
                            }}
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                          >
                            <option value={1}>Hàng tháng (1T)</option>
                            <option value={3}>Hàng quý (3T)</option>
                            <option value={6}>6 tháng / lần</option>
                            <option value={0}>Cuối kỳ (đáo hạn)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Kỳ trả lãi
                          </label>
                          <select
                            value={result.forward.interestFrequency}
                            onChange={(e) =>
                              updateField(
                                'interestFrequency',
                                Number(e.target.value) as RepaymentFrequency
                              )
                            }
                            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                          >
                            <option value={1}>Hàng tháng (1T)</option>
                            <option value={3}>Hàng quý (3T)</option>
                            <option value={6}>6 tháng / lần</option>
                            <option value={0}>Cuối kỳ (đáo hạn)</option>
                          </select>
                        </div>
                      </div>

                      {result.forward.principalFrequency > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Ân hạn gốc đầu kỳ (tháng)
                            </label>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={plan.graceMonths ? String(plan.graceMonths) : ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '').slice(0, 3);
                                  updateField(
                                    'graceMonths',
                                    Math.min(Math.max(0, plan.termMonths - 1), d ? Number(d) : 0)
                                  );
                                }}
                                className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-sm font-bold tabular-nums"
                              />
                              {[0, 3, 6, 12]
                                .filter((g) => g < plan.termMonths)
                                .map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() => updateField('graceMonths', g)}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-bold ${
                                      (plan.graceMonths || 0) === g
                                        ? 'bg-[#8B1D3B] text-white'
                                        : 'bg-white border border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {g === 0 ? 'Không' : `${g}T`}
                                  </button>
                                ))}
                            </div>
                          </div>
                          <MoneyInput
                            label="Gốc cố định mỗi kỳ (để trống = chia đều)"
                            value={plan.customPeriodicPrincipal || 0}
                            onChange={(n) => updateField('customPeriodicPrincipal', n)}
                            hint="Nhỏ hơn mức chia đều sẽ dồn phần dư về cuối kỳ"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>

            {/* 2 chế độ tính: Xuôi vs Ngược */}
            <section className="glass-surface-card rounded-3xl p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5 py-1">
                <button
                  type="button"
                  onClick={() => setCalcMode('FORWARD')}
                  className={`py-2 px-3 text-xs font-bold ${
                    calcMode === 'FORWARD' ? 'glass-tab-active' : 'glass-tab'
                  }`}
                >
                  Tính theo Thời gian vay
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('REVERSE')}
                  className={`py-2 px-3 text-xs font-bold ${
                    calcMode === 'REVERSE' ? 'glass-tab-active' : 'glass-tab'
                  }`}
                >
                  Tính theo Khả năng trả/tháng
                </button>
              </div>

              {calcMode === 'FORWARD' ? (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-600">
                        Thời gian vay (tháng)
                      </label>
                      <span className="text-xs font-bold text-[#8B1D3B] tabular-nums">
                        {(plan.termMonths / 12).toFixed(1)} năm
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={plan.termMonths ? String(plan.termMonths) : ''}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '').slice(0, 3);
                        const raw = d ? Number(d) : 1;
                        const clamped = lockedShort ? Math.min(12, Math.max(1, raw)) : Math.max(1, raw);
                        updateField('termMonths', clamped);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base font-bold tabular-nums"
                    />
                    <div className="flex items-center gap-1.5 mt-2 overflow-x-auto">
                      {(lockedShort ? [3, 6, 9, 12] : [12, 60, 120, 180, 240, 300]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => updateField('termMonths', m)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            plan.termMonths === m
                              ? 'bg-[#8B1D3B] text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {m < 24 ? `${m}T` : `${m / 12} năm`}
                        </button>
                      ))}
                    </div>
                    {!lockedShort && plan.termMonths > purposeCfg.maxTerm && (
                      <div className="mt-2 p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        Vượt thời hạn tối đa khuyến nghị cho mục đích này ({purposeCfg.maxTerm} tháng).
                      </div>
                    )}
                  </div>

                  {/* Banner gợi ý thông minh cho vay ngắn hạn <= 12T đang để gốc chia đều hàng tháng */}
                  {!lockedShort &&
                    plan.termMonths <= 12 &&
                    result.forward.principalFrequency === 1 &&
                    plan.repaymentMethod === 'REDUCING_AGRI' &&
                    !(plan.customPeriodicPrincipal && plan.customPeriodicPrincipal > 0) && (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                        <div className="text-xs font-bold flex items-start gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>
                            Khoản vay ngắn hạn ({plan.termMonths} tháng) đang tính gốc chia đều{' '}
                            {plan.termMonths} tháng. Nếu khách vay đời sống / SXKD trả gốc cuối kỳ
                            hoặc theo quý, chọn nhanh:
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              applyPreset(
                                {
                                  repaymentMethod: 'INTEREST_ONLY',
                                  principalFrequency: 0,
                                  interestFrequency: 1,
                                  graceMonths: 0,
                                  customPeriodicPrincipal: 0,
                                },
                                'Đã chuyển sang: Lãi hàng tháng, gốc cuối kỳ.'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-[#8B1D3B] text-white text-[11px] font-bold"
                          >
                            Lãi tháng, gốc cuối kỳ
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              applyPreset(
                                {
                                  repaymentMethod: 'REDUCING_AGRI',
                                  principalFrequency: 3,
                                  interestFrequency: 1,
                                  graceMonths: 0,
                                  customPeriodicPrincipal: 0,
                                },
                                'Đã chuyển sang: Gốc theo Quý (3T), lãi tháng.'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-[11px] font-bold"
                          >
                            Gốc theo Quý (3T)
                          </button>
                        </div>
                      </div>
                    )}

                  {/* Kết quả trong & sau ưu đãi */}
                  <div
                    className={`grid grid-cols-1 ${
                      result.forward.hasAfterPromo ? 'md:grid-cols-2' : ''
                    } gap-3 pt-1`}
                  >
                    <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-1.5 tabular-nums">
                      <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                        {result.forward.hasAfterPromo
                          ? `Trong thời gian ưu đãi (${result.forward.effectivePromoMonths}T đầu — ${formatRateVi(plan.promoRate)} %/năm)`
                          : result.forward.effectivePromoMonths > 0
                            ? `Trong suốt kỳ hạn vay (${plan.termMonths}T — LS ƯĐ ${formatRateVi(plan.promoRate)} %/năm)`
                            : `Trong suốt kỳ hạn vay (${plan.termMonths}T — LS ${formatRateVi(plan.regularRate)} %/năm)`}
                      </div>

                      {overdraft && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                          Lãi thấu chi thu theo dư nợ sử dụng thực tế từng ngày; bảng đang tính ở
                          mức tối đa 100% hạn mức.
                        </div>
                      )}

                      {result.forward.principalFrequency === 0 ? (
                        <>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600">Gốc trả hàng tháng:</span>
                            <span className="font-bold">0 đ (Trả cuối kỳ)</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600">Lãi dự kiến / tháng:</span>
                            <span className="font-bold">
                              {formatVND(result.forward.monthlyInterestPromo)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm font-extrabold text-[#8B1D3B] pt-1 border-t border-rose-200">
                            <span>Gốc tất toán kỳ cuối (T{plan.termMonths}):</span>
                            <span>{formatVND(result.forward.balloonPrincipal)}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          {result.forward.principalFrequency > 1 && (
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-600">
                                Gốc trả mỗi kỳ ({result.forward.principalFrequency}T/lần):
                              </span>
                              <span className="font-bold">
                                {formatVND(result.forward.periodicPrincipalPromo)}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600">
                              {result.forward.principalFrequency > 1
                                ? 'Gốc quy đổi / tháng:'
                                : 'Gốc trả / tháng:'}
                            </span>
                            <span className="font-bold">
                              {result.forward.graceMonths > 0
                                ? `0 đ (Ân hạn ${result.forward.graceMonths}T đầu)`
                                : formatVND(result.forward.monthlyPrincipalPromo)}
                            </span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-600">Lãi tháng đầu:</span>
                            <span className="font-bold">
                              {formatVND(result.forward.monthlyInterestPromo)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm font-extrabold text-[#8B1D3B] pt-1 border-t border-rose-200">
                            <span>
                              {result.forward.principalFrequency === 1 &&
                              result.forward.interestFrequency === 1
                                ? 'Tổng gốc + lãi:'
                                : 'Quy đổi bình quân / tháng:'}
                            </span>
                            <span>
                              {formatVND(
                                result.forward.principalFrequency === 1 &&
                                  result.forward.interestFrequency === 1
                                  ? result.forward.totalPaymentPromo
                                  : result.forward.averageMonthlyPaymentPromo
                              )}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {result.forward.hasBalloonPrincipal ? (
                              <span className="font-bold text-[#8B1D3B]">
                                Gốc tất toán kỳ cuối (T{plan.termMonths}):{' '}
                                {formatVND(result.forward.balloonPrincipal)}
                              </span>
                            ) : (
                              <>Gốc kỳ cuối: {formatVND(result.forward.lastMonthPrincipal)}</>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {result.forward.hasAfterPromo && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 tabular-nums">
                        <div className="text-xs font-extrabold uppercase text-slate-700">
                          Sau thời gian ưu đãi ({formatRateVi(plan.regularRate)} %/năm)
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">Gốc còn lại sau ƯĐ:</span>
                          <span className="font-bold">
                            {formatVND(result.forward.remainingAfterPromo)}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">
                            {result.forward.principalFrequency > 1
                              ? `Gốc mỗi kỳ (${result.forward.principalFrequency}T):`
                              : 'Gốc / tháng:'}
                          </span>
                          <span className="font-bold">
                            {result.forward.principalFrequency === 0
                              ? '0 đ (Trả cuối kỳ)'
                              : formatVND(
                                  result.forward.principalFrequency > 1
                                    ? result.forward.periodicPrincipalAfter
                                    : result.forward.monthlyPrincipalAfter
                                )}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600">Lãi tháng đầu sau ƯĐ:</span>
                          <span className="font-bold">
                            {formatVND(result.forward.monthlyInterestAfter)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                          <span>
                            {result.forward.principalFrequency === 1 &&
                            result.forward.interestFrequency === 1
                              ? 'Tổng gốc + lãi:'
                              : 'Quy đổi bình quân / tháng:'}
                          </span>
                          <span>
                            {formatVND(
                              result.forward.principalFrequency === 1 &&
                                result.forward.interestFrequency === 1
                                ? result.forward.totalPaymentAfter
                                : result.forward.averageMonthlyPaymentAfter
                            )}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Hộp Lưu ý đưa vào HĐTD — LS thông thường, Quá hạn & Chậm trả */}
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        Lưu ý đưa vào HĐTD (Điều chỉnh LS, Quá hạn &amp; Chậm trả)
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <label className="flex items-center gap-1 font-bold text-amber-900">
                          <span>Quá hạn gốc:</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={overdueDraft ?? String(plan.overduePrincipalMultiplier ?? 120)}
                            onFocus={() =>
                              setOverdueDraft(String(plan.overduePrincipalMultiplier ?? 120))
                            }
                            onChange={(e) => {
                              const raw = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                              const parts = raw.split('.');
                              const cleaned =
                                parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                              setOverdueDraft(cleaned);
                              if (cleaned !== '' && cleaned !== '.') {
                                const num = Number(cleaned);
                                if (Number.isFinite(num) && num >= 0) {
                                  updateField('overduePrincipalMultiplier', num);
                                }
                              }
                            }}
                            onBlur={() => {
                              const num = overdueDraft ? Number(overdueDraft) : NaN;
                              if (overdueDraft === '' || !Number.isFinite(num) || num < 0) {
                                updateField('overduePrincipalMultiplier', 120);
                              } else {
                                updateField(
                                  'overduePrincipalMultiplier',
                                  Math.min(300, Math.max(0, num))
                                );
                              }
                              setOverdueDraft(null);
                            }}
                            className="w-16 px-2 py-1 rounded-lg border border-amber-300 bg-white text-center text-xs font-bold tabular-nums"
                          />
                          <span>%</span>
                        </label>
                        <label className="flex items-center gap-1 font-bold text-amber-900">
                          <span>Chậm trả lãi:</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={lateRateDraft ?? String(plan.lateInterestRate ?? 5)}
                            onFocus={() =>
                              setLateRateDraft(String(plan.lateInterestRate ?? 5))
                            }
                            onChange={(e) => {
                              const raw = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                              const parts = raw.split('.');
                              const cleaned =
                                parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                              setLateRateDraft(cleaned);
                              if (cleaned !== '' && cleaned !== '.') {
                                const num = Number(cleaned);
                                if (Number.isFinite(num) && num >= 0) {
                                  updateField('lateInterestRate', num);
                                }
                              }
                            }}
                            onBlur={() => {
                              const num = lateRateDraft ? Number(lateRateDraft) : NaN;
                              if (lateRateDraft === '' || !Number.isFinite(num) || num < 0) {
                                updateField('lateInterestRate', 5);
                              } else {
                                updateField('lateInterestRate', Math.min(50, Math.max(0, num)));
                              }
                              setLateRateDraft(null);
                            }}
                            className="w-16 px-2 py-1 rounded-lg border border-amber-300 bg-white text-center text-xs font-bold tabular-nums"
                          />
                          <span>%/năm</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
                      <div className="bg-white/90 rounded-xl px-2.5 py-1.5 border border-amber-200">
                        <div className="text-[10px] text-slate-500">LS thông thường</div>
                        <div className="font-extrabold text-slate-900">
                          {formatRateVi(result.contractClauses.regularRate)} %/năm
                        </div>
                      </div>
                      <div className="bg-white/90 rounded-xl px-2.5 py-1.5 border border-amber-200">
                        <div className="text-[10px] text-slate-500">
                          LS nợ gốc quá hạn ({result.contractClauses.overduePrincipalMultiplier}%)
                        </div>
                        <div className="font-extrabold text-red-700">
                          {formatRateVi(result.contractClauses.overduePrincipalRate)} %/năm
                        </div>
                      </div>
                      <div className="bg-white/90 rounded-xl px-2.5 py-1.5 border border-amber-200">
                        <div className="text-[10px] text-slate-500">
                          Lãi quá hạn dự kiến/tháng
                        </div>
                        <div className="font-extrabold text-red-700">
                          {formatVND(result.contractClauses.estimatedMonthlyOverdueInterest)}
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-1 text-[11px] text-amber-950 list-disc pl-4">
                      {result.contractClauses.mustStateInContract.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <MoneyInput
                    label="Số tiền tối đa khách trả được / tháng"
                    value={plan.targetMonthlyPayment}
                    onChange={(n) => updateField('targetMonthlyPayment', n)}
                    hint={`Lãi tháng đầu ƯĐ: ${formatVND(result.reverse.monthlyInterestPromo)}`}
                  />

                  {!result.reverse.feasible ? (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-300 text-red-900 space-y-1.5 text-xs">
                      <div className="font-extrabold flex items-center gap-1.5 text-red-700">
                        <AlertTriangle className="w-4 h-4" />
                        Chưa đủ trả tiền lãi tháng đầu ({formatVND(result.reverse.monthlyInterestPromo)})!
                      </div>
                      <div>
                        Còn thiếu ít nhất <b>{formatVND(result.reverse.shortfall + 10_000)}/tháng</b>{' '}
                        mới bắt đầu trả được gốc.
                      </div>
                      <div>
                        Gợi ý mức vay tối đa với mức trả này (kỳ hạn {plan.termMonths} tháng):{' '}
                        <b className="text-[#8B1D3B]">{formatVND(result.reverse.suggestedMaxLoan)}</b>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs tabular-nums">
                      <div className="text-sm font-extrabold text-emerald-900">
                        Thời gian vay dự kiến: {result.reverse.estimatedMonths} tháng (~{' '}
                        {result.reverse.estimatedYears} năm)
                      </div>
                      <div className="flex justify-between">
                        <span>Gốc trả được / tháng:</span>
                        <b>{formatVND(result.reverse.monthlyPrincipal)}</b>
                      </div>
                      <div className="flex justify-between">
                        <span>Gốc còn lại sau ưu đãi:</span>
                        <b>{formatVND(result.reverse.remainingAfterPromo)}</b>
                      </div>
                      <div className="flex justify-between">
                        <span>Tổng gốc + lãi sau ưu đãi:</span>
                        <b>{formatVND(result.reverse.totalPaymentAfter)}</b>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Hộp Lưu ý Quy định & TSBĐ (Nội bộ CBTD - không xuất Zalo) */}
              <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPolicyBoxOpen((v) => !v)}
                    className="flex items-center gap-1.5 text-left text-xs font-extrabold text-cyan-950"
                  >
                    <Lock className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                    <span>Lưu ý Quy định &amp; TSBĐ (Nội bộ CBTD)</span>
                    {policyBoxOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-cyan-700" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-cyan-700" />
                    )}
                  </button>
                  {onOpenPolicyLibrary && (
                    <button
                      type="button"
                      onClick={() => onOpenPolicyLibrary(activeLoanCategory)}
                      className="px-2.5 py-1 rounded-lg bg-cyan-700 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-cyan-800 shrink-0"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>Tra Nút 8</span>
                    </button>
                  )}
                </div>

                {policyBoxOpen && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-cyan-900 mb-0.5">
                          Loại hình cho vay
                        </label>
                        <select
                          value={activeLoanCategory}
                          onChange={(e) => {
                            const next = e.target.value as PolicyCategory;
                            if (onChangeLoanCategory) onChangeLoanCategory(next);
                            else setLocalLoanCategory(next);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-cyan-200 bg-white text-base text-slate-900"
                        >
                          {LOAN_CATEGORY_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {POLICY_CATEGORY_LABELS[c]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-cyan-900 mb-0.5">
                          Loại TSBĐ áp dụng
                        </label>
                        <select
                          value={activeCollateralType}
                          onChange={(e) => {
                            const next = e.target.value as CollateralTypeKey;
                            if (onChangeCollateralType) onChangeCollateralType(next);
                            else setLocalCollateralType(next);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-cyan-200 bg-white text-base text-slate-900"
                        >
                          {(Object.keys(COLLATERAL_TYPE_LABELS) as CollateralTypeKey[]).map((k) => (
                            <option key={k} value={k}>
                              {COLLATERAL_TYPE_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {contextualNotes.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl px-2.5 py-2 text-xs border ${
                            n.level === 'danger'
                              ? 'bg-rose-50 border-rose-300 text-rose-950'
                              : n.level === 'warn'
                                ? 'bg-amber-50 border-amber-200 text-amber-950'
                                : 'bg-white border-cyan-100 text-slate-800'
                          }`}
                        >
                          <div className="font-bold">{n.title}</div>
                          <div className="text-[11px] mt-0.5 leading-snug">{n.detail}</div>
                          {n.docRef && (
                            <div className="text-[10px] text-cyan-700 font-semibold mt-0.5">
                              {n.docRef}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Toggle Lịch trả nợ */}
              <button
                type="button"
                onClick={() => setShowSchedule((v) => !v)}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5"
              >
                {showSchedule ? 'Ẩn bảng lịch trả nợ' : 'Xem bảng lịch trả nợ chi tiết từng tháng'}
                {showSchedule ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showSchedule && (
                <div className="space-y-2">
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-xs text-right border-collapse tabular-nums">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700">
                          <th className="py-2 px-2 text-center">Kỳ</th>
                          <th className="py-2 px-2">Gốc</th>
                          <th className="py-2 px-2">Lãi</th>
                          <th className="py-2 px-2">Tổng trả</th>
                          <th className="py-2 px-2">Dư nợ cuối</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {scheduleRows.slice(0, scheduleLimit).map((r) => (
                          <tr key={r.month} className={r.isPromo ? 'bg-rose-50/30' : ''}>
                            <td className="py-1.5 px-2 text-center font-bold">
                              {r.month} {r.isPromo ? '★' : ''}
                            </td>
                            <td className="py-1.5 px-2">{formatThousandsDot(r.principal)}</td>
                            <td className="py-1.5 px-2">{formatThousandsDot(r.interest)}</td>
                            <td className="py-1.5 px-2 font-bold text-[#8B1D3B]">
                              {formatThousandsDot(r.totalPayment)}
                            </td>
                            <td className="py-1.5 px-2 text-slate-500">
                              {formatThousandsDot(r.closingBalance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {scheduleLimit < scheduleRows.length && (
                    <button
                      type="button"
                      onClick={() => setScheduleLimit(scheduleRows.length)}
                      className="w-full py-2 text-xs font-bold text-[#8B1D3B] underline"
                    >
                      Xem đủ toàn bộ {scheduleRows.length} kỳ
                    </button>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: NGUỒN TRẢ NỢ & CHI PHÍ SINH HOẠT */}
        {subTab === 'INCOME' && (
          <div className="space-y-4">
            {/* Kết luận khả năng trả nợ */}
            <section className={`rounded-2xl border p-4 shadow-sm space-y-2 ${assessmentUI.box}`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${assessmentUI.badge}`}>
                  {assessmentUI.label}
                </span>
                <span className="text-xs font-bold tabular-nums">
                  Hệ số trả nợ: <b>{result.coverageRatioPromo.toFixed(2)}x</b> • DTI sau ƯĐ:{' '}
                  <b>{result.dtiAfter.toFixed(1)}%</b>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 tabular-nums">
                <div className="bg-white/80 rounded-xl p-2.5 border border-black/10">
                  <div className="text-[11px] text-slate-600">
                    {result.forward.hasAfterPromo
                      ? 'Còn lại sinh hoạt (Trong ƯĐ)'
                      : 'Còn lại sinh hoạt / tháng'}
                  </div>
                  <div
                    className={`text-base font-extrabold ${
                      result.remainingLivingPromo < 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatVND(result.remainingLivingPromo)}
                  </div>
                </div>
                {result.forward.hasAfterPromo ? (
                  <div className="bg-white/80 rounded-xl p-2.5 border border-black/10">
                    <div className="text-[11px] text-slate-600">Còn lại sinh hoạt (Sau ƯĐ)</div>
                    <div
                      className={`text-base font-extrabold ${
                        result.remainingLivingAfter < 0 ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {formatVND(result.remainingLivingAfter)}
                    </div>
                  </div>
                ) : result.forward.hasBalloonPrincipal ? (
                  <div className="bg-white/80 rounded-xl p-2.5 border border-black/10">
                    <div className="text-[11px] text-slate-600">
                      Gốc cuối kỳ / Tích lũy ước tính
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatVND(result.forward.balloonPrincipal)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Tích lũy {plan.termMonths}T: ~{formatVND(result.estimatedSavingsOverTerm)}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white/80 rounded-xl p-2.5 border border-black/10">
                    <div className="text-[11px] text-slate-600">Nghĩa vụ trả nợ bình quân</div>
                    <div className="text-base font-extrabold text-slate-900">
                      {formatVND(result.forward.averageMonthlyPaymentPromo)}
                    </div>
                  </div>
                )}
              </div>

              {result.forward.hasBalloonPrincipal && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nguồn tất toán gốc cuối kỳ ({formatVND(result.forward.balloonPrincipal)})
                  </label>
                  <input
                    type="text"
                    value={plan.finalPrincipalSourceNote || ''}
                    onChange={(e) => updateField('finalPrincipalSourceNote', e.target.value)}
                    placeholder="Ví dụ: Thưởng cuối năm, nguồn thu kinh doanh, tái tục hạn mức..."
                    className="w-full px-3 py-2 rounded-xl border border-black/15 bg-white text-xs text-slate-900"
                  />
                </div>
              )}

              <ul className="text-xs space-y-1 pt-1">
                {result.assessmentReasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Các nguồn thu nhập */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">
                  Nguồn thu nhập hàng tháng ({formatVND(result.totalIncome)})
                </h2>
                <button
                  type="button"
                  onClick={addIncomeSource}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-[#8B1D3B] text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm nguồn
                </button>
              </div>

              <div className="space-y-3">
                {plan.incomeSources.map((src) => (
                  <div
                    key={src.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={src.label}
                        onChange={(e) => updateIncome(src.id, { label: e.target.value })}
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm font-bold"
                      />
                      {plan.incomeSources.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeIncomeSource(src.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600"
                          aria-label="Xóa nguồn thu"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <MoneyInput
                      label="Số tiền thu nhập / tháng"
                      value={src.monthlyAmount}
                      onChange={(n) => updateIncome(src.id, { monthlyAmount: n })}
                    />

                    <div className="flex flex-wrap gap-1.5">
                      {DOC_PRESETS[src.category].map((doc) => {
                        const checked = src.docs.includes(doc);
                        return (
                          <button
                            key={doc}
                            type="button"
                            onClick={() => toggleIncomeDoc(src.id, doc)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                              checked
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-slate-300 text-slate-600'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {doc}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Nợ hiện có & Chi phí sinh hoạt tối thiểu */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-3">
              <MoneyInput
                label="Chi phí trả nợ gốc + lãi các khoản vay hiện có (CIC)"
                value={plan.existingDebtPayment}
                onChange={(n) => updateField('existingDebtPayment', n)}
                hint={`Thu nhập - Nợ cũ = ${formatMillionOrBillion(result.netIncomeAfterExistingDebt)}`}
              />
              <MoneyInput
                label="Chi phí sinh hoạt tối thiểu / tháng"
                value={plan.minLivingReserve}
                onChange={(n) => updateField('minLivingReserve', n)}
                hint="Dùng đánh giá nguồn còn lại sau trả nợ"
              />
            </section>
          </div>
        )}

        {/* TAB 3: YÊU CẦU HỒ SƠ & LƯU PHƯƠNG ÁN */}
        {subTab === 'DOCS' && (
          <div className="space-y-4">
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-slate-900">
                  Yêu cầu hồ sơ dự kiến (tự sinh theo phương án)
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4" />
                    Lưu phương án
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={onCreateCaseFromPlan}
                      className="px-3.5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      Chốt & Tạo Hồ sơ (Nút 2/3)
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {result.documents.map((grp) => (
                  <div key={grp.title} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-extrabold text-[#8B1D3B] mb-1.5">{grp.title}</div>
                    <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
                      {grp.items.map((it, idx) => (
                        <li key={idx}>{it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Danh sách phương án đã lưu */}
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Phương án đã lưu trên máy ({savedPlans.length})
              </h2>
              {savedPlans.length === 0 ? (
                <div className="text-xs text-slate-500 py-4 text-center">
                  Chưa có phương án nào được lưu. Bấm "Lưu phương án này" ở trên để lưu nhanh.
                </div>
              ) : (
                <div className="space-y-2">
                  {savedPlans.map((p) => {
                    const quickRes = calculateFinancialPlan(p);
                    return (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onLoadPlan(p);
                            setSubTab('PLAN');
                          }}
                          className="flex-1 text-left"
                        >
                          <div className="font-bold text-sm text-slate-900">
                            {p.customerName || 'Khách hàng chưa đặt tên'}
                          </div>
                          <div className="text-[11px] font-semibold text-[#8B1D3B]">
                            {getPurposeLabel(p.purpose)}
                          </div>
                          <div className="text-xs text-slate-600 tabular-nums">
                            Vay {formatMillionOrBillion(p.loanAmount)} • {p.termMonths}T • Trả ƯĐ{' '}
                            {formatVND(quickRes.forward.totalPaymentPromo)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlan(p.id)}
                          className="p-2 text-slate-400 hover:text-red-600"
                          aria-label="Xóa phương án"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
