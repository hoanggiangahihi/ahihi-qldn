import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Filter,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  CollateralLtvRule,
  CollateralTypeKey,
  PolicyCategory,
  PolicyRuleItem,
  PolicyStatus,
} from '../types/policy';
import {
  COLLATERAL_TYPE_LABELS,
  createDefaultPolicyRules,
  LOAN_CATEGORY_OPTIONS,
  matchPoliciesForSituation,
  POLICY_CATEGORY_LABELS,
} from '../utils/policyEngine';
import { formatDateVN, formatMillionOrBillion, formatVND, removeDiacritics } from '../utils/vn';

interface PolicyLibraryViewProps {
  readOnly?: boolean;
  rules: PolicyRuleItem[];
  ltvRules: CollateralLtvRule[];
  initialCategory?: PolicyCategory | 'ALL';
  initialSearch?: string;
  onSaveRules: (next: PolicyRuleItem[]) => Promise<void>;
  onApplyToPlanner: (opts: {
    loanCategory: PolicyCategory;
    collateralType: CollateralTypeKey;
    loanAmount?: number;
    collateralValue?: number;
  }) => void;
  onOpenFtpTab: () => void;
  todayISO: string;
  onBack: () => void;
  onOpenAi: () => void;
}

const ALL_CATEGORIES: PolicyCategory[] = [
  'TSBD',
  'CHO_VAY_THONG_THUONG',
  'CHO_VAY_CAM_CO',
  'CHO_VAY_NOXH',
  'CHO_VAY_TRA_NO_TCTD_KHAC',
  'CHO_VAY_TIN_CHAP',
  'CHO_VAY_THAU_CHI',
  'FTP_LAI_SUAT',
];

const ALL_COLLATERALS: CollateralTypeKey[] = [
  'BDS',
  'SO_TIET_KIEM',
  'O_TO',
  'MAY_MOC',
  'KHONG_TSBD',
  'KHAC',
];

function EMPTY_RULE(todayISO: string): PolicyRuleItem {
  return {
    id: `policy_${Date.now()}`,
    category: 'CHO_VAY_THONG_THUONG',
    title: '',
    docRef: '',
    effectiveDate: todayISO,
    replacesDocRef: '',
    status: 'ACTIVE',
    summary: '',
    keyNumbers: '',
    conditions: '',
    exclusions: '',
    internalNote: '',
    collateralTypes: ['BDS'],
    updatedAt: new Date().toISOString(),
  };
}

