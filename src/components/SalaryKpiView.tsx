import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LoanRecord } from '../types/loan';
import type { Check30Item, RevaluationItem } from '../utils/postLoanEngine';
import type { LoanCase } from '../types/workflow';
import type {
  MonthlyWorkTaskItem,
  SalaryKpiState,
  SalaryRoleKey,
} from '../types/salaryKpi';
import {
  applyWorkbenchAssignment,
  buildAutoTasksFromWork,
  buildSelfEvalPayload,
  computeIpcasKpiSnapshot,
  computeMonthlySalarySummary,
  createEmptyMonthState,
  DEFAULT_ROLE_WEIGHTS,
  getKvtForProfile,
  getSalaryCalendarAlert,
  SALARY_GLOSSARY_ITEMS,
  WORK_GROUP_OPTIONS,
} from '../utils/salaryKpiEngine';
import { formatVND } from '../utils/vn';

interface SalaryKpiViewProps {
  state: SalaryKpiState;
  onChangeState: (next: SalaryKpiState) => void;
  loans: LoanRecord[];
  check30List: Check30Item[];
  revalList: RevaluationItem[];
  loanCases: LoanCase[];
  todayISO: string;
  onBack: () => void;
}

type InnerTab = 'KPI' | 'TASKS' | 'SUBMIT';

