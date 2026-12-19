import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { LoanRecord, ScopeMode } from '../types/loan';
import type {
  CollateralRecord,
  InsuranceTask,
  PendingDocTask,
  PeriodicCheckTask,
  PostLoanState,
} from '../types/postLoan';
import {
  addDaysISO,
  addMonthsISO,
  computeCheck30List,
  computePostLoanSummary,
  computeRevaluationList,
  sortInsuranceTasks,
  sortPendingDocs,
  sortPeriodicTasks,
  type TaskStatus,
} from '../utils/postLoanEngine';
import {
  formatDateVN,
  formatVND,
  maskCustomerName,
  removeDiacritics,
} from '../utils/vn';

interface PostLoanViewProps {
  scope: ScopeMode;
  onChangeScope: (s: ScopeMode) => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  scopedLoans: LoanRecord[];
  collaterals: CollateralRecord[];
  postLoanState: PostLoanState;
  onUpdatePostLoanState: (next: PostLoanState) => Promise<void>;
  onImportLocalFiles: (files: FileList) => Promise<void>;
  onSyncDrive: () => Promise<void>;
  hasGasConfigured: boolean;
  syncing: boolean;
  todayISO: string;
  onBack: () => void;
  onOpenAi: () => void;
}

type PostTab = 'CHECK30' | 'REVAL' | 'INSURANCE' | 'PERIODIC' | 'DOCS';

const STATUS_BADGE: Record<TaskStatus, { cls: string; text: string }> = {
  OVERDUE: { cls: 'bg-red-600 text-white', text: 'Quá hạn' },
  SOON: { cls: 'bg-orange-500 text-white', text: 'Sắp đến hạn' },
  UPCOMING: { cls: 'bg-emerald-100 text-emerald-800', text: 'Còn hạn' },
  UNKNOWN: { cls: 'bg-slate-200 text-slate-700', text: 'Chưa có ngày' },
  DONE: { cls: 'bg-emerald-600 text-white', text: 'Đã xong' },
};

