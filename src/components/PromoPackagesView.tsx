import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Check,
  Copy,
  Edit3,
  Percent,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PromoGroup, PromoPackage, PromoRateTier } from '../types/workflow';
import {
  buildPromoZaloText,
  classifyPackageStatus,
  PROMO_GROUP_LABELS,
} from '../utils/workflowEngine';
import { formatDateVN, removeDiacritics } from '../utils/vn';

interface PromoPackagesViewProps {
  packages: PromoPackage[];
  onSavePackages: (next: PromoPackage[]) => Promise<void>;
  onApplyToPlanner: (promoRate: number, promoMonths: number, regularRate: number) => void;
  todayISO: string;
  onBack: () => void;
  onOpenAi: () => void;
}

const EMPTY_FORM = (): PromoPackage => ({
  id: `promo_${Date.now()}`,
  name: '',
  group: 'TRUNG_DAI_HAN_BDS',
  docRef: '',
  tiers: [{ id: `t_${Date.now()}`, months: 12, rate: 6.5, note: '12 tháng đầu' }],
  regularRate: 9.5,
  floatFormula: 'LS tiết kiệm 12T + biên độ 3.5%',
  prepaymentFee: 'Năm 1-2: 1.5% • Năm 3-4: 1.0% • Từ năm 5: 0%',
  conditions: '',
  validFrom: '',
  validTo: '',
  updatedAt: new Date().toISOString(),
});

export function PromoPackagesView({
  packages,
  onSavePackages,
  onApplyToPlanner,
  todayISO,
  onBack,
  onOpenAi,
}: PromoPackagesViewProps) {
  const [groupFilter, setGroupFilter] = useState<'ALL' | PromoGroup>('ALL');
  const [search, setSearch] = useState('');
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
      return removeDiacritics(`${p.name} ${p.docRef} ${p.conditions} ${p.prepaymentFee}`).includes(
        qNorm
      );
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
    const cleanTiers = editingPkg.tiers.filter((t) => t.months > 0 && t.rate > 0);
    if (cleanTiers.length === 0) {
      showToast('Cần ít nhất 1 mức lãi suất ưu đãi.');
      return;
    }
    const nextItem: PromoPackage = {
      ...editingPkg,
      name: editingPkg.name.trim(),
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
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col safe-bottom">
      <header className="sticky top-0 z-30 bg-[#8B1D3B] text-white px-3 md:px-5 py-3 safe-top shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/15 active:bg-white/25 text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <Percent className="w-4 h-4 text-amber-300 hidden sm:inline" />
              6. Gói vay ưu đãi
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditingPkg(EMPTY_FORM())}
              className="px-3 py-2 rounded-xl bg-white text-[#8B1D3B] text-xs font-extrabold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Thêm gói
            </button>
            <button
              type="button"
              onClick={onOpenAi}
              className="px-2.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1"
            >
              <Sparkles className="w-4 h-4" />
              <span>Hỏi AI</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-5 py-4 space-y-4">
        {/* Tìm kiếm & Lọc nhóm */}
        <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên gói, công văn, điều kiện, phí trả trước..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${
                groupFilter === 'ALL' ? 'bg-[#8B1D3B] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Tất cả ({packages.length})
            </button>
            {(Object.keys(PROMO_GROUP_LABELS) as PromoGroup[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold ${
                  groupFilter === g ? 'bg-[#8B1D3B] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {PROMO_GROUP_LABELS[g]}
              </button>
            ))}
          </div>
        </section>

        {/* Danh sách Flashcard */}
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
                          {PROMO_GROUP_LABELS[pkg.group]}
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
                  </div>

                  {/* Các mức lãi suất ưu đãi */}
                  <div className="flex flex-wrap gap-1.5">
                    {pkg.tiers.map((tier) => {
                      const isSel = tier.id === chosenTier?.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() =>
                            setSelectedTierByPkg({ ...selectedTierByPkg, [pkg.id]: tier.id })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border tabular-nums ${
                            isSel
                              ? 'bg-[#8B1D3B] border-[#8B1D3B] text-white'
                              : 'bg-rose-50 border-rose-200 text-[#8B1D3B]'
                          }`}
                        >
                          {tier.months}T: {tier.rate}%/năm
                        </button>
                      );
                    })}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <div>
                      <b>Sau ưu đãi:</b> {pkg.regularRate}%/năm{' '}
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
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (chosenTier) {
                        onApplyToPlanner(chosenTier.rate, chosenTier.months, pkg.regularRate);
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
      </main>

      {/* Modal Thêm / Sửa gói ưu đãi */}
      {editingPkg && (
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
                  <div key={t.id} className="flex items-center gap-2">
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
                      className="w-24 px-2.5 py-2 rounded-xl border border-slate-300 text-base"
                      placeholder="Tháng"
                    />
                    <span className="text-xs text-slate-500">tháng:</span>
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
                      className="w-24 px-2.5 py-2 rounded-xl border border-slate-300 text-base"
                      placeholder="%"
                    />
                    <span className="text-xs text-slate-500">%/năm</span>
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
                  Điều kiện áp dụng
                </label>
                <textarea
                  rows={2}
                  value={editingPkg.conditions}
                  onChange={(e) => setEditingPkg({ ...editingPkg, conditions: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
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