export function PolicyLibraryView({
  readOnly = false,
  rules,
  ltvRules,
  initialCategory = 'ALL',
  initialSearch = '',
  onSaveRules,
  onApplyToPlanner,
  onOpenFtpTab,
  todayISO,
  onBack,
  onOpenAi,
}: PolicyLibraryViewProps) {
  const [activeTab, setActiveTab] = useState<'LIBRARY' | 'MATCHER'>('LIBRARY');
  const [catFilter, setCatFilter] = useState<'ALL' | PolicyCategory>(initialCategory);
  const [search, setSearch] = useState(initialSearch);
  const [ltvTableOpen, setLtvTableOpen] = useState(true);
  const [editingRule, setEditingRule] = useState<PolicyRuleItem | null>(null);
  const [toast, setToast] = useState('');

  // State cho Tab Sàng lọc khách hỏi vay (30s)
  const [segment, setSegment] = useState<'CA_NHAN' | 'TO_CHUC'>('CA_NHAN');
  const [sitCategory, setSitCategory] = useState<PolicyCategory>('CHO_VAY_THONG_THUONG');
  const [sitCollateral, setSitCollateral] = useState<CollateralTypeKey>('BDS');
  const [sitCollateralValue, setSitCollateralValue] = useState<number>(3_000_000_000);
  const [sitLoanAmount, setSitLoanAmount] = useState<number>(2_000_000_000);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const qNorm = useMemo(() => removeDiacritics(search), [search]);

  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      if (catFilter !== 'ALL' && r.category !== catFilter) return false;
      if (!qNorm) return true;
      const catLabel = POLICY_CATEGORY_LABELS[r.category] || '';
      return removeDiacritics(
        `${r.title} ${r.docRef} ${r.replacesDocRef || ''} ${r.summary} ${r.keyNumbers} ${r.conditions} ${r.exclusions} ${r.internalNote} ${catLabel}`
      ).includes(qNorm);
    });
  }, [rules, catFilter, qNorm]);

  const matchResult = useMemo(
    () =>
      matchPoliciesForSituation(rules, ltvRules, {
        segment,
        category: sitCategory,
        collateralType: sitCollateral,
        collateralValue: sitCollateralValue,
        loanAmount: sitLoanAmount,
      }),
    [rules, ltvRules, segment, sitCategory, sitCollateral, sitCollateralValue, sitLoanAmount]
  );

  const handleSaveForm = async () => {
    if (!editingRule || readOnly) return;
    if (!editingRule.title.trim()) {
      showToast('Vui lòng nhập tiêu đề quy định.');
      return;
    }
    const nextItem: PolicyRuleItem = {
      ...editingRule,
      updatedAt: new Date().toISOString(),
    };
    const exists = rules.some((r) => r.id === nextItem.id);
    const nextList = exists
      ? rules.map((r) => (r.id === nextItem.id ? nextItem : r))
      : [nextItem, ...rules];
    await onSaveRules(nextList);
    setEditingRule(null);
    showToast(exists ? 'Đã cập nhật điều khoản quy định.' : 'Đã thêm điều khoản quy định mới.');
  };

  const handleDeleteRule = async (id: string) => {
    if (readOnly) return;
    if (!window.confirm('Xóa điều khoản quy định này?')) return;
    await onSaveRules(rules.filter((r) => r.id !== id));
    showToast('Đã xóa quy định.');
  };

  const handleResetDefaults = async () => {
    if (readOnly) return;
    if (
      !window.confirm(
        'Khôi phục lại bộ quy định mặc định (TSBĐ VBHN 2338/2339, CV 15266, CV 21043 & 5 khung mẫu)?'
      )
    ) {
      return;
    }
    await onSaveRules(createDefaultPolicyRules(todayISO));
    showToast('Đã khôi phục bộ quy định mặc định.');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#0e7490] to-[#0891b2] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
              aria-label="Quay lại"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 shrink-0 text-cyan-200" />
                <h1 className="text-sm sm:text-base font-extrabold truncate">
                  8. Quy chế - Quy định &amp; TSBĐ
                </h1>
              </div>
              <p className="text-[11px] text-cyan-100 truncate">
                Kho điều khoản hợp nhất • Sàng lọc gói vay &amp; trần LTV
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && (
              <button
                onClick={() => setEditingRule(EMPTY_RULE(todayISO))}
                className="px-2.5 py-1.5 rounded-xl bg-white text-cyan-800 text-xs font-extrabold flex items-center gap-1 shadow-sm hover:bg-cyan-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Thêm VB</span>
              </button>
            )}
            <button
              onClick={onOpenAi}
              className="px-2.5 py-1.5 rounded-xl bg-amber-300 text-slate-900 text-xs font-extrabold flex items-center gap-1 shadow-sm hover:bg-amber-200"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hỏi AI</span>
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-2.5 flex gap-2">
          <button
            onClick={() => setActiveTab('LIBRARY')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'LIBRARY'
                ? 'bg-white text-cyan-900 shadow-sm'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Tra cứu Quy định ({rules.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('MATCHER')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 ${
              activeTab === 'MATCHER'
                ? 'bg-white text-cyan-900 shadow-sm'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <Filter className="w-4 h-4" />
            <span>Sàng lọc Khách hỏi vay (30s)</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed top-20 right-4 z-50 bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      <main className="max-w-5xl mx-auto px-3 sm:px-5 pt-4 space-y-4">
        {activeTab === 'LIBRARY' ? (
          <>
            {/* Search + Filter */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm điều khoản, số hiệu (2338, 2339, 15266, 21043, LTV, NOXH)..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-base text-slate-900 focus:outline-none focus:border-cyan-600"
                  />
                  {search && (
                    <button
                      onClick={() => setSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {!readOnly && (
                  <button
                    onClick={handleResetDefaults}
                    title="Khôi phục mặc định"
                    className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setCatFilter('ALL')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                    catFilter === 'ALL'
                      ? 'bg-cyan-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Tất cả ({rules.length})
                </button>
                {ALL_CATEGORIES.map((cat) => {
                  const count = rules.filter((r) => r.category === cat).length;
                  return (
                    <button
                      key={cat}
                      onClick={() => setCatFilter(cat)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                        catFilter === cat
                          ? 'bg-cyan-700 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {POLICY_CATEGORY_LABELS[cat]} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bảng tra cứu nhanh trần LTV */}
            {(catFilter === 'ALL' || catFilter === 'TSBD') && (
              <div className="bg-white rounded-2xl border border-cyan-200 shadow-sm overflow-hidden">
                <button
                  onClick={() => setLtvTableOpen((v) => !v)}
                  className="w-full px-4 py-3 bg-cyan-50/80 flex items-center justify-between text-left"
                >
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-cyan-950">
                      Bảng tra nhanh Trần cho vay tối đa trên TSBĐ (LTV) — VBHN 2338 &amp; 2339
                    </div>
                    <div className="text-[11px] text-cyan-700">
                      Hợp nhất Quy chế 879+1551 &amp; Quy định 2929+3838 (đang hiệu lực)
                    </div>
                  </div>
                  {ltvTableOpen ? (
                    <ChevronUp className="w-4 h-4 text-cyan-700 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-cyan-700 shrink-0" />
                  )}
                </button>
                {ltvTableOpen && (
                  <div className="divide-y divide-slate-100">
                    {ltvRules
                      .filter((r) => r.maxLtvPercent > 0)
                      .map((r) => (
                        <div
                          key={r.id}
                          className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900">{r.label}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{r.note}</div>
                            <div className="text-[10px] text-cyan-700 font-semibold mt-0.5">
                              Căn cứ: {r.docRef}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-cyan-100 text-cyan-900 font-black tabular-nums shrink-0">
                            ≤ {r.maxLtvPercent}%
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Danh sách thẻ quy định */}
            <div className="space-y-3">
              {filteredRules.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  Không tìm thấy điều khoản nào khớp từ khóa.
                </div>
              ) : (
                filteredRules.map((rule) => (
                  <article
                    key={rule.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-200 text-[11px] font-bold">
                            {POLICY_CATEGORY_LABELS[rule.category]}
                          </span>
                          {rule.status === 'ACTIVE' ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                              Đang hiệu lực
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                              Khung mẫu chờ nạp VB
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                          {rule.title}
                        </h3>
                        <div className="text-xs font-semibold text-cyan-800">
                          Số hiệu: {rule.docRef}
                          {rule.effectiveDate ? ` • Hiệu lực: ${formatDateVN(rule.effectiveDate)}` : ''}
                        </div>
                        {rule.replacesDocRef && (
                          <div className="text-[11px] text-slate-500 italic">
                            {rule.replacesDocRef}
                          </div>
                        )}
                      </div>
                      {!readOnly && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => setEditingRule(rule)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-cyan-700"
                            title="Sửa quy định"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteRule(rule.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {rule.summary && (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {rule.summary}
                      </p>
                    )}

                    {rule.keyNumbers && (
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/80 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                        <div className="font-bold text-slate-900 mb-1">Thông số trọng yếu:</div>
                        {rule.keyNumbers}
                      </div>
                    )}

                    {(rule.conditions || rule.exclusions) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {rule.conditions && (
                          <div className="bg-emerald-50/60 rounded-xl p-2.5 border border-emerald-200/70">
                            <div className="font-bold text-emerald-900 mb-0.5">Điều kiện áp dụng</div>
                            <div className="text-slate-700 whitespace-pre-line">{rule.conditions}</div>
                          </div>
                        )}
                        {rule.exclusions && (
                          <div className="bg-rose-50/60 rounded-xl p-2.5 border border-rose-200/70">
                            <div className="font-bold text-rose-900 mb-0.5">Loại trừ / Lưu ý rủi ro</div>
                            <div className="text-slate-700 whitespace-pre-line">{rule.exclusions}</div>
                          </div>
                        )}
                      </div>
                    )}

                    {rule.internalNote && (
                      <div className="bg-amber-50/90 rounded-xl p-2.5 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Ghi chú nội bộ CBTD: </span>
                          <span>{rule.internalNote}</span>
                        </div>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </>
        ) : (
          /* TAB 2: SÀNG LỌC KHÁCH HỎI VAY (30S) */
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="text-sm font-extrabold text-slate-900">
                Nhập nhanh tình huống khách hàng (ẩn danh)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Đối tượng KH</label>
                  <select
                    value={segment}
                    onChange={(e) => setSegment(e.target.value as 'CA_NHAN' | 'TO_CHUC')}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-900"
                  >
                    <option value="CA_NHAN">Khách hàng Cá nhân / Hộ KD</option>
                    <option value="TO_CHUC">Khách hàng Doanh nghiệp / Tổ chức</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nhóm sản phẩm vay
                  </label>
                  <select
                    value={sitCategory}
                    onChange={(e) => {
                      const next = e.target.value as PolicyCategory;
                      setSitCategory(next);
                      if (next === 'CHO_VAY_CAM_CO') setSitCollateral('SO_TIET_KIEM');
                      if (next === 'CHO_VAY_TIN_CHAP') setSitCollateral('KHONG_TSBD');
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-900"
                  >
                    {LOAN_CATEGORY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {POLICY_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Loại TSBĐ</label>
                  <select
                    value={sitCollateral}
                    onChange={(e) => setSitCollateral(e.target.value as CollateralTypeKey)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-900"
                  >
                    {ALL_COLLATERALS.map((c) => (
                      <option key={c} value={c}>
                        {COLLATERAL_TYPE_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Số tiền khách dự kiến vay (VNĐ)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={sitLoanAmount ? Math.round(sitLoanAmount).toLocaleString('vi-VN') : ''}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '');
                      setSitLoanAmount(d ? Number(d) : 0);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-900 tabular-nums"
                  />
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    = {formatMillionOrBillion(sitLoanAmount)}
                  </div>
                </div>

                {sitCollateral !== 'KHONG_TSBD' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Giá trị TSBĐ ước tính / định giá (VNĐ)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        sitCollateralValue
                          ? Math.round(sitCollateralValue).toLocaleString('vi-VN')
                          : ''
                      }
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, '');
                        setSitCollateralValue(d ? Number(d) : 0);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-900 tabular-nums"
                    />
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      = {formatMillionOrBillion(sitCollateralValue)}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Kết quả sàng lọc */}
            <div
              className={`rounded-2xl border p-4 shadow-sm space-y-3 ${
                matchResult.isOverLtv
                  ? 'bg-rose-50 border-rose-300'
                  : 'bg-emerald-50/70 border-emerald-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {matchResult.isOverLtv ? (
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {matchResult.collateralRule && matchResult.collateralRule.maxLtvPercent > 0
                        ? `Trần cho vay tối đa theo LTV (${matchResult.collateralRule.maxLtvPercent}%): ${formatVND(matchResult.maxLoanByLtv)}`
                        : 'Khoản vay không áp dụng trần LTV TSBĐ'}
                    </div>
                    {matchResult.actualLtvPercent !== null && (
                      <div className="text-xs text-slate-700 mt-0.5">
                        Tỷ lệ vay thực tế / TSBĐ:{' '}
                        <span className="font-extrabold">
                          {matchResult.actualLtvPercent.toFixed(1)}%
                        </span>{' '}
                        {matchResult.collateralRule && (
                          <span className="text-slate-500">
                            ({matchResult.collateralRule.docRef})
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {matchResult.warnings.length > 0 && (
                <div className="space-y-1.5">
                  {matchResult.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="text-xs font-semibold text-rose-800 bg-white/80 border border-rose-200 rounded-xl px-3 py-2"
                    >
                      {w}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() =>
                    onApplyToPlanner({
                      loanCategory: sitCategory,
                      collateralType: sitCollateral,
                      loanAmount: sitLoanAmount > 0 ? sitLoanAmount : undefined,
                      collateralValue:
                        sitCollateral !== 'KHONG_TSBD' && sitCollateralValue > 0
                          ? sitCollateralValue
                          : undefined,
                    })
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:bg-[#72152f]"
                >
                  <Calculator className="w-4 h-4" />
                  <span>Tính phương án ở Nút 1</span>
                </button>
                <button
                  onClick={onOpenFtpTab}
                  className="px-3.5 py-2 rounded-xl bg-violet-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm hover:bg-violet-800"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>Tính FTP &amp; Lợi nhuận (Nút 6)</span>
                </button>
              </div>
            </div>

            {/* Điều khoản khớp tình huống */}
            <div className="space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wide text-slate-500 px-1">
                Điều khoản quy định liên quan ({matchResult.matchedRules.length})
              </div>
              {matchResult.matchedRules.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-cyan-800">{r.docRef}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                      {POLICY_CATEGORY_LABELS[r.category]}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{r.title}</div>
                  {r.keyNumbers && (
                    <div className="text-xs text-slate-700 whitespace-pre-line bg-slate-50 rounded-lg p-2">
                      {r.keyNumbers}
                    </div>
                  )}
                  {r.internalNote && (
                    <div className="text-xs text-amber-900 bg-amber-50 rounded-lg p-2 border border-amber-200">
                      <span className="font-bold">Lưu ý CBTD: </span>
                      {r.internalNote}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Modal Thêm / Sửa quy định */}
      {editingRule && !readOnly && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">
                {rules.some((r) => r.id === editingRule.id)
                  ? 'Sửa điều khoản quy định'
                  : 'Thêm văn bản / điều khoản mới'}
              </h2>
              <button
                onClick={() => setEditingRule(null)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nhóm quy định</label>
                <select
                  value={editingRule.category}
                  onChange={(e) =>
                    setEditingRule({ ...editingRule, category: e.target.value as PolicyCategory })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {POLICY_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Trạng thái</label>
                <select
                  value={editingRule.status}
                  onChange={(e) =>
                    setEditingRule({ ...editingRule, status: e.target.value as PolicyStatus })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                >
                  <option value="ACTIVE">Đang hiệu lực</option>
                  <option value="DRAFT_TEMPLATE">Khung mẫu chờ nạp VB</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tiêu đề</label>
              <input
                type="text"
                value={editingRule.title}
                onChange={(e) => setEditingRule({ ...editingRule, title: e.target.value })}
                placeholder="VD: Quy định cho vay thông thường đối với KH cá nhân"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Số hiệu văn bản / Điều khoản
                </label>
                <input
                  type="text"
                  value={editingRule.docRef}
                  onChange={(e) => setEditingRule({ ...editingRule, docRef: e.target.value })}
                  placeholder="VD: Điều 10 VBHN 2339/VBHN-NHNo-TD"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Ngày hiệu lực (YYYY-MM-DD)
                </label>
                <input
                  type="date"
                  value={editingRule.effectiveDate}
                  onChange={(e) =>
                    setEditingRule({ ...editingRule, effectiveDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Hợp nhất / SĐBS cho văn bản nào (nếu có)
              </label>
              <input
                type="text"
                value={editingRule.replacesDocRef || ''}
                onChange={(e) =>
                  setEditingRule({ ...editingRule, replacesDocRef: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tóm tắt quy định</label>
              <textarea
                rows={2}
                value={editingRule.summary}
                onChange={(e) => setEditingRule({ ...editingRule, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Thông số trọng yếu (LTV, hạn mức, thời hạn...)
              </label>
              <textarea
                rows={3}
                value={editingRule.keyNumbers}
                onChange={(e) => setEditingRule({ ...editingRule, keyNumbers: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Điều kiện áp dụng</label>
              <textarea
                rows={2}
                value={editingRule.conditions}
                onChange={(e) => setEditingRule({ ...editingRule, conditions: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Loại trừ / Điểm rủi ro
              </label>
              <textarea
                rows={2}
                value={editingRule.exclusions}
                onChange={(e) => setEditingRule({ ...editingRule, exclusions: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-amber-800 mb-1">
                Ghi chú nội bộ CBTD (không gửi khách)
              </label>
              <textarea
                rows={2}
                value={editingRule.internalNote}
                onChange={(e) => setEditingRule({ ...editingRule, internalNote: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/40 text-base"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingRule(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveForm}
                className="px-4 py-2 rounded-xl bg-cyan-700 text-white text-xs font-extrabold hover:bg-cyan-800"
              >
                Lưu điều khoản
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
