import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Lock,
  Percent,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { RepaymentMethod } from '../types/planner';
import type { PolicyCategory, PolicyRuleItem } from '../types/policy';
import type { DepositRateConfig, FtpConfig, FtpPricingScenario } from '../types/rates';
import type { PromoGroup, PromoPackage, PromoRateTier } from '../types/workflow';
import {
  buildPromoZaloText,
  classifyPackageStatus,
  createDefaultPromoPackages,
  formatMinTermLabel,
  formatRateVN,
  PROMO_GROUP_LABELS,
} from '../utils/workflowEngine';
import { formatDateVN, removeDiacritics } from '../utils/vn';
import { DepositRatesTab } from './DepositRatesTab';
import { FtpNimTab } from './FtpNimTab';
import { LoanFeeScheduleTab } from './LoanFeeScheduleTab';

interface PromoPackagesViewProps {
  readOnly?: boolean;
  packages: PromoPackage[];
  onSavePackages: (next: PromoPackage[]) => Promise<void>;
  depositRates: DepositRateConfig;
  onSaveDepositRates: (next: DepositRateConfig) => Promise<void>;
  ftpConfig: FtpConfig;
  onSaveFtpConfig: (next: FtpConfig) => Promise<void>;
  ftpScenarios: FtpPricingScenario[];
  onSaveFtpScenarios: (next: FtpPricingScenario[]) => Promise<void>;
  onApplyToPlanner: (
    promoRate: number,
    promoMonths: number,
    regularRate: number,
    minTermMonths?: number,
    extra?: { loanAmount?: number; termMonths?: number; repaymentMethod?: RepaymentMethod }
  ) => void;
  todayISO: string;
  onBack: () => void;
  onOpenAi: () => void;
  initialTab?: 'PROMOS' | 'FEES' | 'DEPOSIT' | 'FTP';
  initialSearch?: string;
  policyRules?: PolicyRuleItem[];
  onOpenPolicyLibrary?: (cat?: PolicyCategory) => void;
}

const EMPTY_FORM = (): PromoPackage => ({
  id: `promo_${Date.now()}`,
  name: '',
  group: 'TRUNG_DAI_HAN_SXKD_DS',
  docRef: '',
  tiers: [{ id: `t_${Date.now()}`, months: 12, rate: 8.3, minTermMonths: 36 }],
  regularRate: 9.3,
  floatFormula: 'Điều chỉnh theo sàn LS cho vay trung dài hạn VND thông thường',
  prepaymentFee: 'Năm 1: 2% • Năm 2: 1,5% • Từ năm 3 trở đi: 1%',
  conditions: '',
  internalNote: '',
  validFrom: '',
  validTo: '',
  updatedAt: new Date().toISOString(),
});

