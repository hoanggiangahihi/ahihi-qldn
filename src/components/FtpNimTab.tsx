import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Edit3,
  FolderOpen,
  Info,
  Lock,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { RepaymentMethod } from '../types/planner';
import type { PolicyCategory, PolicyRuleItem } from '../types/policy';
import { getContextualFtpNotes } from '../utils/policyEngine';
import type {
  CreditRatingBand,
  FtpConfig,
  FtpPricingInput,
  FtpPricingScenario,
  RateCustomerSegment,
} from '../types/rates';
import type { PromoPackage } from '../types/workflow';
import {
  calculateFtpPricing,
  calculateNim,
  CREDIT_RATING_EL_MAP,
  createDefaultFtpPricingInput,
  resolveFtpSellRowByTerm,
} from '../utils/ratesEngine';
import { formatDateVN } from '../utils/vn';
import { formatRateVN } from '../utils/workflowEngine';

interface FtpNimTabProps {
  readOnly?: boolean;
  config: FtpConfig;
  onSave: (next: FtpConfig) => Promise<void>;
  packages?: PromoPackage[];
  scenarios?: FtpPricingScenario[];
  onSaveScenarios?: (next: FtpPricingScenario[]) => Promise<void>;
  onApplyToPlanner?: (
    promoRate: number,
    promoMonths: number,
    regularRate: number,
    minTermMonths?: number,
    extra?: { loanAmount?: number; termMonths?: number; repaymentMethod?: RepaymentMethod }
  ) => void;
  policyRules?: PolicyRuleItem[];
  onOpenPolicyLibrary?: (cat?: PolicyCategory) => void;
  onToast: (msg: string) => void;
}

const SEGMENT_LABELS: Record<RateCustomerSegment | 'CHUNG', string> = {
  CA_NHAN: 'Cá nhân',
  TO_CHUC: 'Tổ chức',
  CHUNG: 'Chung',
};

const REPAYMENT_LABELS: Record<RepaymentMethod, string> = {
  REDUCING_AGRI: 'Gốc đều, lãi giảm dần',
  ANNUITY: 'Gốc + lãi đều (Niên kim)',
  INTEREST_ONLY: 'Trả lãi hàng tháng, gốc cuối kỳ',
};