export function SalaryKpiView({
  state,
  onChangeState,
  loans,
  check30List,
  revalList,
  loanCases,
  todayISO,
  onBack,
}: SalaryKpiViewProps) {
  const defaultYm = (todayISO || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const [month, setMonth] = useState(defaultYm);
  const [tab, setTab] = useState<InnerTab>('KPI');
  const [showGlossary, setShowGlossary] = useState(false);
  const [qualityBreakdown, setQualityBreakdown] = useState<string>('');
  const [toast, setToast] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDoc, setNewTaskDoc] = useState('');
  const [newTaskDue, setNewTaskDue] = useState(`${defaultYm}-25`);
  const [newTaskCx, setNewTaskCx] = useState<1 | 2 | 3 | 4 | 5>(3);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const monthState = state.months[month] || createEmptyMonthState(month);
  const summary = useMemo(
    () => computeMonthlySalarySummary(state.profile, monthState),
    [state.profile, monthState]
  );
  const alertInfo = useMemo(() => getSalaryCalendarAlert(todayISO), [todayISO]);

  const showMsg = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 2800);
  };

  const updateMonth = (updater: (ms: typeof monthState) => typeof monthState) => {
    const nextMs = updater(monthState);
    onChangeState({
      ...state,
      months: {
        ...state.months,
        [month]: nextMs,
      },
    });
  };

  const handlePullFromBtn4 = () => {
    if (!loans.length) {
      showMsg('Chưa có dữ liệu sao kê SK DN ở Nút 4.');
      return;
    }
    const snap = computeIpcasKpiSnapshot(loans);
    updateMonth((ms) => ({
      ...ms,
      kpis: ms.kpis.map((k) => {
        if (k.key === 'du_no') return { ...k, actual: snap.duNoTy };
        if (k.key === 'chat_luong_td' || k.key === 'no_xau') return { ...k, actual: snap.tyLeNoXauPct };
        if (k.key === 'phat_trien_kh_spdv') return { ...k, actual: snap.totalCustomersCount };
        return k;
      }),
    }));
    setQualityBreakdown(
      `Nợ xấu nội bảng: ${snap.tyLeNoXauPct}% (${snap.noXauTy} tỷ) • Nhóm 2: ${snap.tyLeNhom2Pct}% (${snap.noNhom2Ty} tỷ) • Nhóm 5: ${snap.tyLeNhom5Pct}% (${snap.noNhom5Ty} tỷ)`
    );
    showMsg(`Đã cập nhật từ Nút 4: Dư nợ ${snap.duNoTy} tỷ • Nợ xấu ${snap.tyLeNoXauPct}% • Nhóm 2: ${snap.tyLeNhom2Pct}%`);
  };

  const handlePullAutoTasks = () => {
    const additions = buildAutoTasksFromWork({
      month,
      check30List,
      revalList,
      loanCases,
      existingTasks: monthState.tasks,
    });
    if (!additions.length) {
      showMsg('Không có việc mới đến hạn từ Nút 3, 4, 5.');
      return;
    }
    updateMonth((ms) => ({ ...ms, tasks: [...additions, ...ms.tasks] }));
    showMsg(`Đã kéo ${additions.length} đầu việc bắt buộc vào kế hoạch tháng.`);
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    const item: MonthlyWorkTaskItem = {
      id: `tk_${Date.now()}`,
      title: newTaskTitle.trim(),
      docRef: newTaskDoc.trim() || undefined,
      complexity: newTaskCx,
      dueDate: newTaskDue || `${month}-25`,
      status: 'OPEN',
    };
    updateMonth((ms) => ({ ...ms, tasks: [item, ...ms.tasks] }));
    setNewTaskTitle('');
    setNewTaskDoc('');
    showMsg('Đã thêm đầu việc & sẵn sàng ghi minh chứng.');
  };

  const handleImportAssignment = async (file: File) => {
    try {
      const txt = await file.text();
      const { nextState, month: m } = applyWorkbenchAssignment(state, txt);
      onChangeState(nextState);
      setMonth(m);
      showMsg(`Đã nạp gói giao khoán tháng ${m} từ Workbench.`);
    } catch (err) {
      showMsg((err as Error).message || 'Lỗi đọc file JSON.');
    }
  };

  const handleExportSelfEval = () => {
    const payload = buildSelfEvalPayload(state.profile, monthState);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const safeName = (state.profile.officerName || 'cbtd').replace(/\s+/g, '_');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cbtd_danhgia_${month}_${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showMsg('Đã xuất gói Tự đánh giá (.json) để gửi GĐ PGD.');
  };

  const handleCopyZalo = async () => {
    const doneCnt = monthState.tasks.filter((t) => t.status === 'DONE').length;
    const lines = [
      `BÁO CÁO TỰ ĐÁNH GIÁ KHOÁN THÁNG ${month}`,
      `Cán bộ: ${state.profile.officerName || 'CBTD'} (${DEFAULT_ROLE_WEIGHTS[state.profile.roleKey].label})`,
      `- Điểm KPI (D_KPI): ${summary.dKpi} (tỷ trọng ${summary.tKpi}%)`,
      `- Điểm chuyên môn (D_CM): ${summary.dCm} (tỷ trọng ${summary.tCm}%) — Hoàn thành ${doneCnt}/${monthState.tasks.length} việc`,
      `- Điểm trừ tuân thủ (D_TR): ${monthState.dTr}`,
      `=> Tổng điểm D_CV: ${summary.dCv} | H_CV đề xuất: ${summary.hCv}`,
      ...(monthState.note ? [`Ghi chú: ${monthState.note}`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showMsg('Đã copy tóm tắt tự đánh giá gửi Zalo.');
    } catch {
      showMsg('Không thể copy tự động trên trình duyệt này.');
    }
  };

  const handleRoleChange = (rk: SalaryRoleKey) => {
    const w = DEFAULT_ROLE_WEIGHTS[rk];
    const kvt = getKvtForProfile(rk, state.profile.workGroup, state.profile.cmnvLevel);
    const mvt = state.profile.mvt || 10500000;
    onChangeState({
      ...state,
      profile: {
        ...state.profile,
        roleKey: rk,
        tKpi: w.tKpi,
        tCm: w.tCm,
        kvt,
        a2: Math.round(mvt * kvt),
      },
    });
  };

  const handleGroupOrLevelChange = (nextGroup: 1 | 2 | 3, nextLevel: 1 | 2 | 3) => {
    const kvt = getKvtForProfile(state.profile.roleKey, nextGroup, nextLevel);
    const mvt = state.profile.mvt || 10500000;
    onChangeState({
      ...state,
      profile: {
        ...state.profile,
        workGroup: nextGroup,
        cmnvLevel: nextLevel,
        kvt,
        a2: Math.round(mvt * kvt),
      },
    });
  };

  const overdueTaskCount = monthState.tasks.filter(
    (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < todayISO
  ).length;

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-header-3d text-white px-4 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={onBack}
              className="p-2 glass-header-btn"
              aria-label="Quay lại"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold">
                9. Khoán KPI &amp; Lương 2027
              </h1>
              <p className="text-[11px] text-rose-100/90">
                Tự tính H_CV • Đồng bộ 2 chiều JSON với @AGRIBANK_WORKBENCH
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value || defaultYm)}
              className="px-2.5 py-1.5 rounded-xl border border-white/40 text-xs font-bold bg-white text-[#231418]"
            />
            <button
              onClick={() => setShowGlossary((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-header-btn text-xs font-bold"
            >
              📖 Giải thích
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 glass-header-btn-gold text-xs font-extrabold"
            >
              <Upload className="w-3.5 h-3.5" /> Nạp giao khoán
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportAssignment(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-3 space-y-3">
        {toast && (
          <div className="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium shadow">
            {toast}
          </div>
        )}

        {showGlossary && (
          <div className="bg-white rounded-2xl border border-sky-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900">
                📖 Giải thích nhanh khái niệm &amp; công thức (Slide 28/12/2026)
              </div>
              <button
                onClick={() => setShowGlossary(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Đóng
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SALARY_GLOSSARY_ITEMS.map((it) => (
                <div key={it.term} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
                  <div className="font-bold text-slate-900">{it.term}</div>
                  <div className="text-slate-600 mt-0.5">{it.desc}</div>
                </div>
              ))}
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              <strong>Ví dụ tạm ứng A2 (Slide 30):</strong> A2 = 11,5tr; 22 công chuẩn; làm thực tế 18 ngày; nghỉ phép 2 ngày (×1,0); đi học không đạt 2 ngày (×0,5) ⇒ N_HL = 3 ngày.
              Phần A2_K (3 ngày) <strong>không nhân H_CV</strong>; chỉ 18 ngày thực tế mới nhân H_CV.
            </div>
          </div>
        )}

        {/* Alert mốc ngày */}
        <div
          className={`rounded-xl p-3 border text-xs flex items-start gap-2.5 ${
            alertInfo.level === 'URGENT'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : alertInfo.level === 'WARN'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-sky-50 border-sky-200 text-sky-800'
          }`}
        >
          <CalendarClock className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">{alertInfo.title}</div>
            <div className="opacity-90 mt-0.5">{alertInfo.detail}</div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-slate-500">H_CV tạm tính</div>
            <div className="text-xl font-extrabold text-sky-700">{summary.hCv.toFixed(3)}</div>
            <div className="text-[11px] text-slate-500">D_CV: {summary.dCv}đ</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Lương Kỳ 1 (Ước)</div>
            <div className="text-lg font-extrabold text-slate-900">{formatVND(summary.estimatedKy1)}</div>
            <div className="text-[11px] text-slate-500">A1 + 50% A2</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Lương Kỳ 2 (Ước)</div>
            <div className={`text-lg font-extrabold ${summary.estimatedKy2 < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              {formatVND(summary.estimatedKy2)}
            </div>
            <div className="text-[11px] text-slate-500">Theo H_CV &amp; công</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-[11px] font-semibold text-slate-500">Tổng ước tháng</div>
            <div className="text-lg font-extrabold text-slate-900">{formatVND(summary.estimatedTotal)}</div>
            <div className="text-[11px] text-slate-500">
              {overdueTaskCount > 0 ? `⚠️ ${overdueTaskCount} việc quá hạn` : 'Chưa gồm A3 kỳ'}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          {[
            { id: 'KPI' as InnerTab, label: '1. KPI tháng' },
            { id: 'TASKS' as InnerTab, label: `2. Việc & Minh chứng (${monthState.tasks.length})` },
            { id: 'SUBMIT' as InnerTab, label: '3. Tự ĐG & Nộp PGD' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2.5 px-2 text-xs font-bold ${
                tab === t.id ? 'glass-tab-active' : 'glass-tab'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: KPI */}
        {tab === 'KPI' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">
                07 Nhóm chỉ tiêu KPI tháng {month} ({summary.tKpi}% KPI / {summary.tCm}% CM)
              </div>
              <button
                onClick={handlePullFromBtn4}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Cập nhật từ Nút 4 (SK DN)
              </button>
            </div>
            {qualityBreakdown && (
              <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                <strong>Chi tiết Nút 4:</strong> {qualityBreakdown}
              </div>
            )}
            <div className="space-y-2.5">
              {summary.kpiDetails.map((k) => (
                <div key={k.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div>
                      <span className="font-bold text-xs text-slate-900">{k.label}</span>
                      <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                        {k.weight}%
                      </span>
                      {k.limitType === 'RISK_LIMIT' && (
                        <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">
                          (*) Trần rủi ro — vượt giảm điểm
                        </span>
                      )}
                      {k.limitType === 'CAP_GROWTH' && (
                        <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          (*) Hạn mức — không cộng H_C
                        </span>
                      )}
                    </div>
                    <div className={`text-xs font-bold ${k.breached ? 'text-rose-600' : k.cappedOverLimit ? 'text-amber-700' : 'text-sky-700'}`}>
                      {k.score}đ
                      {k.excessPct > 0 ? ` (vượt +${k.excessPct}% xét H_C)` : ''}
                      {k.cappedOverLimit ? ' (vượt hạn mức, không cộng H_C)' : ''}
                      {k.breached ? ' (vượt trần rủi ro!)' : ''}
                    </div>
                  </div>
                  {(k.components || k.guideNote) && (
                    <div className="text-[11px] text-slate-500 mb-2 leading-snug">
                      {k.components && <div>{k.components}</div>}
                      {k.guideNote && <div className="text-sky-700/90 mt-0.5">💡 {k.guideNote}</div>}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-slate-600">
                      Kế hoạch ({k.unit})
                      <input
                        type="number"
                        step="0.01"
                        value={k.plan}
                        onChange={(e) => {
                          const v = Number(e.target.value || 0);
                          updateMonth((ms) => ({
                            ...ms,
                            kpis: ms.kpis.map((it) => (it.key === k.key ? { ...it, plan: v } : it)),
                          }));
                        }}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </label>
                    <label className="text-[11px] text-slate-600">
                      Thực hiện ({k.unit})
                      <input
                        type="number"
                        step="0.01"
                        value={k.actual}
                        onChange={(e) => {
                          const v = Number(e.target.value || 0);
                          updateMonth((ms) => ({
                            ...ms,
                            kpis: ms.kpis.map((it) => (it.key === k.key ? { ...it, actual: v } : it)),
                          }));
                        }}
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </label>
                  </div>
                  <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${k.breached ? 'bg-rose-500' : k.score >= 100 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                      style={{ width: `${Math.min(100, Math.max(0, k.score))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: TASKS & EVIDENCE */}
        {tab === 'TASKS' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-900">Ghi nhanh việc phát sinh / minh chứng (Bảo vệ 100đ D_CM)</div>
                <button
                  onClick={handlePullAutoTasks}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Kéo việc từ Nút 3, 4, 5
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  placeholder="Tên công việc..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="text"
                  placeholder="Số VB / Căn cứ"
                  value={newTaskDoc}
                  onChange={(e) => setNewTaskDoc(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
                <input
                  type="date"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newTaskCx}
                  onChange={(e) => setNewTaskCx(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value={1}>Mức 1 - Rất đơn giản</option>
                  <option value={2}>Mức 2 - Đơn giản</option>
                  <option value={3}>Mức 3 - Trung bình</option>
                  <option value={4}>Mức 4 - Phức tạp</option>
                  <option value={5}>Mức 5 - Rất phức tạp</option>
                </select>
                <button
                  onClick={handleAddTask}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl btn-3d-primary text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm việc
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {monthState.tasks.length === 0 ? (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                  Chưa có đầu việc nào. Hãy bấm &ldquo;Kéo việc từ Nút 3, 4, 5&rdquo; hoặc &ldquo;Nạp giao khoán&rdquo; từ Workbench.
                </div>
              ) : (
                monthState.tasks.map((t) => {
                  const isOverdue = t.status !== 'DONE' && t.dueDate && t.dueDate < todayISO;
                  return (
                    <div
                      key={t.id}
                      className={`bg-white rounded-xl border p-3 ${
                        t.status === 'DONE'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : isOverdue
                            ? 'border-rose-300 bg-rose-50/40'
                            : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          onClick={() =>
                            updateMonth((ms) => ({
                              ...ms,
                              tasks: ms.tasks.map((x) =>
                                x.id === t.id
                                  ? {
                                      ...x,
                                      status: x.status === 'DONE' ? 'OPEN' : 'DONE',
                                      completedDate: x.status === 'DONE' ? undefined : todayISO,
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="flex items-start gap-2 text-left flex-1"
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-0.5 shrink-0 ${t.status === 'DONE' ? 'text-emerald-600' : 'text-slate-300'}`}
                          />
                          <div>
                            <div className={`text-xs font-bold ${t.status === 'DONE' ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                              {t.title}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Mức {t.complexity} • Hạn: {t.dueDate || '—'} {t.docRef ? `• VB: ${t.docRef}` : ''}
                              {isOverdue && <span className="ml-1 text-rose-600 font-bold">QUÁ HẠN</span>}
                            </div>
                          </div>
                        </button>
                        <button
                          onClick={() =>
                            updateMonth((ms) => ({ ...ms, tasks: ms.tasks.filter((x) => x.id !== t.id) }))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          aria-label="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Ghi chú minh chứng / kết quả xử lý..."
                        value={t.evidence || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateMonth((ms) => ({
                            ...ms,
                            tasks: ms.tasks.map((x) => (x.id === t.id ? { ...x, evidence: val } : x)),
                          }));
                        }}
                        className="mt-2 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SUBMIT & PROFILE */}
        {tab === 'SUBMIT' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="text-sm font-bold text-slate-900">Tự đánh giá tháng {month} &amp; Nộp GĐ PGD</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 border">D_KPI: <strong>{summary.dKpi}</strong></div>
                <div className="p-2.5 rounded-lg bg-slate-50 border">D_CM: <strong>{summary.dCm}</strong></div>
                <div className="p-2.5 rounded-lg bg-slate-50 border">D_CV: <strong>{summary.dCv}</strong></div>
                <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800">
                  H_CV đề xuất: <strong>{summary.hCv.toFixed(3)}</strong>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-[11px]">
                {(['dKl', 'dCl', 'dTd', 'dTr'] as const).map((field) => (
                  <label key={field}>
                    {field === 'dKl' ? 'Trừ KL' : field === 'dCl' ? 'Trừ CL' : field === 'dTd' ? 'Trừ TĐ' : 'Trừ TR'}
                    <input
                      type="number"
                      value={monthState[field]}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value || 0));
                        updateMonth((ms) => ({ ...ms, [field]: v }));
                      }}
                      className="mt-1 w-full px-2 py-1 rounded border border-slate-300"
                    />
                  </label>
                ))}
              </div>
              <div className="text-[11px] p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                <strong>Không trừ trùng (Điều 12):</strong> Mỗi vi phạm chỉ trừ 1 lần trong kỳ, không trừ trùng D_TR với D_CL/D_TD. Chậm tiến độ bị thu hồi KH không phải yếu tố khách quan.
              </div>
              <textarea
                rows={3}
                placeholder="Ghi chú giải trình / đề xuất xét hệ số cộng H_C cuối năm..."
                value={monthState.note}
                onChange={(e) => updateMonth((ms) => ({ ...ms, note: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleExportSelfEval}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-3d-primary text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> Xuất JSON nộp Workbench
                </button>
                <button
                  onClick={() => void handleCopyZalo()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-3d-secondary text-xs font-bold"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" /> Copy Zalo
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <div className="text-sm font-bold text-slate-900">Hồ sơ lương cá nhân (2027)</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="col-span-2">
                  Họ tên cán bộ
                  <input
                    type="text"
                    value={state.profile.officerName}
                    onChange={(e) => onChangeState({ ...state, profile: { ...state.profile, officerName: e.target.value } })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
                <label>
                  Vị trí
                  <select
                    value={state.profile.roleKey}
                    onChange={(e) => handleRoleChange(e.target.value as SalaryRoleKey)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="CBTD">CBTD / QHKH (70/30)</option>
                    <option value="GDV">GDV (60/40)</option>
                    <option value="KIEM_SOAT">Kiểm soát (50/50)</option>
                    <option value="LANH_DAO_PGD">Lãnh đạo PGD (50/50)</option>
                  </select>
                </label>
                <label>
                  Mã IPCAS
                  <input
                    type="text"
                    value={state.profile.officerCode}
                    onChange={(e) => onChangeState({ ...state, profile: { ...state.profile, officerCode: e.target.value } })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
                <label className="col-span-2">
                  Nhóm lĩnh vực PGD (Đính chính 29/12/2026)
                  <select
                    value={state.profile.workGroup}
                    onChange={(e) => {
                      const g = Number(e.target.value) as 1 | 2 | 3;
                      handleGroupOrLevelChange(g, state.profile.cmnvLevel);
                    }}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {WORK_GROUP_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                <label className="col-span-2">
                  Cấp độ CMNV &amp; Hệ số Kvt
                  <div className="mt-1 flex items-center gap-2">
                    {state.profile.roleKey === 'LANH_DAO_PGD' ? (
                      <span className="flex-1 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                        Quản lý PGD: lấy nhóm cao nhất phụ trách (Slide 46)
                      </span>
                    ) : (
                      <select
                        value={state.profile.cmnvLevel}
                        onChange={(e) => {
                          const lv = Number(e.target.value) as 1 | 2 | 3;
                          handleGroupOrLevelChange(state.profile.workGroup, lv);
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value={1}>Cấp độ 1 (dưới 7đ)</option>
                        <option value={2}>Cấp độ 2 (7 đến &lt;10đ)</option>
                        <option value={3}>Cấp độ 3 (≥10đ, trong trần %)</option>
                      </select>
                    )}
                    <span className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold whitespace-nowrap">
                      Kvt = ×{Number(state.profile.kvt || 1).toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                </label>
                <label>
                  Lương cơ bản A1 (đ)
                  <input
                    type="number"
                    value={state.profile.a1}
                    onChange={(e) => onChangeState({ ...state, profile: { ...state.profile, a1: Number(e.target.value || 0) } })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
                <label>
                  Lương vị trí A2 × Kvt (đ)
                  <input
                    type="number"
                    value={state.profile.a2}
                    onChange={(e) => onChangeState({ ...state, profile: { ...state.profile, a2: Number(e.target.value || 0) } })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
                <label>
                  Ngày công chuẩn
                  <input
                    type="number"
                    value={monthState.nTc}
                    onChange={(e) => updateMonth((ms) => ({ ...ms, nTc: Math.max(1, Number(e.target.value || 22)) }))}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
                <label>
                  Ngày công thực tế
                  <input
                    type="number"
                    value={monthState.nTt}
                    onChange={(e) => updateMonth((ms) => ({ ...ms, nTt: Math.max(0, Number(e.target.value || 0)) }))}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