export function PromoPackagesView({
  readOnly = false,
  packages,
  onSavePackages,
  depositRates,
  onSaveDepositRates,
  ftpConfig,
  onSaveFtpConfig,
  ftpScenarios,
  onSaveFtpScenarios,
  onApplyToPlanner,
  todayISO,
  onBack,
  onOpenAi,
  initialTab = 'PROMOS',
  initialSearch = '',
  policyRules = [],
  onOpenPolicyLibrary,
}: PromoPackagesViewProps) {
  const [activeTab, setActiveTab] = useState<'PROMOS' | 'FEES' | 'DEPOSIT' | 'FTP'>(initialTab);
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [groupFilter, setGroupFilter] = useState<'ALL' | PromoGroup>('ALL');
  const [search, setSearch] = useState(initialSearch);
  const [selectedTierByPkg, setSelectedTierByPkg] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingPkg, setEditingPkg] = useState<PromoPackage | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const qNorm = useMemo(() => removeDiacritics(search), [search]);

  const filtered = useMemo(() => {
    return packages.filter((p) => {
      if (groupFilter !== 'ALL' && p.group !== groupFilter) return false;
      if (!qNorm) return true;
      const groupLabel = PROMO_GROUP_LABELS[p.group] || '';
      return removeDiacritics(
        `${p.name} ${p.docRef} ${p.conditions} ${p.internalNote || ''} ${p.prepaymentFee} ${groupLabel}`
      ).includes(qNorm);
    });
  }, [packages, groupFilter, qNorm]);

  const handleCopy = async (pkg: PromoPackage) => {
    try {
      await navigator.clipboard.writeText(buildPromoZaloText(pkg));
      setCopiedId(pkg.id);
      setTimeout(() => setCopiedId(null), 1800);
      showToast('Đã copy thông tin gói ưu đãi gửi Zalo.');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  const handleSaveForm = async () => {
    if (!editingPkg || !editingPkg.name.trim()) {
      showToast('Vui lòng nhập tên gói ưu đãi.');
      return;
    }
    const cleanTiers = editingPkg.tiers
      .filter((t) => t.months > 0 && t.rate > 0)
      .map((t) => ({
        ...t,
        minTermMonths:
          t.minTermMonths && t.minTermMonths > 0 ? Math.round(t.minTermMonths) : undefined,
      }));
    if (cleanTiers.length === 0) {
      showToast('Cần ít nhất 1 mức lãi suất ưu đãi.');
      return;
    }
    const trimmedInternal = (editingPkg.internalNote || '').trim();
    const nextItem: PromoPackage = {
      ...editingPkg,
      name: editingPkg.name.trim(),
      internalNote: trimmedInternal || undefined,
      tiers: cleanTiers,
      updatedAt: new Date().toISOString(),
    };
    const exists = packages.some((p) => p.id === nextItem.id);
    const next = exists
      ? packages.map((p) => (p.id === nextItem.id ? nextItem : p))
      : [nextItem, ...packages];
    await onSavePackages(next);
    setEditingPkg(null);
    showToast('Đã lưu gói vay ưu đãi.');
  };

  const handleDelete = async (id: string) => {
    await onSavePackages(packages.filter((p) => p.id !== id));
    showToast('Đã xóa gói vay.');
  };

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      <header className="sticky top-0 z-30 glass-header-3d text-white px-3 md:px-5 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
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
              <Percent className="w-4 h-4 text-amber-300 hidden sm:inline" />
              6. Lãi suất &amp; Giá vốn
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            {!readOnly && activeTab === 'PROMOS' && (
              <button
                type="button"
                onClick={() => setEditingPkg(EMPTY_FORM())}
                className="px-3 py-2 glass-header-btn text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Thêm gói
              </button>
            )}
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

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-5 py-4 pb-28 space-y-4">
        {/* Thanh chuyển 4 tab con */}
        <nav className="glass-surface-card rounded-2xl p-1.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('PROMOS')}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === 'PROMOS'
                ? 'bg-[#8B1D3B] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            Gói vay ưu đãi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('FEES')}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === 'FEES'
                ? 'bg-[#8B1D3B] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            Biểu phí cho vay
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('DEPOSIT')}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold transition ${
              activeTab === 'DEPOSIT'
                ? 'bg-[#8B1D3B] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            LS Huy động
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('FTP')}
            className={`py-2 px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1 transition ${
              activeTab === 'FTP'
                ? 'bg-[#8B1D3B] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>FTP &amp; NIM</span>
          </button>
        </nav>

        {activeTab === 'FEES' && <LoanFeeScheduleTab onToast={showToast} />}

        {activeTab === 'DEPOSIT' && (
          <DepositRatesTab
            readOnly={readOnly}
            config={depositRates}
            onSave={onSaveDepositRates}
            onToast={showToast}
          />
        )}

        {activeTab === 'FTP' && (
          <FtpNimTab
            readOnly={readOnly}
            config={ftpConfig}
            onSave={onSaveFtpConfig}
            packages={packages}
            scenarios={ftpScenarios}
            onSaveScenarios={onSaveFtpScenarios}
            onApplyToPlanner={onApplyToPlanner}
            policyRules={policyRules}
            onOpenPolicyLibrary={onOpenPolicyLibrary}
            onToast={showToast}
          />
        )}

        {activeTab === 'PROMOS' && (
          <>
        {/* Danh mục văn bản hiệu lực & hết hiệu lực */}
        <section className="glass-surface-card rounded-3xl p-3.5 space-y-2">
          <button
            type="button"
            onClick={() => setSummaryOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left"
          >
            <span className="text-xs font-extrabold uppercase text-[#8B1D3B]">
              Danh mục văn bản còn hiệu lực &amp; đã hết hiệu lực (12/2026)
            </span>
            {summaryOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
            )}
          </button>
          {summaryOpen && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-1">
              <div className="rounded-2xl bg-emerald-50/90 border border-emerald-200 p-2.5 space-y-1 text-emerald-950">
                <div className="font-extrabold text-emerald-900">✅ Văn bản còn hiệu lực</div>
                <div>• LSCV thông thường: <b>22289</b> (15/12/2026) &amp; <b>18246/NHNo-ALCO</b> (19/10/2026) — LS tham chiếu TDH <b>6,3%/năm</b> từ 18/12/2026.</div>
                <div>• Chính sách TDH <b>938/NHNo-ALCO</b> (6T: 7,8% • 12T: 8,3% • 18T: 8,5%) — hạn đến <b>31/12/2026</b>.</div>
                <div>• LS cho vay NLĐ Agribank: <b>18416/NHNo-KHCN</b> (hiệu lực từ 21/10/2026).</div>
                <div>• Biểu phí cho vay KHCN: <b>2929</b> cập nhật <b>2803/QĐ-NHNo-TCKT</b> (25/09/2026) — xem tab <i>Biểu phí cho vay</i>.</div>
              </div>
              <div className="rounded-2xl bg-slate-100 border border-slate-300 p-2.5 space-y-1 text-slate-800">
                <div className="font-extrabold text-slate-900">⚫ Văn bản hết hiệu lực / Đã dừng</div>
                <div>
                  • <b>Trả nợ trước hạn tại TCTD khác (KHCN)</b> (11459 / 11460 / 7399/NHNo-KHCN &amp; 920/NHNo.HNI):{' '}
                  <b>Đã dừng triển khai từ 10/10/2025</b> theo Văn bản <b>15024/NHNo-KHCN</b>.
                </div>
                <div className="text-[11px] text-slate-600">
                  Lưu ý: Chỉ dùng để đối chiếu dư nợ đã giải ngân trước ngày dừng; không tư vấn gói này cho hồ sơ mới.
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Tìm kiếm & Lọc nhóm */}
        <section className="glass-surface-card rounded-3xl p-3 space-y-1.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên gói, công văn, điều kiện, phí trả trước..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200/80 bg-white/80 text-base focus:outline-none focus:bg-white focus:border-[#8B1D3B]"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto py-2 px-1">
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                groupFilter === 'ALL' ? 'glass-pill-active' : 'glass-pill'
              }`}
            >
              Tất cả ({packages.length})
            </button>
            {(Object.keys(PROMO_GROUP_LABELS) as PromoGroup[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                  groupFilter === g ? 'glass-pill-active' : 'glass-pill'
                }`}
              >
                {PROMO_GROUP_LABELS[g]}
              </button>
            ))}
          </div>
        </section>

        {/* Danh sách Flashcard */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-600">
              {packages.length === 0
                ? 'Chưa có gói vay ưu đãi nào trong thư viện.'
                : 'Không tìm thấy gói vay phù hợp với bộ lọc hiện tại.'}
            </div>
            {!readOnly && packages.length === 0 && (
              <button
                type="button"
                onClick={async () => {
                  await onSavePackages(createDefaultPromoPackages(todayISO));
                  showToast('Đã nạp các gói chuẩn CN Hà Nội I.');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-extrabold"
              >
                <RotateCcw className="w-4 h-4" />
                Nạp lại các gói chuẩn (CN Hà Nội I)
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filtered.map((pkg) => {
              const st = classifyPackageStatus(pkg, todayISO);
              const activeTierId = selectedTierByPkg[pkg.id] || pkg.tiers[0]?.id;
              const chosenTier =
                pkg.tiers.find((t) => t.id === activeTierId) || pkg.tiers[0];

              return (
                <div
                  key={pkg.id}
                  className={`bg-white rounded-3xl border p-4 shadow-sm flex flex-col justify-between space-y-3 ${
                    st === 'EXPIRED' ? 'border-slate-300 opacity-75' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[11px] font-bold">
                            {PROMO_GROUP_LABELS[pkg.group] || pkg.group}
                          </span>
                          {st === 'EXPIRING_SOON' && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                              🟡 Sắp hết hạn
                            </span>
                          )}
                          {st === 'EXPIRED' && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-700 text-white text-[11px] font-bold">
                              ⚫ Hết hiệu lực
                            </span>
                          )}
                        </div>
                        <h2 className="font-extrabold text-base text-slate-900">{pkg.name}</h2>
                        {pkg.docRef && <div className="text-xs text-slate-500">CV: {pkg.docRef}</div>}
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingPkg(pkg)}
                            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                            title="Sửa gói"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(pkg.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600"
                            title="Xóa gói"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Các mức lãi suất ưu đãi */}
                    <div className="flex flex-wrap gap-2 py-1">
                      {pkg.tiers.map((tier) => {
                        const isSel = tier.id === chosenTier?.id;
                        const subLabel =
                          formatMinTermLabel(tier.minTermMonths, true) || tier.note || '';
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() =>
                              setSelectedTierByPkg({ ...selectedTierByPkg, [pkg.id]: tier.id })
                            }
                            className={`px-3.5 py-2 rounded-2xl text-left flex flex-col items-start tabular-nums ${
                              isSel ? 'glass-pill-active' : 'glass-pill'
                            }`}
                          >
                            <span className="text-xs font-extrabold">
                              {tier.label
                                ? `${tier.label}: ${formatRateVN(tier.rate)}%/năm`
                                : `${tier.months}T: ${formatRateVN(tier.rate)}%/năm`}
                            </span>
                            {subLabel && (
                              <span
                                className={`text-[10px] font-semibold leading-tight mt-0.5 ${
                                  isSel ? 'text-amber-100' : 'text-slate-500'
                                }`}
                              >
                                {subLabel}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-xs text-slate-700 space-y-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                      <div>
                        <b>Sau ưu đãi:</b> {formatRateVN(pkg.regularRate)}%/năm{' '}
                        {pkg.floatFormula ? `(${pkg.floatFormula})` : ''}
                      </div>
                      <div>
                        <b>Phí trả trước hạn:</b> {pkg.prepaymentFee}
                      </div>
                      {pkg.conditions && (
                        <div>
                          <b>Điều kiện:</b> {pkg.conditions}
                        </div>
                      )}
                      {pkg.validTo && (
                        <div>
                          <b>Hiệu lực đến:</b> {formatDateVN(pkg.validTo)}
                        </div>
                      )}
                    </div>

                    {pkg.internalNote?.trim() && (
                      <div className="bg-amber-50/90 border border-dashed border-amber-300/90 rounded-2xl p-3 space-y-1 text-xs text-amber-950">
                        <div className="flex items-center gap-1.5 font-extrabold text-[11px] uppercase tracking-wide text-amber-900">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>Ghi chú nội bộ CBTD (không copy Zalo)</span>
                        </div>
                        <div className="whitespace-pre-line leading-relaxed text-[11.5px]">
                          {pkg.internalNote}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (chosenTier) {
                          onApplyToPlanner(
                            chosenTier.rate,
                            chosenTier.months,
                            pkg.regularRate,
                            chosenTier.minTermMonths
                          );
                        }
                      }}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#8B1D3B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Calculator className="w-4 h-4" />
                      Tính ở Nút 1
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(pkg)}
                      className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-sky-700 flex items-center gap-1"
                    >
                      {copiedId === pkg.id ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      Copy Zalo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </>
        )}
      </main>

      {/* Modal Thêm / Sửa gói ưu đãi */}
      {!readOnly && editingPkg && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
          <div className="w-full max-w-lg max-h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#8B1D3B] text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Thông tin Gói vay ưu đãi</h3>
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="p-1.5 rounded-full bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Tên gói vay</label>
                <input
                  type="text"
                  value={editingPkg.name}
                  onChange={(e) => setEditingPkg({ ...editingPkg, name: e.target.value })}
                  placeholder="VD: Gói ưu đãi Mua nhà 2026..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Nhóm gói</label>
                  <select
                    value={editingPkg.group}
                    onChange={(e) =>
                      setEditingPkg({ ...editingPkg, group: e.target.value as PromoGroup })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                  >
                    {(Object.keys(PROMO_GROUP_LABELS) as PromoGroup[]).map((g) => (
                      <option key={g} value={g}>
                        {PROMO_GROUP_LABELS[g]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Số công văn</label>
                  <input
                    type="text"
                    value={editingPkg.docRef}
                    onChange={(e) => setEditingPkg({ ...editingPkg, docRef: e.target.value })}
                    placeholder="CV số..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>
              </div>

              {/* Bậc lãi suất */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-600">Các mức ưu đãi</label>
                  <button
                    type="button"
                    onClick={() => {
                      const nextTier: PromoRateTier = {
                        id: `t_${Date.now()}`,
                        months: 12,
                        rate: 7.0,
                      };
                      setEditingPkg({ ...editingPkg, tiers: [...editingPkg.tiers, nextTier] });
                    }}
                    className="text-xs font-bold text-[#8B1D3B]"
                  >
                    + Thêm mức
                  </button>
                </div>
                {editingPkg.tiers.map((t) => (
                  <div key={t.id} className="grid grid-cols-12 gap-2 items-end bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                    <div className="col-span-4">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Cố định (tháng)
                      </label>
                      <input
                        type="number"
                        value={t.months}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            tiers: editingPkg.tiers.map((x) =>
                              x.id === t.id ? { ...x, months: Number(e.target.value) || 0 } : x
                            ),
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-base"
                        placeholder="Tháng"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        LS (%/năm)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={t.rate}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            tiers: editingPkg.tiers.map((x) =>
                              x.id === t.id ? { ...x, rate: Number(e.target.value) || 0 } : x
                            ),
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-base"
                        placeholder="%"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Vay tối thiểu (T)
                      </label>
                      <input
                        type="number"
                        value={t.minTermMonths ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const val = raw === '' ? undefined : Number(raw) || 0;
                          setEditingPkg({
                            ...editingPkg,
                            tiers: editingPkg.tiers.map((x) =>
                              x.id === t.id ? { ...x, minTermMonths: val } : x
                            ),
                          });
                        }}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-base"
                        placeholder="VD: 36"
                      />
                    </div>
                    <div className="col-span-1 flex justify-end pb-1.5">
                      {editingPkg.tiers.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingPkg({
                              ...editingPkg,
                              tiers: editingPkg.tiers.filter((x) => x.id !== t.id),
                            })
                          }
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    LS thả nổi dự kiến (%/năm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingPkg.regularRate}
                    onChange={(e) =>
                      setEditingPkg({ ...editingPkg, regularRate: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Hiệu lực đến ngày
                  </label>
                  <input
                    type="date"
                    value={editingPkg.validTo}
                    onChange={(e) => setEditingPkg({ ...editingPkg, validTo: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Công thức / quy định sau ưu đãi
                </label>
                <input
                  type="text"
                  value={editingPkg.floatFormula}
                  onChange={(e) => setEditingPkg({ ...editingPkg, floatFormula: e.target.value })}
                  placeholder="VD: Điều chỉnh theo sàn LS trung dài hạn VND thông thường"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Phí trả nợ trước hạn
                </label>
                <input
                  type="text"
                  value={editingPkg.prepaymentFee}
                  onChange={(e) => setEditingPkg({ ...editingPkg, prepaymentFee: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Điều kiện áp dụng (gửi khách Zalo)
                </label>
                <textarea
                  rows={3}
                  value={editingPkg.conditions}
                  onChange={(e) => setEditingPkg({ ...editingPkg, conditions: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>

              <div className="bg-amber-50/80 border border-dashed border-amber-300 rounded-2xl p-3">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 mb-1">
                  <Lock className="w-3.5 h-3.5" />
                  Ghi chú nội bộ CBTD (KHÔNG copy khi gửi Zalo)
                </label>
                <textarea
                  rows={4}
                  value={editingPkg.internalNote ?? ''}
                  onChange={(e) => setEditingPkg({ ...editingPkg, internalNote: e.target.value })}
                  placeholder="Mã SP IPCAS, NIM/FTP, xếp hạng tín dụng nội bộ, mã ngành loại trừ..."
                  className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-base"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveForm}
                className="px-5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold"
              >
                Lưu gói
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