function formatMillionVN(vnd: number): string {
  const tr = vnd / 1_000_000;
  return tr.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function FtpNimTab({
  readOnly = false,
  config,
  onSave,
  packages = [],
  scenarios = [],
  onSaveScenarios,
  onApplyToPlanner,
  policyRules = [],
  onOpenPolicyLibrary,
  onToast,
}: FtpNimTabProps) {
  const [subView, setSubView] = useState<'PRICING' | 'QUICK_NIM' | 'TABLE'>('PRICING');
  const [ftpPolicyOpen, setFtpPolicyOpen] = useState(true);

  // --- State cho Định giá & Tối ưu LS ---
  const [pricingInput, setPricingInput] = useState<FtpPricingInput>(() =>
    createDefaultFtpPricingInput(config)
  );
  const [costPanelOpen, setCostPanelOpen] = useState(false);
  const [scenarioName, setScenarioName] = useState('');

  // --- State cho Tính nhanh NIM ---
  const [nimMode, setNimMode] = useState<'CHO_VAY' | 'HUY_DONG'>('CHO_VAY');
  const [nimSegment, setNimSegment] = useState<RateCustomerSegment>('CA_NHAN');
  const [selectedSellId, setSelectedSellId] = useState<string>('ftp_dn7');
  const [selectedBuyId, setSelectedBuyId] = useState<string>('ftp_nv9');
  const [offeredRateInput, setOfferedRateInput] = useState<string>('8.5');

  // --- State cho Bảng FTP ---
  const [tableMode, setTableMode] = useState<'SELL' | 'BUY'>('SELL');
  const [tableSegFilter, setTableSegFilter] = useState<'ALL' | RateCustomerSegment | 'CHUNG'>(
    'ALL'
  );
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FtpConfig>(config);

  const activeConfig = editing ? draft : config;

  const pricingResult = useMemo(() => calculateFtpPricing(pricingInput), [pricingInput]);

  const ftpContextualNotes = useMemo(
    () =>
      getContextualFtpNotes(
        policyRules,
        pricingInput.promoRate,
        pricingInput.ftpBaseRate,
        pricingResult.expectedNetNim
      ),
    [policyRules, pricingInput.promoRate, pricingInput.ftpBaseRate, pricingResult.expectedNetNim]
  );

  const activeFtpSellRow = useMemo(
    () =>
      activeConfig.sellRows.find((r) => r.id === pricingInput.ftpRowId) ||
      resolveFtpSellRowByTerm(activeConfig, pricingInput.segment, pricingInput.termMonths),
    [activeConfig, pricingInput.ftpRowId, pricingInput.segment, pricingInput.termMonths]
  );

  const handleSegmentOrTermChange = (
    nextSegment: RateCustomerSegment,
    nextTermMonths: number
  ) => {
    const matched = resolveFtpSellRowByTerm(activeConfig, nextSegment, nextTermMonths);
    setPricingInput((prev) => ({
      ...prev,
      segment: nextSegment,
      termMonths: nextTermMonths,
      ftpRowId: matched?.id || prev.ftpRowId,
      ftpBaseRate: prev.ftpOverride ? prev.ftpBaseRate : (matched?.rate ?? prev.ftpBaseRate),
    }));
  };

  const handleSelectPackage = (pkgId: string) => {
    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) {
      setPricingInput((prev) => ({ ...prev, packageId: undefined }));
      return;
    }
    const firstTier = pkg.tiers[0];
    const nextTerm =
      firstTier?.minTermMonths && pricingInput.termMonths < firstTier.minTermMonths
        ? firstTier.minTermMonths
        : pricingInput.termMonths;
    const matched = resolveFtpSellRowByTerm(activeConfig, pricingInput.segment, nextTerm);
    const nextPromoRate = firstTier?.rate ?? pricingInput.promoRate;
    const nextPromoMonths = firstTier?.months ?? pricingInput.promoMonths;

    setPricingInput((prev) => ({
      ...prev,
      packageId: pkg.id,
      termMonths: nextTerm,
      promoMonths: nextPromoMonths,
      promoRate: nextPromoRate,
      floorRate: nextPromoRate,
      regularRate: pkg.regularRate || prev.regularRate,
      ftpRowId: matched?.id || prev.ftpRowId,
      ftpBaseRate: prev.ftpOverride ? prev.ftpBaseRate : (matched?.rate ?? prev.ftpBaseRate),
    }));
    onToast(`Đã nạp tham số gói "${pkg.name}".`);
  };

  const handleSelectFtpSellRow = (rowId: string) => {
    const row = activeConfig.sellRows.find((r) => r.id === rowId);
    if (!row) return;
    setPricingInput((prev) => ({
      ...prev,
      ftpRowId: row.id,
      ftpBaseRate: row.rate,
      ftpOverride: false,
    }));
  };

  const handleSelectRatingBand = (band: CreditRatingBand) => {
    if (band === 'CUSTOM') {
      setPricingInput((prev) => ({ ...prev, ratingBand: 'CUSTOM' }));
      return;
    }
    setPricingInput((prev) => ({
      ...prev,
      ratingBand: band,
      elRate: CREDIT_RATING_EL_MAP[band].elRate,
    }));
  };

  const handleSaveScenario = async () => {
    if (readOnly || !onSaveScenarios) return;
    const cleanName = scenarioName.trim();
    if (!cleanName) {
      onToast('Vui lòng nhập tên kịch bản trước khi lưu.');
      return;
    }
    const now = new Date().toISOString();
    const nextScenario: FtpPricingScenario = {
      id: `ftp_sc_${Date.now()}`,
      name: cleanName,
      input: pricingInput,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveScenarios([nextScenario, ...scenarios]);
    setScenarioName('');
    onToast(`Đã lưu kịch bản "${cleanName}".`);
  };

  const handleLoadScenario = (sc: FtpPricingScenario) => {
    setPricingInput(sc.input);
    onToast(`Đã nạp kịch bản "${sc.name}".`);
  };

  const handleDeleteScenario = async (id: string) => {
    if (readOnly || !onSaveScenarios) return;
    await onSaveScenarios(scenarios.filter((s) => s.id !== id));
    onToast('Đã xóa kịch bản.');
  };

  // --- Logic Tính nhanh NIM ---
  const nimOptions = useMemo(() => {
    if (nimMode === 'CHO_VAY') {
      return activeConfig.sellRows.filter(
        (r) => r.segment === nimSegment || r.segment === 'CHUNG'
      );
    }
    return activeConfig.buyRows.filter(
      (r) => r.segment === nimSegment || r.segment === 'CHUNG'
    );
  }, [activeConfig, nimMode, nimSegment]);

  const activeRowId = useMemo(() => {
    const preferred = nimMode === 'CHO_VAY' ? selectedSellId : selectedBuyId;
    if (nimOptions.some((o) => o.id === preferred)) return preferred;
    return nimOptions[0]?.id || '';
  }, [nimMode, nimOptions, selectedBuyId, selectedSellId]);

  const nimResult = useMemo(() => {
    const parsedRate = Number(offeredRateInput.replace(',', '.')) || 0;
    return calculateNim({
      mode: nimMode,
      rowId: activeRowId,
      offeredRate: parsedRate,
      ftpConfig: activeConfig,
    });
  }, [activeConfig, activeRowId, nimMode, offeredRateInput]);

  const filteredSellRows = useMemo(
    () =>
      activeConfig.sellRows.filter(
        (r) => tableSegFilter === 'ALL' || r.segment === tableSegFilter
      ),
    [activeConfig.sellRows, tableSegFilter]
  );

  const filteredBuyRows = useMemo(
    () =>
      activeConfig.buyRows.filter(
        (r) => tableSegFilter === 'ALL' || r.segment === tableSegFilter
      ),
    [activeConfig.buyRows, tableSegFilter]
  );

  const handleSwitchNimMode = (nextMode: 'CHO_VAY' | 'HUY_DONG') => {
    setNimMode(nextMode);
    setOfferedRateInput(nextMode === 'CHO_VAY' ? '8.5' : '4.7');
  };

  const startEdit = () => {
    setDraft(JSON.parse(JSON.stringify(config)) as FtpConfig);
    setEditing(true);
  };

  const handleSave = async () => {
    const next: FtpConfig = {
      ...draft,
      docRef: draft.docRef.trim(),
      isDraftOldData: false,
      updatedAt: new Date().toISOString(),
    };
    await onSave(next);
    setEditing(false);
    onToast('Đã lưu bảng giá vốn FTP.');
  };

  const selectedPkg = packages.find((p) => p.id === pricingInput.packageId);

  return (
    <div className="space-y-3.5">
      {/* Banner 100% nội bộ CBTD */}
      <div className="bg-amber-50/90 border border-dashed border-amber-300 rounded-2xl p-3 space-y-1 text-xs text-amber-950">
        <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide text-amber-900 text-[11px]">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Khu vực 100% nội bộ CBTD — Tuyệt đối không gửi khách</span>
        </div>
        <div>
          CV: <b>{activeConfig.docRef || 'Chưa nhập'}</b>
          {activeConfig.effectiveDate ? ` • Hiệu lực: ${formatDateVN(activeConfig.effectiveDate)}` : ''}
          {activeConfig.isDraftOldData && (
            <span className="ml-1.5 inline-block px-2 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10px] font-bold">
              ⏳ Dữ liệu cũ — cần cập nhật
            </span>
          )}
        </div>
      </div>

      {/* Thanh chuyển 3 phân khu con */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
        <button
          type="button"
          onClick={() => setSubView('PRICING')}
          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
            subView === 'PRICING'
              ? 'bg-[#8B1D3B] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Định giá & Tối ưu LS
        </button>
        <button
          type="button"
          onClick={() => setSubView('QUICK_NIM')}
          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
            subView === 'QUICK_NIM'
              ? 'bg-[#8B1D3B] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          Tính nhanh NIM
        </button>
        <button
          type="button"
          onClick={() => setSubView('TABLE')}
          className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
            subView === 'TABLE'
              ? 'bg-[#8B1D3B] text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          Bảng FTP
        </button>
      </div>

      {/* PHÂN KHU 1: ĐỊNH GIÁ & TỐI ƯU LÃI SUẤT */}
      {subView === 'PRICING' && (
        <div className="space-y-3.5">
          {/* Nạp nhanh từ gói vay Mục 6 & Thông số khoản vay */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#8B1D3B]" />
                Thông số khoản vay & Gói tham chiếu
              </h2>
            </div>

            {packages.length > 0 && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nạp nhanh từ Thư viện gói vay (tùy chọn)
                </label>
                <select
                  value={pricingInput.packageId || ''}
                  onChange={(e) => handleSelectPackage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                >
                  <option value="">-- Nhập thủ công / Tùy chỉnh --</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.tiers[0] ? `${formatRateVN(p.tiers[0].rate)}%` : 'LSCV'})
                    </option>
                  ))}
                </select>
                {selectedPkg && selectedPkg.tiers.length > 1 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedPkg.tiers.map((tier) => (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => {
                          const nextTerm =
                            tier.minTermMonths && pricingInput.termMonths < tier.minTermMonths
                              ? tier.minTermMonths
                              : pricingInput.termMonths;
                          const matched = resolveFtpSellRowByTerm(
                            activeConfig,
                            pricingInput.segment,
                            nextTerm
                          );
                          setPricingInput((prev) => ({
                            ...prev,
                            termMonths: nextTerm,
                            promoMonths: tier.months,
                            promoRate: tier.rate,
                            floorRate: tier.rate,
                            ftpRowId: matched?.id || prev.ftpRowId,
                            ftpBaseRate: prev.ftpOverride
                              ? prev.ftpBaseRate
                              : (matched?.rate ?? prev.ftpBaseRate),
                          }));
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          pricingInput.promoMonths === tier.months &&
                          pricingInput.promoRate === tier.rate
                            ? 'bg-[#8B1D3B] text-white border-[#8B1D3B]'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {tier.label || `${tier.months}T`}: {formatRateVN(tier.rate)}%
                        {tier.minTermMonths ? ` (≥${tier.minTermMonths}T)` : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Đối tượng
                </label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleSegmentOrTermChange('CA_NHAN', pricingInput.termMonths)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      pricingInput.segment === 'CA_NHAN'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Cá nhân
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSegmentOrTermChange('TO_CHUC', pricingInput.termMonths)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      pricingInput.segment === 'TO_CHUC'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Tổ chức
                  </button>
                </div>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Số tiền giải ngân (triệu VNĐ)
                </label>
                <input
                  type="number"
                  min={10}
                  step={50}
                  value={Math.round(pricingInput.loanAmount / 1_000_000)}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      loanAmount: Math.max(0, Number(e.target.value) || 0) * 1_000_000,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Kỳ hạn vay (tháng)
                </label>
                <input
                  type="number"
                  min={1}
                  max={360}
                  value={pricingInput.termMonths}
                  onChange={(e) =>
                    handleSegmentOrTermChange(
                      pricingInput.segment,
                      Math.max(1, Math.round(Number(e.target.value) || 1))
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Thời gian ƯĐ (tháng)
                </label>
                <input
                  type="number"
                  min={0}
                  max={pricingInput.termMonths}
                  value={pricingInput.promoMonths}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      promoMonths: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  LS dự kiến (%)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={pricingInput.promoRate}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      promoRate: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  LS sàn gói (%)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={pricingInput.floorRate}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      floorRate: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  LS sau ƯĐ (%)
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={pricingInput.regularRate}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      regularRate: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                />
              </div>

              <div className="sm:col-span-12">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Phương thức trả nợ
                </label>
                <select
                  value={pricingInput.repaymentMethod}
                  onChange={(e) =>
                    setPricingInput((prev) => ({
                      ...prev,
                      repaymentMethod: e.target.value as RepaymentMethod,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                >
                  {(Object.keys(REPAYMENT_LABELS) as RepaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {REPAYMENT_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Khối 2: Cấu trúc FTP, Chi phí & Mục tiêu (có thể thu gọn) */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
            <button
              type="button"
              onClick={() => setCostPanelOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <div>
                <div className="font-extrabold text-sm text-slate-900">
                  Cấu trúc FTP, Chi phí & Mục tiêu NIM
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  FTP {formatRateVN(pricingInput.ftpBaseRate)}% + LP{' '}
                  {formatRateVN(pricingInput.liquidityPremium)}% | CIR{' '}
                  {formatRateVN(pricingInput.cirRate)}% | EL {formatRateVN(pricingInput.elRate)}% |
                  Mục tiêu +{formatRateVN(pricingInput.targetNetNim)}%
                </div>
              </div>
              <span className="p-1.5 rounded-xl bg-slate-100 text-slate-600">
                {costPanelOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </span>
            </button>

            {costPanelOpen && (
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Mã FTP Bán vốn (tự khớp kỳ hạn)
                  </label>
                  <select
                    value={activeFtpSellRow?.id || pricingInput.ftpRowId}
                    onChange={(e) => handleSelectFtpSellRow(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                  >
                    {activeConfig.sellRows.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} • {r.termLabel} ({SEGMENT_LABELS[r.segment]}) —{' '}
                        {formatRateVN(r.rate)}%
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    FTP cơ sở (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.ftpBaseRate}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        ftpBaseRate: Number(e.target.value) || 0,
                        ftpOverride: true,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Phụ phí TL (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.liquidityPremium}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        liquidityPremium: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    XHTD nội bộ (Ước tính quản trị EL)
                  </label>
                  <select
                    value={pricingInput.ratingBand}
                    onChange={(e) => handleSelectRatingBand(e.target.value as CreditRatingBand)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                  >
                    {(
                      Object.keys(CREDIT_RATING_EL_MAP) as Array<
                        Exclude<CreditRatingBand, 'CUSTOM'>
                      >
                    ).map((k) => (
                      <option key={k} value={k}>
                        {CREDIT_RATING_EL_MAP[k].label} ({formatRateVN(CREDIT_RATING_EL_MAP[k].elRate)}%)
                      </option>
                    ))}
                    <option value="CUSTOM">Tùy chỉnh EL riêng</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Dự phòng EL (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.elRate}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        ratingBand: 'CUSTOM',
                        elRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Chi phí vận hành CIR (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.cirRate}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        cirRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Phí ngoài lãi quy đổi (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.nonInterestFeeRate}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        nonInterestFeeRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    NIM ròng mục tiêu (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.targetNetNim}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        targetNetNim: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Trần cạnh tranh TT (%)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={pricingInput.marketCeilingRate}
                    onChange={(e) =>
                      setPricingInput((prev) => ({
                        ...prev,
                        marketCeilingRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Khối 3: Kết quả Định giá & Đề xuất LS Tối ưu */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-slate-900">
                Đề xuất Lãi suất Tối ưu & Lợi nhuận
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  pricingResult.status === 'GOOD'
                    ? 'bg-emerald-100 text-emerald-800'
                    : pricingResult.status === 'WARNING'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {pricingResult.status === 'GOOD'
                  ? 'Đạt mục tiêu NIM'
                  : pricingResult.status === 'WARNING'
                    ? 'Cần tối ưu thêm'
                    : 'Không đạt sàn / Âm NIM'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Tổng FTP</div>
                <div className="text-base font-extrabold text-slate-900">
                  {formatRateVN(pricingResult.totalFtp)}%
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  Hòa vốn (sau phí)
                </div>
                <div className="text-base font-extrabold text-slate-900">
                  {formatRateVN(pricingResult.breakEvenAfterFee)}%
                </div>
              </div>
              <div className="rounded-2xl bg-[#8B1D3B] text-white p-2.5 shadow-sm">
                <div className="text-[10px] font-bold text-rose-100 uppercase">
                  LS Tối ưu đề xuất
                </div>
                <div className="text-lg font-black">{formatRateVN(pricingResult.optimalRate)}%</div>
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50/70 border border-rose-200 px-3 py-2 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="font-bold">Khoảng đàm phán an toàn:</span>
              <span className="font-extrabold text-[#8B1D3B]">
                {formatRateVN(pricingResult.negotiationMin)}% –{' '}
                {formatRateVN(pricingResult.negotiationMax)}%/năm
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="rounded-2xl border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  NIM Gộp / Ròng kỳ đầu
                </div>
                <div className="mt-0.5 font-extrabold text-slate-900">
                  {pricingResult.expectedGrossNim >= 0 ? '+' : ''}
                  {formatRateVN(pricingResult.expectedGrossNim)}% /{' '}
                  <span
                    className={
                      pricingResult.expectedNetNim >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }
                  >
                    {pricingResult.expectedNetNim >= 0 ? '+' : ''}
                    {formatRateVN(pricingResult.expectedNetNim)}%
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  LN Ròng kỳ ƯĐ ({pricingInput.promoMonths}T)
                </div>
                <div className="mt-0.5 font-extrabold text-slate-900">
                  {formatMillionVN(pricingResult.promoNetProfit)} trđ
                </div>
                <div className="text-[10px] text-slate-500">
                  DN BQ: {formatMillionVN(pricingResult.promoAvgBalance)} trđ
                </div>
              </div>

              <div className="col-span-2 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold text-emerald-800 uppercase">
                    LN Ròng toàn kỳ ({pricingInput.termMonths}T)
                  </div>
                  <div className="text-[11px] text-emerald-900">
                    DN BQ: {formatMillionVN(pricingResult.fullTermAvgBalance)} trđ • NIM ròng BQ:{' '}
                    {pricingResult.fullTermNetNim >= 0 ? '+' : ''}
                    {formatRateVN(pricingResult.fullTermNetNim)}%
                  </div>
                </div>
                <div className="text-base font-black text-emerald-800 shrink-0">
                  {formatMillionVN(pricingResult.fullTermNetProfit)} trđ
                </div>
              </div>
            </div>

            {pricingResult.alerts.length > 0 && (
              <div className="space-y-1.5">
                {pricingResult.alerts.map((al, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-2 text-[11.5px] flex items-start gap-2 ${
                      al.level === 'ERROR'
                        ? 'bg-rose-50 border border-rose-200 text-rose-900'
                        : al.level === 'WARNING'
                          ? 'bg-amber-50 border border-amber-200 text-amber-900'
                          : 'bg-sky-50 border border-sky-200 text-sky-900'
                    }`}
                  >
                    {al.level === 'ERROR' ? (
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    ) : al.level === 'WARNING' ? (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    ) : (
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600" />
                    )}
                    <span>{al.text}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Hộp Lưu ý FTP & Tối ưu lợi nhuận (Nội bộ CBTD) */}
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setFtpPolicyOpen((v) => !v)}
                  className="flex items-center gap-1.5 text-left text-xs font-extrabold text-cyan-950"
                >
                  <Lock className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                  <span>Lưu ý FTP &amp; Tối ưu Lợi nhuận (Nội bộ CBTD)</span>
                  {ftpPolicyOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-cyan-700" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-cyan-700" />
                  )}
                </button>
                {onOpenPolicyLibrary && (
                  <button
                    type="button"
                    onClick={() => onOpenPolicyLibrary('FTP_LAI_SUAT')}
                    className="px-2.5 py-1 rounded-lg bg-cyan-700 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-cyan-800 shrink-0"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Tra Nút 8</span>
                  </button>
                )}
              </div>

              {ftpPolicyOpen && (
                <div className="space-y-1.5">
                  {ftpContextualNotes.map((n) => (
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
              )}
            </div>
          </section>

          {/* Khối 4: Bảng Độ nhạy 4 kịch bản */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <h3 className="font-extrabold text-sm text-slate-900">
              Bảng độ nhạy lãi suất (Năm 1)
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-xs tabular-nums">
                <thead className="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th className="text-left px-2.5 py-2">Kịch bản</th>
                    <th className="text-right px-2.5 py-2">LSCV</th>
                    <th className="text-right px-2.5 py-2">NIM Gộp</th>
                    <th className="text-right px-2.5 py-2">NIM Ròng</th>
                    <th className="text-right px-2.5 py-2">LN Năm 1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pricingResult.sensitivityRows.map((row) => (
                    <tr
                      key={row.key}
                      className={row.isOptimal ? 'bg-rose-50/70 font-bold' : ''}
                    >
                      <td className="px-2.5 py-2 text-slate-800">{row.label}</td>
                      <td className="px-2.5 py-2 text-right font-extrabold text-slate-900">
                        {formatRateVN(row.rate)}%
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {row.grossNim >= 0 ? '+' : ''}
                        {formatRateVN(row.grossNim)}%
                      </td>
                      <td
                        className={`px-2.5 py-2 text-right font-bold ${
                          row.netNim >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {row.netNim >= 0 ? '+' : ''}
                        {formatRateVN(row.netNim)}%
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-900">
                        {formatMillionVN(row.year1NetProfit)} trđ
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Khối 5: Góc nhìn khách hàng & Đẩy sang Nút 1 */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
            <h3 className="font-extrabold text-sm text-slate-900">
              Góc nhìn khách hàng & Tính phương án Nút 1
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Kỳ trả đầu</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatMillionVN(pricingResult.customerFirstMonthPayment)} trđ
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Sau ƯĐ</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatMillionVN(pricingResult.customerAfterPromoPayment)} trđ
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Tổng lãi</div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatMillionVN(pricingResult.customerTotalInterest)} trđ
                </div>
              </div>
            </div>

            {onApplyToPlanner && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onApplyToPlanner(
                      pricingResult.optimalRate,
                      pricingInput.promoMonths,
                      pricingInput.regularRate,
                      undefined,
                      {
                        loanAmount: pricingInput.loanAmount,
                        termMonths: pricingInput.termMonths,
                        repaymentMethod: pricingInput.repaymentMethod,
                      }
                    )
                  }
                  className="py-2.5 px-3 rounded-2xl bg-[#8B1D3B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Áp LS Tối ưu ({formatRateVN(pricingResult.optimalRate)}%) sang Nút 1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyToPlanner(
                      pricingInput.promoRate,
                      pricingInput.promoMonths,
                      pricingInput.regularRate,
                      undefined,
                      {
                        loanAmount: pricingInput.loanAmount,
                        termMonths: pricingInput.termMonths,
                        repaymentMethod: pricingInput.repaymentMethod,
                      }
                    )
                  }
                  className="py-2.5 px-3 rounded-2xl border border-slate-300 bg-white text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  Áp LS Dự kiến ({formatRateVN(pricingInput.promoRate)}%) sang Nút 1
                </button>
              </div>
            )}
          </section>

          {/* Khối 6: Kịch bản đã lưu (đồng bộ GAS) */}
          <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-sm text-slate-900">
                Kịch bản định giá đã lưu ({scenarios.length})
              </h3>
            </div>

            {!readOnly && onSaveScenarios && (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Tên kịch bản (VD: KH A - Gói 22289 18T)..."
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                />
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="shrink-0 px-3 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-extrabold flex items-center gap-1"
                >
                  <BookmarkPlus className="w-4 h-4" />
                  Lưu
                </button>
              </div>
            )}

            {scenarios.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-50 rounded-2xl p-3 text-center">
                Chưa có kịch bản định giá nào được lưu.
              </div>
            ) : (
              <div className="space-y-2">
                {scenarios.map((sc) => {
                  const scRes = calculateFtpPricing(sc.input);
                  return (
                    <div
                      key={sc.id}
                      className="rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2 bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs text-slate-900 truncate">
                          {sc.name}
                        </div>
                        <div className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                          {formatMillionVN(sc.input.loanAmount)} trđ • {sc.input.termMonths}T • LS
                          tối ưu <b>{formatRateVN(scRes.optimalRate)}%</b> •{' '}
                          {formatDateVN(sc.updatedAt.slice(0, 10))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadScenario(sc)}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 flex items-center gap-1"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          Nạp
                        </button>
                        {!readOnly && onSaveScenarios && (
                          <button
                            type="button"
                            onClick={() => handleDeleteScenario(sc.id)}
                            className="p-1.5 rounded-xl border border-rose-200 bg-white text-rose-600"
                            aria-label="Xóa kịch bản"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PHÂN KHU 2: TÍNH NHANH NIM */}
      {subView === 'QUICK_NIM' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-[#8B1D3B]" />
              Tính nhanh NIM
            </h2>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleSwitchNimMode('CHO_VAY')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  nimMode === 'CHO_VAY' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Cho vay (NIM.DN)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchNimMode('HUY_DONG')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  nimMode === 'HUY_DONG' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                Huy động (NIM.NV)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Đối tượng</label>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setNimSegment('CA_NHAN')}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    nimSegment === 'CA_NHAN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Cá nhân
                </button>
                <button
                  type="button"
                  onClick={() => setNimSegment('TO_CHUC')}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    nimSegment === 'TO_CHUC' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Tổ chức
                </button>
              </div>
            </div>

            <div className="sm:col-span-6">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {nimMode === 'CHO_VAY' ? 'Kỳ hạn & Mã FTP Bán' : 'Kỳ hạn & Mã FTP Mua'}
              </label>
              <select
                value={activeRowId}
                onChange={(e) =>
                  nimMode === 'CHO_VAY'
                    ? setSelectedSellId(e.target.value)
                    : setSelectedBuyId(e.target.value)
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
              >
                {nimOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.code} • {opt.termLabel} — {formatRateVN(opt.rate)}%/năm
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {nimMode === 'CHO_VAY' ? 'LSCV chào KH (%)' : 'LS huy động chào (%)'}
              </label>
              <input
                type="number"
                step="0.1"
                value={offeredRateInput}
                onChange={(e) => setOfferedRateInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
              />
            </div>
          </div>

          {nimResult && (
            <div
              className={`rounded-2xl p-3.5 border space-y-2 ${
                nimResult.status === 'GOOD'
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                  : nimResult.status === 'WARNING'
                    ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                    : 'bg-rose-50/90 border-rose-200 text-rose-950'
              }`}
            >
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="bg-white/80 rounded-xl p-2 border border-black/5">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">
                    FTP ({nimResult.ftpCode})
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {formatRateVN(nimResult.ftpRate)}%
                  </div>
                </div>
                <div className="bg-white/80 rounded-xl p-2 border border-black/5">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">LS chào KH</div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {formatRateVN(nimResult.offeredRate)}%
                  </div>
                </div>
                <div className="bg-white rounded-xl p-2 border border-black/10 shadow-sm">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">
                    {nimMode === 'CHO_VAY' ? 'NIM.DN' : 'NIM.NV'}
                  </div>
                  <div
                    className={`text-base font-black ${
                      nimResult.status === 'GOOD'
                        ? 'text-emerald-700'
                        : nimResult.status === 'WARNING'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {nimResult.nim > 0 ? '+' : ''}
                    {formatRateVN(nimResult.nim)}%
                  </div>
                </div>
              </div>

              <div className="text-xs font-extrabold">{nimResult.statusLabel}</div>
              {nimResult.hints.length > 0 && (
                <ul className="text-[11.5px] space-y-0.5 list-disc pl-4">
                  {nimResult.hints.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {/* PHÂN KHU 3: BẢNG TRA CỨU & SỬA NHANH GIÁ VỐN FTP */}
      {subView === 'TABLE' && (
        <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTableMode('SELL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  tableMode === 'SELL' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                FTP Bán vốn (Cho vay)
              </button>
              <button
                type="button"
                onClick={() => setTableMode('BUY')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  tableMode === 'BUY' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                FTP Mua vốn (Huy động)
              </button>
            </div>

            {!readOnly &&
              (!editing ? (
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Sửa bảng FTP
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Lưu
                  </button>
                </div>
              ))}
          </div>

          {tableMode === 'BUY' && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
              Bảng mua vốn NV1–NV13 đang giữ mốc 09/2024 — bấm Sửa bảng FTP để cập nhật khi có VB mới.
            </div>
          )}

          {editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Số công văn FTP hiện hành
                </label>
                <input
                  type="text"
                  value={draft.docRef}
                  onChange={(e) => setDraft({ ...draft, docRef: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Ngày hiệu lực
                </label>
                <input
                  type="date"
                  value={draft.effectiveDate}
                  onChange={(e) => setDraft({ ...draft, effectiveDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {(['ALL', 'CA_NHAN', 'TO_CHUC', 'CHUNG'] as const).map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => setTableSegFilter(seg)}
                className={`shrink-0 px-3 py-1 text-xs font-bold ${
                  tableSegFilter === seg ? 'glass-pill-active' : 'glass-pill'
                }`}
              >
                {seg === 'ALL' ? 'Tất cả' : SEGMENT_LABELS[seg]}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200">
            {tableMode === 'SELL' ? (
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th className="text-left px-2.5 py-2">Mã</th>
                    <th className="text-left px-2.5 py-2">Kỳ hạn & ĐT</th>
                    <th className="text-right px-2.5 py-2">FTP</th>
                    <th className="text-right px-2.5 py-2 hidden sm:table-cell">Kỳ ĐC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredSellRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-2.5 py-2 font-extrabold text-[#8B1D3B]">{row.code}</td>
                      <td className="px-2.5 py-2 text-slate-800">
                        <span className="font-semibold">{row.termLabel}</span>
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                          {SEGMENT_LABELS[row.segment]}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-extrabold text-slate-900">
                        {editing ? (
                          <input
                            type="number"
                            step="0.1"
                            value={row.rate}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                sellRows: draft.sellRows.map((r) =>
                                  r.id === row.id ? { ...r, rate: Number(e.target.value) || 0 } : r
                                ),
                              })
                            }
                            className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                          />
                        ) : (
                          `${formatRateVN(row.rate)}%`
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-500 hidden sm:table-cell">
                        {row.adjustCycle}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold">
                  <tr>
                    <th className="text-left px-2.5 py-2">Mã</th>
                    <th className="text-left px-2.5 py-2">Kỳ hạn & ĐT</th>
                    <th className="text-right px-2.5 py-2">FTP Mua</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredBuyRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-2.5 py-2 font-extrabold text-sky-800">{row.code}</td>
                      <td className="px-2.5 py-2 text-slate-800">
                        <span className="font-semibold">{row.termLabel}</span>
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                          {SEGMENT_LABELS[row.segment]}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-extrabold text-slate-900">
                        {editing ? (
                          <input
                            type="number"
                            step="0.1"
                            value={row.rate}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                buyRows: draft.buyRows.map((r) =>
                                  r.id === row.id ? { ...r, rate: Number(e.target.value) || 0 } : r
                                ),
                              })
                            }
                            className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                          />
                        ) : (
                          `${formatRateVN(row.rate)}%`
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {editing ? (
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Quy định kỳ điều chỉnh FTP
              </label>
              <textarea
                rows={2}
                value={draft.adjustRuleNote}
                onChange={(e) => setDraft({ ...draft, adjustRuleNote: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
              />
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-[11.5px] text-slate-700 leading-relaxed">
              {activeConfig.adjustRuleNote}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
