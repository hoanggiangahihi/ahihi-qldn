import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  ListChecks,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LoanCase, LoanCaseStatus } from '../types/workflow';
import {
  buildMissingDocsZaloText,
  computeCaseProgress,
  computeStepStatus,
  createDefault9Steps,
} from '../utils/workflowEngine';
import { formatMillionOrBillion, removeDiacritics } from '../utils/vn';

interface LoanPipelineViewProps {
  loanCases: LoanCase[];
  selectedCaseId: string | null;
  onSelectCaseId: (id: string | null) => void;
  onSaveCase: (c: LoanCase) => Promise<void>;
  onDeleteCase: (id: string) => Promise<void>;
  onOpenNotes: () => void;
  allowPushToPostLoan?: boolean;
  onPushToPostLoan: (c: LoanCase) => Promise<void>;
  onBack: () => void;
  onOpenAi: () => void;
}

export function LoanPipelineView({
  loanCases,
  selectedCaseId,
  onSelectCaseId,
  onSaveCase,
  onDeleteCase,
  onOpenNotes,
  allowPushToPostLoan = true,
  onPushToPostLoan,
  onBack,
  onOpenAi,
}: LoanPipelineViewProps) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | LoanCaseStatus>('ACTIVE');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAmount, setNewAmount] = useState('2000000000');

  const [expandedStep, setExpandedStep] = useState<number | null>(1);
  const [newSubItemText, setNewSubItemText] = useState('');
  const [copiedMissing, setCopiedMissing] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const activeCase = useMemo(
    () => loanCases.find((c) => c.id === selectedCaseId) || null,
    [loanCases, selectedCaseId]
  );

  const filteredCases = useMemo(() => {
    const q = removeDiacritics(search);
    return loanCases.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return removeDiacritics(`${c.customerName} ${c.phone}`).includes(q);
    });
  }, [loanCases, statusFilter, search]);

  const handleCreateNewCase = async () => {
    if (!newName.trim()) return;
    const item: LoanCase = {
      id: `case_${Date.now()}`,
      customerName: newName.trim(),
      phone: newPhone.trim(),
      loanAmount: Number(newAmount.replace(/\D/g, '')) || 1_000_000_000,
      termMonths: 120,
      promoRate: 7.0,
      promoMonths: 12,
      regularRate: 9.5,
      purpose: 'MUA_NHA_DAT',
      agreedTerms: {
        collateralDesc: '',
        packageName: '',
        feeAndInsurance: '',
        appointmentDate: '',
        missingDocsNote: '',
        extraNote: '',
      },
      steps: createDefault9Steps(),
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveCase(item);
    setShowNewModal(false);
    setNewName('');
    setNewPhone('');
    onSelectCaseId(item.id);
    setExpandedStep(1);
  };

  const toggleSubItem = async (stepNumber: number, itemId: string) => {
    if (!activeCase) return;
    const nextSteps = activeCase.steps.map((s) =>
      s.stepNumber === stepNumber
        ? {
            ...s,
            items: s.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)),
          }
        : s
    );
    await onSaveCase({ ...activeCase, steps: nextSteps, updatedAt: new Date().toISOString() });
  };

  const addSubItem = async (stepNumber: number) => {
    if (!activeCase || !newSubItemText.trim()) return;
    const nextSteps = activeCase.steps.map((s) =>
      s.stepNumber === stepNumber
        ? {
            ...s,
            items: [
              ...s.items,
              { id: `custom_${Date.now()}`, text: newSubItemText.trim(), done: false },
            ],
          }
        : s
    );
    await onSaveCase({ ...activeCase, steps: nextSteps, updatedAt: new Date().toISOString() });
    setNewSubItemText('');
  };

  const handleCopyMissingZalo = async () => {
    if (!activeCase) return;
    try {
      await navigator.clipboard.writeText(buildMissingDocsZaloText(activeCase));
      setCopiedMissing(true);
      setTimeout(() => setCopiedMissing(false), 1800);
      showToast('Đã copy danh sách giấy tờ còn thiếu gửi Zalo.');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      <header className="sticky top-0 z-30 glass-header-3d text-white px-3 md:px-5 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (activeCase ? onSelectCaseId(null) : onBack())}
              className="inline-flex items-center gap-1 px-2.5 py-2 glass-header-btn text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{activeCase ? 'Danh sách' : 'Trang chủ'}</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <ListChecks className="w-4 h-4 text-amber-300 hidden sm:inline" />
              3. Tiến độ cho vay (9 bước)
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            {!activeCase && (
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="px-3 py-2 glass-header-btn text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Hồ sơ mới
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
        {/* CHẾ ĐỘ DANH SÁCH HỒ SƠ */}
        {!activeCase && (
          <>
            <section className="glass-surface-card rounded-3xl p-3 space-y-1.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên khách hàng, SĐT..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200/80 bg-white/80 text-base focus:outline-none focus:bg-white focus:border-[#AE1C3F]"
                />
              </div>
              <div className="flex items-center gap-2 py-2 px-1">
                {(
                  [
                    ['ACTIVE', 'Đang làm'],
                    ['DISBURSED', 'Đã giải ngân'],
                    ['ALL', 'Tất cả'],
                  ] as Array<['ALL' | LoanCaseStatus, string]>
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-3.5 py-1.5 text-xs font-bold ${
                      statusFilter === key ? 'glass-pill-active' : 'glass-pill'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </section>

            {filteredCases.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-3">
                <div className="font-bold text-sm text-slate-800">
                  Chưa có hồ sơ nào trong danh sách
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#AE1C3F] text-white text-xs font-bold"
                >
                  + Tạo hồ sơ cho vay mới
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCases.map((c) => {
                  const prog = computeCaseProgress(c);
                  return (
                    <div
                      key={c.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCaseId(c.id);
                            setExpandedStep(1);
                          }}
                          className="flex-1 text-left"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                c.status === 'DISBURSED'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-indigo-100 text-indigo-800'
                              }`}
                            >
                              {c.status === 'DISBURSED' ? 'Đã giải ngân' : 'Đang xử lý'}
                            </span>
                            <span className="font-extrabold text-base text-slate-900">
                              {c.customerName}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-1 tabular-nums">
                            Vay <b>{formatMillionOrBillion(c.loanAmount)}</b> • Tiến độ:{' '}
                            <b>{prog.percent}%</b> ({prog.completedSteps}/9 bước xong)
                          </div>
                        </button>

                        <div className="flex items-center gap-1">
                          {c.phone && (
                            <a
                              href={`tel:${c.phone}`}
                              className="p-2 rounded-xl bg-emerald-50 text-emerald-700"
                            >
                              <Phone className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteCase(c.id)}
                            className="p-2 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Thanh tiến độ */}
                      <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#AE1C3F] transition-all"
                          style={{ width: `${prog.percent}%` }}
                        />
                      </div>

                      {prog.missingItems.length > 0 && c.status === 'ACTIVE' && (
                        <div className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl">
                          <b>Hồ sơ còn thiếu (B1):</b> {prog.missingItems.slice(0, 2).join(', ')}
                          {prog.missingItems.length > 2
                            ? ` (+${prog.missingItems.length - 2} mục)`
                            : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* CHẾ ĐỘ CHI TIẾT 9 BƯỚC CỦA 1 HỒ SƠ */}
        {activeCase && (
          <div className="space-y-3.5">
            {(() => {
              const prog = computeCaseProgress(activeCase);
              return (
                <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {activeCase.customerName}
                      </h2>
                      <div className="text-xs text-slate-600 tabular-nums">
                        Dự kiến vay <b>{formatMillionOrBillion(activeCase.loanAmount)}</b> •{' '}
                        {activeCase.termMonths}T • Hoàn thành{' '}
                        <b>
                          {prog.doneItems}/{prog.totalItems} mục ({prog.percent}%)
                        </b>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyMissingZalo}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-sky-700 flex items-center gap-1"
                      >
                        {copiedMissing ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Zalo giấy tờ thiếu
                      </button>
                      <button
                        type="button"
                        onClick={onOpenNotes}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Note đã chốt
                      </button>
                    </div>
                  </div>

                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${prog.percent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-slate-500">
                      Có thể tích làm dở nhiều bước song song, hệ thống tự lưu ngay.
                    </span>
                    {activeCase.status !== 'DISBURSED' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const updated: LoanCase = {
                            ...activeCase,
                            status: 'DISBURSED',
                            updatedAt: new Date().toISOString(),
                          };
                          await onSaveCase(updated);
                          if (allowPushToPostLoan) {
                            await onPushToPostLoan(updated);
                            showToast('Đã chốt Giải ngân & tạo nhắc việc ở Nút 5!');
                          } else {
                            showToast('Đã đánh dấu hồ sơ Đã giải ngân!');
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {allowPushToPostLoan
                          ? 'Hoàn tất Giải ngân → Đẩy Nút 5'
                          : 'Đánh dấu Đã giải ngân'}
                      </button>
                    ) : (
                      <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                        ✓ Đã giải ngân
                      </span>
                    )}
                  </div>
                </section>
              );
            })()}

            {/* Danh sách 9 bước đúng thứ tự 5 -> 2 -> 1 -> 3 -> 4 -> 6 -> 7 -> 8 -> 9 */}
            <div className="space-y-2.5">
              {activeCase.steps.map((step) => {
                const st = computeStepStatus(step);
                const isOpen = expandedStep === step.stepNumber;
                const badge =
                  st.state === 'DONE'
                    ? { cls: 'bg-emerald-600 text-white', txt: `🟢 ${st.doneCount}/${st.totalCount}` }
                    : st.state === 'IN_PROGRESS'
                      ? { cls: 'bg-amber-400 text-slate-950', txt: `🟡 ${st.doneCount}/${st.totalCount}` }
                      : { cls: 'bg-slate-200 text-slate-700', txt: `⚪ 0/${st.totalCount}` };

                return (
                  <div
                    key={step.stepNumber}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedStep(isOpen ? null : step.stepNumber)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-[#AE1C3F] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                          {step.stepNumber}
                        </span>
                        <span className="font-bold text-sm text-slate-900">{step.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                          {badge.txt}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-slate-400" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-100 space-y-2.5">
                        {step.items.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => toggleSubItem(step.stepNumber, it.id)}
                            className={`w-full text-left p-2.5 rounded-xl border flex items-start gap-2.5 transition-colors ${
                              it.done
                                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                : 'bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                it.done ? 'text-emerald-600' : 'text-slate-300'
                              }`}
                            />
                            <span className={`text-xs md:text-sm ${it.done ? 'line-through opacity-75' : 'font-medium'}`}>
                              {it.text}
                            </span>
                          </button>
                        ))}

                        {/* Thêm mục con riêng */}
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={newSubItemText}
                            onChange={(e) => setNewSubItemText(e.target.value)}
                            placeholder="Thêm giấy tờ / đầu việc riêng ở bước này..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-base"
                          />
                          <button
                            type="button"
                            onClick={() => addSubItem(step.stepNumber)}
                            className="px-3 py-2 rounded-xl bg-[#AE1C3F] text-white text-xs font-bold"
                          >
                            + Thêm
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Modal tạo hồ sơ mới */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 space-y-3 shadow-2xl">
            <h3 className="font-extrabold text-base text-[#AE1C3F]">Tạo Hồ sơ cho vay mới</h3>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên khách hàng..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base"
            />
            <input
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Số điện thoại..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base"
            />
            <input
              type="text"
              inputMode="numeric"
              value={Number(newAmount.replace(/\D/g, '') || 0).toLocaleString('vi-VN')}
              onChange={(e) => setNewAmount(e.target.value.replace(/\D/g, ''))}
              placeholder="Số tiền dự kiến vay (VNĐ)"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-base font-bold"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateNewCase}
                className="px-5 py-2 rounded-xl bg-[#AE1C3F] text-white text-xs font-bold"
              >
                Tạo hồ sơ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