export function PostLoanView({
  scope,
  onChangeScope,
  privacyMode,
  onTogglePrivacy,
  scopedLoans,
  collaterals,
  postLoanState,
  onUpdatePostLoanState,
  onImportLocalFiles,
  onSyncDrive,
  hasGasConfigured,
  syncing,
  todayISO,
  onBack,
  onOpenAi,
}: PostLoanViewProps) {
  const [tab, setTab] = useState<PostTab>('CHECK30');
  const [search, setSearch] = useState('');
  const [revalFilter, setRevalFilter] = useState<'URGENT' | 'ALL'>('URGENT');
  const [includeFinAssets, setIncludeFinAssets] = useState(false);

  // Editor state cho ĐGL 12 tháng
  const [editingClno, setEditingClno] = useState<string | null>(null);
  const [revalDateInput, setRevalDateInput] = useState(todayISO);
  const [revalValInput, setRevalValInput] = useState('');
  const [revalNoteInput, setRevalNoteInput] = useState('');

  // Form thêm Bảo hiểm
  const [insName, setInsName] = useState('');
  const [insAsset, setInsAsset] = useState('');
  const [insCompany, setInsCompany] = useState('ABIC');
  const [insExpiry, setInsExpiry] = useState(addMonthsISO(todayISO, 12));

  // Form thêm KT định kỳ
  const [perName, setPerName] = useState('');
  const [perCif, setPerCif] = useState('');
  const [perCycle, setPerCycle] = useState<6 | 12>(6);
  const [perLastDate, setPerLastDate] = useState(todayISO);

  // Form thêm Hồ sơ nợ
  const [docCustomer, setDocCustomer] = useState('');
  const [docName, setDocName] = useState('');
  const [docDue, setDocDue] = useState(addDaysISO(todayISO, 7));

  const [toast, setToast] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const customerChoices = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of scopedLoans) {
      if (l.cif && !map.has(l.cif)) map.set(l.cif, l.customerName);
    }
    return Array.from(map.entries()).map(([cif, name]) => ({ cif, name }));
  }, [scopedLoans]);

  const check30List = useMemo(
    () => computeCheck30List(scopedLoans, postLoanState, todayISO),
    [scopedLoans, postLoanState, todayISO]
  );

  const revalList = useMemo(
    () =>
      computeRevaluationList(
        collaterals,
        scopedLoans,
        scope,
        postLoanState,
        todayISO,
        includeFinAssets
      ),
    [collaterals, scopedLoans, scope, postLoanState, todayISO, includeFinAssets]
  );

  const insList = useMemo(
    () => sortInsuranceTasks(postLoanState.insuranceTasks, todayISO),
    [postLoanState.insuranceTasks, todayISO]
  );

  const periodicList = useMemo(
    () => sortPeriodicTasks(postLoanState.periodicTasks, todayISO),
    [postLoanState.periodicTasks, todayISO]
  );

  const docsList = useMemo(
    () => sortPendingDocs(postLoanState.pendingDocs, todayISO),
    [postLoanState.pendingDocs, todayISO]
  );

  const summary = useMemo(
    () => computePostLoanSummary(check30List, revalList, postLoanState, todayISO),
    [check30List, revalList, postLoanState, todayISO]
  );

  const qNorm = useMemo(() => removeDiacritics(search), [search]);

  const filteredCheck30 = useMemo(() => {
    if (!qNorm) return check30List;
    return check30List.filter((x) =>
      removeDiacritics(`${x.customerName} ${x.ldsNo} ${x.cif}`).includes(qNorm)
    );
  }, [check30List, qNorm]);

  const filteredReval = useMemo(() => {
    return revalList.filter((x) => {
      if (revalFilter === 'URGENT' && x.status !== 'OVERDUE' && x.status !== 'SOON') return false;
      if (!qNorm) return true;
      return removeDiacritics(
        `${x.borrowerName} ${x.ownerName} ${x.clno} ${x.location} ${x.collateralType}`
      ).includes(qNorm);
    });
  }, [revalList, revalFilter, qNorm]);

  const toggleCheck30 = async (ldsNo: string) => {
    const prev = postLoanState.check30Records[ldsNo];
    const nextDone = !prev?.done;
    await onUpdatePostLoanState({
      ...postLoanState,
      check30Records: {
        ...postLoanState.check30Records,
        [ldsNo]: {
          ldsNo,
          done: nextDone,
          doneDate: nextDone ? todayISO : undefined,
          note: prev?.note,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  };

  const markOldCheck30Done = async () => {
    const nextMap = { ...postLoanState.check30Records };
    let count = 0;
    for (const item of check30List) {
      if (!item.done && item.status === 'OVERDUE') {
        nextMap[item.ldsNo] = {
          ldsNo: item.ldsNo,
          done: true,
          doneDate: todayISO,
          note: 'Đánh dấu hoàn tất đợt cũ',
          updatedAt: new Date().toISOString(),
        };
        count++;
      }
    }
    await onUpdatePostLoanState({ ...postLoanState, check30Records: nextMap });
    showToast(`Đã tích xong ${count} khoản quá hạn cũ.`);
  };

  const saveRevalUpdate = async (clno: string) => {
    if (!revalDateInput) return;
    const valNum = Number(revalValInput.replace(/\D/g, ''));
    await onUpdatePostLoanState({
      ...postLoanState,
      revalOverrides: {
        ...postLoanState.revalOverrides,
        [clno]: {
          clno,
          lastRevalDate: revalDateInput,
          newValue: valNum > 0 ? valNum : undefined,
          note: revalNoteInput.trim() || undefined,
          updatedAt: new Date().toISOString(),
        },
      },
    });
    setEditingClno(null);
    showToast('Đã cập nhật ngày định giá lại (+12 tháng).');
  };

  const addInsuranceTask = async () => {
    if (!insName.trim() || !insExpiry) return;
    const item: InsuranceTask = {
      id: `ins_${Date.now()}`,
      customerName: insName.trim(),
      assetDesc: insAsset.trim() || 'Tài sản bảo đảm',
      insurer: insCompany.trim() || 'ABIC',
      expiryDate: insExpiry,
      updatedAt: new Date().toISOString(),
    };
    await onUpdatePostLoanState({
      ...postLoanState,
      insuranceTasks: [item, ...postLoanState.insuranceTasks],
    });
    setInsName('');
    setInsAsset('');
    showToast('Đã thêm lịch theo dõi Bảo hiểm.');
  };

  const renewInsurance1Year = async (id: string) => {
    await onUpdatePostLoanState({
      ...postLoanState,
      insuranceTasks: postLoanState.insuranceTasks.map((t) =>
        t.id === id
          ? {
              ...t,
              expiryDate: addMonthsISO(t.expiryDate > todayISO ? t.expiryDate : todayISO, 12),
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    });
    showToast('Đã gia hạn bảo hiểm thêm 12 tháng.');
  };

  const addPeriodicTask = async () => {
    if (!perName.trim()) return;
    const item: PeriodicCheckTask = {
      id: `per_${Date.now()}`,
      cif: perCif.trim(),
      customerName: perName.trim(),
      cycleMonths: perCycle,
      lastCheckDate: perLastDate,
      nextDueDate: addMonthsISO(perLastDate, perCycle),
      updatedAt: new Date().toISOString(),
    };
    await onUpdatePostLoanState({
      ...postLoanState,
      periodicTasks: [item, ...postLoanState.periodicTasks],
    });
    setPerName('');
    setPerCif('');
    showToast('Đã thêm lịch kiểm tra định kỳ.');
  };

  const completePeriodicCycle = async (id: string) => {
    await onUpdatePostLoanState({
      ...postLoanState,
      periodicTasks: postLoanState.periodicTasks.map((t) =>
        t.id === id
          ? {
              ...t,
              lastCheckDate: todayISO,
              nextDueDate: addMonthsISO(todayISO, t.cycleMonths),
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    });
    showToast('Đã hoàn thành kỳ hiện tại và nhảy lịch kỳ tiếp theo.');
  };

  const addPendingDoc = async () => {
    if (!docCustomer.trim() || !docName.trim()) return;
    const item: PendingDocTask = {
      id: `doc_${Date.now()}`,
      customerName: docCustomer.trim(),
      docName: docName.trim(),
      dueDate: docDue,
      done: false,
      updatedAt: new Date().toISOString(),
    };
    await onUpdatePostLoanState({
      ...postLoanState,
      pendingDocs: [item, ...postLoanState.pendingDocs],
    });
    setDocCustomer('');
    setDocName('');
    showToast('Đã thêm hồ sơ nợ sau giải ngân.');
  };

  const toggleDocDone = async (id: string) => {
    await onUpdatePostLoanState({
      ...postLoanState,
      pendingDocs: postLoanState.pendingDocs.map((d) =>
        d.id === id
          ? { ...d, done: !d.done, doneDate: !d.done ? todayISO : undefined, updatedAt: new Date().toISOString() }
          : d
      ),
    });
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col safe-bottom">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#8B1D3B] text-white px-3 md:px-5 py-3 safe-top shadow-md">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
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
              <ShieldCheck className="w-4 h-4 text-emerald-300 hidden sm:inline" />
              5. Việc sau cho vay
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-black/20 p-0.5">
              <button
                type="button"
                onClick={() => onChangeScope('MINE')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                  scope === 'MINE' ? 'bg-white text-[#8B1D3B]' : 'text-rose-100'
                }`}
              >
                Của tôi
              </button>
              <button
                type="button"
                onClick={() => onChangeScope('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                  scope === 'ALL' ? 'bg-white text-[#8B1D3B]' : 'text-rose-100'
                }`}
              >
                Toàn PGD
              </button>
            </div>

            <button
              type="button"
              onClick={onTogglePrivacy}
              className="p-2 rounded-xl bg-white/15 active:bg-white/25"
              title="Ẩn số liệu"
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".xls,.xlsx,.XLS,.XLSX"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportLocalFiles(e.target.files);
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-2 rounded-xl bg-white/15 text-xs font-bold flex items-center gap-1"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden md:inline">Nạp TSBD</span>
            </button>

            {hasGasConfigured && (
              <button
                type="button"
                disabled={syncing}
                onClick={onSyncDrive}
                className="p-2 rounded-xl bg-white/15 disabled:opacity-50"
                title="Đồng bộ Drive"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              </button>
            )}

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

      {/* 5 Sub-tabs */}
      <div className="bg-white border-b border-slate-200 px-3 md:px-5 py-2 sticky top-[56px] z-20">
        <div className="max-w-6xl mx-auto flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['CHECK30', '1. KT 30 ngày', summary.check30Urgent],
              ['REVAL', '2. ĐGL 12 tháng', summary.revalUrgent],
              ['INSURANCE', '3. Bảo hiểm', summary.insuranceUrgent],
              ['PERIODIC', '4. KT định kỳ', summary.periodicUrgent],
              ['DOCS', '5. Hồ sơ nợ', summary.pendingDocsUrgent],
            ] as Array<[PostTab, string, number]>
          ).map(([key, label, urgentCount]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                tab === key ? 'bg-[#8B1D3B] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <span>{label}</span>
              {urgentCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    tab === key ? 'bg-amber-400 text-slate-950' : 'bg-red-600 text-white'
                  }`}
                >
                  {urgentCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 md:px-5 py-4 space-y-4">
        {/* TAB 1: KIỂM TRA 30 NGÀY */}
        {tab === 'CHECK30' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-500">Khoảng giải ngân:</span>
                {[
                  [45, '45 ngày'],
                  [60, '60 ngày'],
                  [90, '90 ngày'],
                  [0, 'Từ 01/01'],
                ].map(([days, lbl]) => (
                  <button
                    key={String(days)}
                    type="button"
                    onClick={() =>
                      onUpdatePostLoanState({ ...postLoanState, check30CutoffDays: Number(days) })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      postLoanState.check30CutoffDays === Number(days)
                        ? 'bg-[#8B1D3B] text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {summary.check30Urgent > 0 && (
                <button
                  type="button"
                  onClick={markOldCheck30Done}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                >
                  Đánh dấu khoản quá hạn cũ đã xong
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên KH, số LDS..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-base"
              />
            </div>

            {filteredCheck30.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Không có khế ước nào cần kiểm tra 30 ngày trong khoảng thời gian đã chọn.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredCheck30.map((item) => {
                  const st = STATUS_BADGE[item.status];
                  return (
                    <div
                      key={item.ldsNo}
                      className={`rounded-2xl border p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.done ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.cls}`}>
                            {st.text}
                          </span>
                          <span className="text-xs font-bold text-slate-700 tabular-nums">
                            Hạn KT: {formatDateVN(item.dueDate)}
                          </span>
                          <span className="font-mono text-xs text-slate-500">{item.ldsNo}</span>
                        </div>
                        <div className="font-bold text-sm text-slate-900">
                          {maskCustomerName(item.customerName, privacyMode)}
                        </div>
                        <div className="text-xs text-slate-600 tabular-nums">
                          Giải ngân: {formatDateVN(item.ldsDate)} • Dư nợ:{' '}
                          <b>{formatVND(item.balance, privacyMode)}</b>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleCheck30(item.ldsNo)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border shrink-0 ${
                          item.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {item.done ? 'Đã kiểm tra' : 'Tích hoàn thành'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ĐỊNH GIÁ LẠI TSBD 12 THÁNG */}
        {tab === 'REVAL' && (
          <div className="space-y-3">
            {collaterals.length === 0 ? (
              <div className="bg-white rounded-2xl border-2 border-dashed border-emerald-300 p-5 text-center space-y-2.5">
                <div className="font-bold text-sm text-slate-900">
                  Chưa có dữ liệu Tài sản bảo đảm (SK TSBD)
                </div>
                <p className="text-xs text-slate-600">
                  Chọn file <code>SK TSBD ... .XLS</code> ngay trên máy hoặc thả vào Google Drive rồi
                  bấm Đồng bộ để app tự tính chu kỳ định giá lại 12 tháng/lần.
                </p>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold"
                >
                  Chọn file SK TSBD ngay
                </button>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm tên KH, địa chỉ tài sản, mã TSBD..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRevalFilter('URGENT')}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                          revalFilter === 'URGENT'
                            ? 'bg-[#8B1D3B] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Quá hạn & Sắp hạn ({summary.revalUrgent})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevalFilter('ALL')}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                          revalFilter === 'ALL'
                            ? 'bg-[#8B1D3B] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        Tất cả ({revalList.length})
                      </button>
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={includeFinAssets}
                        onChange={(e) => setIncludeFinAssets(e.target.checked)}
                        className="accent-[#8B1D3B]"
                      />
                      Hiện cả CCTG / Chứng khoán
                    </label>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredReval.map((item) => {
                    const st = STATUS_BADGE[item.status];
                    const isEdit = editingClno === item.clno;
                    return (
                      <div
                        key={item.clno}
                        className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.cls}`}>
                                {st.text}
                              </span>
                              <span className="text-xs font-bold text-slate-800">
                                {item.collateralType}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">{item.clno}</span>
                            </div>
                            <div className="font-bold text-sm text-slate-900">
                              {maskCustomerName(item.borrowerName, privacyMode)}
                            </div>
                            {item.location && (
                              <div className="text-xs text-slate-600">📍 {item.location}</div>
                            )}
                            <div className="text-xs text-slate-600 tabular-nums flex flex-wrap gap-x-3">
                              <span>ĐG gần nhất: <b>{formatDateVN(item.lastRevalDate)}</b></span>
                              <span>Hạn ĐGL (12T): <b>{formatDateVN(item.nextRevalDate)}</b></span>
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <div className="text-xs text-slate-500">Giá trị ĐG</div>
                            <div className="font-extrabold text-sm text-[#8B1D3B] tabular-nums">
                              {formatVND(item.appraisedValue, privacyMode)}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEdit) {
                                  setEditingClno(null);
                                } else {
                                  setEditingClno(item.clno);
                                  setRevalDateInput(todayISO);
                                  setRevalValInput(String(item.appraisedValue || ''));
                                  setRevalNoteInput(item.note || '');
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                            >
                              ✓ Đã ĐGL
                            </button>
                          </div>
                        </div>

                        {isEdit && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-2">
                            <input
                              type="date"
                              value={revalDateInput}
                              onChange={(e) => setRevalDateInput(e.target.value)}
                              className="px-3 py-2 rounded-lg border border-slate-300 text-base"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={revalValInput}
                              onChange={(e) => setRevalValInput(e.target.value.replace(/\D/g, ''))}
                              placeholder="Giá trị định giá mới (VNĐ)"
                              className="px-3 py-2 rounded-lg border border-slate-300 text-base"
                            />
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={revalNoteInput}
                                onChange={(e) => setRevalNoteInput(e.target.value)}
                                placeholder="Ghi chú..."
                                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-base"
                              />
                              <button
                                type="button"
                                onClick={() => saveRevalUpdate(item.clno)}
                                className="px-3 py-2 rounded-lg bg-[#8B1D3B] text-white text-xs font-bold"
                              >
                                Lưu
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: GIA HẠN BẢO HIỂM TSBD */}
        {tab === 'INSURANCE' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                + Thêm theo dõi Bảo hiểm TSBD
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <input
                  type="text"
                  list="skdn-customers"
                  value={insName}
                  onChange={(e) => setInsName(e.target.value)}
                  placeholder="Tên khách hàng..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <input
                  type="text"
                  value={insAsset}
                  onChange={(e) => setInsAsset(e.target.value)}
                  placeholder="Tài sản (Xe ô tô, nhà xưởng...)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <input
                  type="text"
                  value={insCompany}
                  onChange={(e) => setInsCompany(e.target.value)}
                  placeholder="Công ty BH (ABIC...)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={insExpiry}
                    onChange={(e) => setInsExpiry(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                  <button
                    type="button"
                    onClick={addInsuranceTask}
                    className="px-3.5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm
                  </button>
                </div>
              </div>
            </div>

            {insList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Chưa có hợp đồng bảo hiểm nào được theo dõi.
              </div>
            ) : (
              <div className="space-y-2">
                {insList.map((t) => {
                  const st = STATUS_BADGE[t.status];
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.cls}`}>
                            {st.text}
                          </span>
                          <span className="text-xs font-bold tabular-nums">
                            Hết hạn: {formatDateVN(t.expiryDate)}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-slate-900 mt-1">
                          {maskCustomerName(t.customerName, privacyMode)}
                        </div>
                        <div className="text-xs text-slate-600">
                          {t.assetDesc} • BH {t.insurer}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => renewInsurance1Year(t.id)}
                          className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                        >
                          ↻ Tái tục +1N
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePostLoanState({
                              ...postLoanState,
                              insuranceTasks: postLoanState.insuranceTasks.filter(
                                (x) => x.id !== t.id
                              ),
                            })
                          }
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: KIỂM TRA ĐỊNH KỲ 6T / 12T */}
        {tab === 'PERIODIC' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                + Thêm lịch Kiểm tra định kỳ (6 tháng / 12 tháng)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <input
                  type="text"
                  list="skdn-customers"
                  value={perName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPerName(val);
                    const found = customerChoices.find((c) => c.name === val);
                    if (found) setPerCif(found.cif);
                  }}
                  placeholder="Tên khách hàng..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <select
                  value={perCycle}
                  onChange={(e) => setPerCycle(Number(e.target.value) as 6 | 12)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-base font-semibold"
                >
                  <option value={6}>Chu kỳ 6 tháng / lần</option>
                  <option value={12}>Chu kỳ 12 tháng / lần</option>
                </select>
                <input
                  type="date"
                  value={perLastDate}
                  onChange={(e) => setPerLastDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <button
                  type="button"
                  onClick={addPeriodicTask}
                  className="px-3.5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Thêm lịch
                </button>
              </div>
            </div>

            {periodicList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Chưa có khách hàng nào gắn lịch kiểm tra định kỳ 6T/12T.
              </div>
            ) : (
              <div className="space-y-2">
                {periodicList.map((t) => {
                  const st = STATUS_BADGE[t.status];
                  return (
                    <div
                      key={t.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.cls}`}>
                            {st.text}
                          </span>
                          <span className="text-xs font-bold tabular-nums">
                            Kỳ tới: {formatDateVN(t.nextDueDate)}
                          </span>
                          <span className="text-xs text-slate-500">({t.cycleMonths}T/lần)</span>
                        </div>
                        <div className="font-bold text-sm text-slate-900 mt-1">
                          {maskCustomerName(t.customerName, privacyMode)}
                        </div>
                        <div className="text-xs text-slate-500">
                          Lần gần nhất: {formatDateVN(t.lastCheckDate)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => completePeriodicCycle(t.id)}
                          className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold"
                        >
                          ✓ Xong kỳ này
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePostLoanState({
                              ...postLoanState,
                              periodicTasks: postLoanState.periodicTasks.filter((x) => x.id !== t.id),
                            })
                          }
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: HỒ SƠ NỢ SAU GIẢI NGÂN */}
        {tab === 'DOCS' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                + Thêm chứng từ / hồ sơ còn nợ sau giải ngân
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <input
                  type="text"
                  list="skdn-customers"
                  value={docCustomer}
                  onChange={(e) => setDocCustomer(e.target.value)}
                  placeholder="Tên khách hàng..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <input
                  type="text"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Giấy tờ nợ (Hóa đơn, bản gốc ĐKGDBĐ...)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={docDue}
                    onChange={(e) => setDocDue(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                  <button
                    type="button"
                    onClick={addPendingDoc}
                    className="px-3.5 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm
                  </button>
                </div>
              </div>
            </div>

            {docsList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Chưa có chứng từ nào đang nợ sau giải ngân.
              </div>
            ) : (
              <div className="space-y-2">
                {docsList.map((d) => {
                  const st = STATUS_BADGE[d.status];
                  return (
                    <div
                      key={d.id}
                      className={`bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm flex items-center justify-between gap-2 ${
                        d.done ? 'opacity-70' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${st.cls}`}>
                            {st.text}
                          </span>
                          <span className="text-xs font-bold tabular-nums">
                            Hạn bổ sung: {formatDateVN(d.dueDate)}
                          </span>
                        </div>
                        <div className="font-bold text-sm text-slate-900 mt-1">
                          {maskCustomerName(d.customerName, privacyMode)}
                        </div>
                        <div className="text-xs text-slate-700">{d.docName}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleDocDone(d.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                            d.done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          {d.done ? '✓ Đã thu đủ' : 'Tích đã thu'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePostLoanState({
                              ...postLoanState,
                              pendingDocs: postLoanState.pendingDocs.filter((x) => x.id !== d.id),
                            })
                          }
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <datalist id="skdn-customers">
          {customerChoices.map((c) => (
            <option key={c.cif} value={c.name} />
          ))}
        </datalist>
      </main>
    </div>
  );
}
