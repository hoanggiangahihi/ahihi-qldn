import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Sparkles,
  Search,
  CheckCircle2,
  Phone,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Upload,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import type {
  LavStatus,
  PortfolioKpi,
  ReminderStatus,
  ScopeMode,
  Table1Row,
  Table2Row,
} from '../types/loan';
import {
  formatDateVN,
  formatMillionOrBillion,
  formatShortDateVN,
  formatVND,
  maskCustomerName,
  maskPhone,
  removeDiacritics,
} from '../utils/vn';
import { exportLoanReportExcel } from '../utils/excelExport';

interface LoanManagementViewProps {
  scope: ScopeMode;
  onChangeScope: (s: ScopeMode) => void;
  fallbackScopeUsed: boolean;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  kpi: PortfolioKpi;
  table1Rows: Table1Row[];
  table2Rows: Table2Row[];
  reminders: Record<string, ReminderStatus>;
  onSaveReminder: (rem: ReminderStatus) => Promise<void>;
  onBack: () => void;
  onOpenAi: () => void;
  onImportLocalFiles: (files: FileList) => Promise<void>;
  onSyncDrive: () => Promise<void>;
  hasGasConfigured: boolean;
  syncing: boolean;
  todayISO: string;
}

type Table1Filter = 'ALL' | 'OVERDUE' | 'THIS_MONTH' | 'CA_NHAN' | 'TO_CHUC' | 'BAD_DEBT' | 'UNREMINDED';
type Table2Filter = 'ALL' | LavStatus;

export function LoanManagementView({
  scope,
  onChangeScope,
  fallbackScopeUsed,
  privacyMode,
  onTogglePrivacy,
  kpi,
  table1Rows,
  table2Rows,
  reminders,
  onSaveReminder,
  onBack,
  onOpenAi,
  onImportLocalFiles,
  onSyncDrive,
  hasGasConfigured,
  syncing,
  todayISO,
}: LoanManagementViewProps) {
  const [searchText, setSearchText] = useState('');
  const [t1Filter, setT1Filter] = useState<Table1Filter>('ALL');
  const [t2Filter, setT2Filter] = useState<Table2Filter>('ALL');
  const [editingLds, setEditingLds] = useState<string | null>(null);
  const [draftPromised, setDraftPromised] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [copiedLds, setCopiedLds] = useState<string | null>(null);
  const [expandedLav, setExpandedLav] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const qNorm = useMemo(() => removeDiacritics(searchText), [searchText]);

  const filteredT1 = useMemo(() => {
    return table1Rows.filter((r) => {
      if (t1Filter === 'OVERDUE' && !r.isOverdue) return false;
      if (t1Filter === 'THIS_MONTH' && r.isOverdue) return false;
      if (t1Filter === 'CA_NHAN' && r.customerType !== 'CA_NHAN') return false;
      if (t1Filter === 'TO_CHUC' && r.customerType !== 'TO_CHUC') return false;
      if (t1Filter === 'BAD_DEBT' && !r.isBadDebt) return false;
      if (t1Filter === 'UNREMINDED' && reminders[r.ldsNo]?.reminded) return false;

      if (!qNorm) return true;
      const hay = removeDiacritics(
        `${r.customerName} ${r.cif} ${r.lavNo} ${r.ldsNo} ${r.phone || ''}`
      );
      return hay.includes(qNorm);
    });
  }, [table1Rows, t1Filter, qNorm, reminders]);

  const t2Counts = useMemo(() => {
    let overdue = 0;
    let thisMonth = 0;
    let nextMonth = 0;
    for (const r of table2Rows) {
      if (r.status === 'OVERDUE') overdue++;
      else if (r.status === 'THIS_MONTH') thisMonth++;
      else nextMonth++;
    }
    return { all: table2Rows.length, overdue, thisMonth, nextMonth };
  }, [table2Rows]);

  const filteredT2 = useMemo(() => {
    return table2Rows.filter((lav) => {
      if (t2Filter !== 'ALL' && lav.status !== t2Filter) return false;
      if (!qNorm) return true;
      const hay = removeDiacritics(
        `${lav.customerName} ${lav.cif} ${lav.lavNo} ${lav.loanType}`
      );
      return hay.includes(qNorm);
    });
  }, [table2Rows, t2Filter, qNorm]);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const fn = await exportLoanReportExcel({
        table1Rows: filteredT1,
        table2Rows: filteredT2,
        reminders,
        scopeLabel: scope === 'MINE' ? 'Danh mục cá nhân' : 'Toàn PGD',
        todayISO,
      });
      showToast(`Đã xuất file: ${fn}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xuất Excel.');
    } finally {
      setExporting(false);
    }
  };

  const handleToggleReminded = async (row: Table1Row) => {
    const prev = reminders[row.ldsNo];
    const next: ReminderStatus = {
      ldsNo: row.ldsNo,
      reminded: !prev?.reminded,
      remindedAt: !prev?.reminded ? new Date().toISOString() : undefined,
      promisedDate: prev?.promisedDate,
      note: prev?.note,
      updatedAt: new Date().toISOString(),
    };
    await onSaveReminder(next);
  };

  const openNoteEditor = (row: Table1Row) => {
    const existing = reminders[row.ldsNo];
    setEditingLds(row.ldsNo);
    setDraftPromised(existing?.promisedDate || '');
    setDraftNote(existing?.note || '');
  };

  const saveNoteEditor = async (ldsNo: string) => {
    const prev = reminders[ldsNo];
    await onSaveReminder({
      ldsNo,
      reminded: prev?.reminded ?? true,
      remindedAt: prev?.remindedAt || new Date().toISOString(),
      promisedDate: draftPromised,
      note: draftNote.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingLds(null);
    showToast('Đã lưu ghi chú nhắc nợ.');
  };

  const handleCopyZalo = async (row: Table1Row) => {
    const dueStr = formatDateVN(row.earliestDate);
    const amtParts: string[] = [];
    if (row.duePrincipalAmt) amtParts.push(`Gốc: ${formatVND(row.duePrincipalAmt)}`);
    if (row.dueInterestAmt) amtParts.push(`Lãi: ${formatVND(row.dueInterestAmt)}`);
    const amtLine = amtParts.length ? ` (${amtParts.join(' | ')})` : '';
    const text = `Em chào anh/chị ${row.customerName}, em ở Agribank xin nhắc lịch trả nợ ${row.dueLabel} đến hạn ngày ${dueStr}${amtLine} cho khế ước ${row.ldsNo}. Anh/chị thu xếp nộp tiền vào tài khoản trước giờ giao dịch để tránh phát sinh quá hạn nhé ạ. Em cảm ơn!`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLds(row.ldsNo);
      setTimeout(() => setCopiedLds(null), 1800);
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  const renderDueBadge = (row: Table1Row) => {
    if (row.dueLabel === 'Gốc & Lãi') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[11px] font-bold">
          Gốc & Lãi
        </span>
      );
    }
    if (row.dueLabel === 'Gốc') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[11px] font-bold">
          Gốc
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 text-[11px] font-bold">
        Lãi
      </span>
    );
  };

  const lavStatusStyles: Record<LavStatus, { rowBg: string; badge: string; label: string }> = {
    OVERDUE: {
      rowBg: 'bg-red-50/90 border-red-200',
      badge: 'bg-red-600 text-white',
      label: 'Quá hạn',
    },
    THIS_MONTH: {
      rowBg: 'bg-orange-50/90 border-orange-200',
      badge: 'bg-orange-500 text-white',
      label: 'Tháng này',
    },
    NEXT_MONTH: {
      rowBg: 'bg-amber-50/90 border-amber-200',
      badge: 'bg-amber-400 text-slate-950',
      label: 'Tháng sau',
    },
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col safe-bottom">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 bg-[#8B1D3B] text-white px-3 md:px-5 py-3 safe-top shadow-md">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/15 active:bg-white/25 text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight">
              4. Quản lý khoản vay
            </h1>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Scope Switch */}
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
              title="Ẩn/Hiện số liệu nhạy cảm"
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
              className="px-2.5 py-2 rounded-xl bg-white/15 active:bg-white/25 text-xs font-bold flex items-center gap-1"
              title="Nạp file .XLS từ máy"
            >
              <Upload className="w-4 h-4" />
              <span className="hidden md:inline">Nạp .XLS</span>
            </button>

            {hasGasConfigured && (
              <button
                type="button"
                disabled={syncing}
                onClick={onSyncDrive}
                className="p-2 rounded-xl bg-white/15 active:bg-white/25 disabled:opacity-50"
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

            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="px-3 py-2 rounded-xl bg-emerald-500 active:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Đang xuất...' : 'Xuất Excel'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-5 py-4 space-y-5">
        {fallbackScopeUsed && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              File đang nạp chỉ có 1 CBTD và chưa khớp mã cấu hình — đang hiển thị toàn bộ dữ liệu
              trong file.
            </span>
          </div>
        )}

        {/* KPI Bar (4 thẻ to) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">Khách hàng (CIF)</div>
            <div className="text-xl md:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {kpi.totalCustomers}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Cá nhân: <b>{kpi.individualCustomers}</b> • Tổ chức: <b>{kpi.orgCustomers}</b>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-500">Hợp đồng & Khế ước</div>
            <div className="text-xl md:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {kpi.totalLavs} LAV <span className="text-sm font-semibold text-slate-500">/ {kpi.totalLdss} LDS</span>
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              LAV cần xử lý: <b>{kpi.expiringLavs}</b>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setT1Filter((f) => (f === 'BAD_DEBT' ? 'ALL' : 'BAD_DEBT'))}
            className={`text-left rounded-2xl border p-3.5 shadow-sm transition-colors ${
              t1Filter === 'BAD_DEBT'
                ? 'bg-red-50 border-red-400'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-[11px] font-bold uppercase text-slate-500">
              Tổng Dư nợ & Nợ xấu (N3–5)
            </div>
            <div className="text-xl md:text-2xl font-extrabold text-[#8B1D3B] tabular-nums mt-0.5">
              {formatMillionOrBillion(kpi.totalBalance, privacyMode)}
            </div>
            <div className="text-xs mt-1 tabular-nums">
              <span className={kpi.badDebtLdss > 0 ? 'text-red-700 font-bold' : 'text-emerald-700'}>
                Nợ xấu: {kpi.badDebtLdss} LDS ({kpi.badDebtRatio.toFixed(2)}%)
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setT1Filter((f) => (f === 'OVERDUE' ? 'ALL' : 'OVERDUE'))}
            className={`text-left rounded-2xl border p-3.5 shadow-sm transition-colors ${
              t1Filter === 'OVERDUE'
                ? 'bg-red-50 border-red-400'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-[11px] font-bold uppercase text-slate-500">
              LDS cần đôn đốc (Bảng 1)
            </div>
            <div className="text-xl md:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {table1Rows.length} món
            </div>
            <div className="text-xs mt-1 tabular-nums flex items-center gap-2">
              <span className="text-red-600 font-bold">🔴 Quá hạn: {kpi.overdueLdss}</span>
              <span className="text-orange-600 font-bold">🟠 Tháng này: {kpi.thisMonthLdss}</span>
            </div>
          </button>
        </section>

        {/* Search & Quick Filters */}
        <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm tên khách hàng (không dấu), CIF, số LAV, số LDS..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-base focus:outline-none focus:bg-white focus:border-[#8B1D3B]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['ALL', `Tất cả (${table1Rows.length})`],
                ['OVERDUE', `🔴 Quá hạn (${kpi.overdueLdss})`],
                ['THIS_MONTH', `🟠 Tháng này (${kpi.thisMonthLdss})`],
                ['UNREMINDED', 'Chưa nhắc'],
                ['CA_NHAN', 'Cá nhân'],
                ['TO_CHUC', 'Tổ chức'],
                ['BAD_DEBT', `Nợ xấu (${kpi.badDebtLdss})`],
              ] as Array<[Table1Filter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setT1Filter(key)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  t1Filter === key
                    ? 'bg-[#8B1D3B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* BẢNG 1: NHỮNG LDS ĐẾN HẠN */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base md:text-lg font-extrabold text-slate-900">
              Bảng 1: Những LDS đến hạn ({filteredT1.length})
            </h2>
            <span className="text-xs text-slate-500">Mốc: đến hết tháng hiện tại</span>
          </div>

          {filteredT1.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Không có LDS nào khớp điều kiện lọc.
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filteredT1.map((row) => {
                  const rem = reminders[row.ldsNo];
                  const isEditing = editingLds === row.ldsNo;
                  return (
                    <div
                      key={row.ldsNo}
                      className={`rounded-2xl border p-3.5 shadow-sm space-y-2.5 ${
                        row.isOverdue
                          ? 'bg-red-50/70 border-red-200'
                          : row.isDueToday
                            ? 'bg-orange-50/70 border-orange-200'
                            : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-sm font-extrabold tabular-nums ${
                                row.isOverdue
                                  ? 'text-red-700'
                                  : row.isDueToday
                                    ? 'text-orange-700'
                                    : 'text-slate-900'
                              }`}
                            >
                              {formatShortDateVN(row.earliestDate, todayISO)}
                            </span>
                            {renderDueBadge(row)}
                            {row.mismatchNote && (
                              <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                                {row.mismatchNote}
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-base text-slate-900 mt-1">
                            {maskCustomerName(row.customerName, privacyMode)}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            Ngày LDS: {formatDateVN(row.ldsDate)} •{' '}
                            {row.customerType === 'CA_NHAN' ? 'Cá nhân' : 'Tổ chức'}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-sm text-[#8B1D3B] tabular-nums">
                            {formatVND(row.balance, privacyMode)}
                          </div>
                          <div className="mt-1 flex items-center justify-end gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                row.isBadDebt
                                  ? 'bg-red-600 text-white'
                                  : row.debtGroup === 2
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {row.debtGroupLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-500 font-mono flex items-center justify-between">
                        <span>LDS: {row.ldsNo}</span>
                        {row.phone && <span>SĐT: {maskPhone(row.phone, privacyMode)}</span>}
                      </div>

                      {rem?.note || rem?.promisedDate ? (
                        <div className="text-xs bg-white/80 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700">
                          {rem.promisedDate && (
                            <span className="font-bold text-emerald-700 mr-2">
                              Hẹn: {formatDateVN(rem.promisedDate)}
                            </span>
                          )}
                          {rem.note}
                        </div>
                      ) : null}

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleReminded(row)}
                          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 border ${
                            rem?.reminded
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {rem?.reminded ? 'Đã nhắc' : 'Tích nhắc'}
                        </button>

                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingLds(null) : openNoteEditor(row))}
                          className="py-2 px-2.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700"
                        >
                          Hẹn/Note
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyZalo(row)}
                          className="py-2 px-2.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-sky-700 flex items-center gap-1"
                        >
                          {copiedLds === row.ldsNo ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Zalo
                        </button>

                        {row.phone && (
                          <a
                            href={`tel:${row.phone}`}
                            className="py-2 px-2.5 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Gọi
                          </a>
                        )}
                      </div>

                      {isEditing && (
                        <div className="p-3 rounded-xl bg-white border border-rose-200 space-y-2">
                          <input
                            type="date"
                            value={draftPromised}
                            onChange={(e) => setDraftPromised(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-base"
                          />
                          <input
                            type="text"
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Ghi chú hẹn trả..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-base"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingLds(null)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              onClick={() => saveNoteEditor(row.ldsNo)}
                              className="px-3 py-1.5 rounded-lg bg-[#8B1D3B] text-white text-xs font-bold"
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

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 text-xs uppercase">
                        <th className="py-3 px-3 font-bold">Ngày đến hạn</th>
                        <th className="py-3 px-3 font-bold">Khách hàng & Ngày LDS</th>
                        <th className="py-3 px-3 font-bold">Loại KH</th>
                        <th className="py-3 px-3 font-bold">Số LDS</th>
                        <th className="py-3 px-3 font-bold text-right">Dư nợ</th>
                        <th className="py-3 px-3 font-bold text-center">Nhóm nợ</th>
                        <th className="py-3 px-3 font-bold text-center">Tác nghiệp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredT1.map((row) => {
                        const rem = reminders[row.ldsNo];
                        const isEditing = editingLds === row.ldsNo;
                        return (
                          <tr
                            key={row.ldsNo}
                            className={
                              row.isOverdue
                                ? 'bg-red-50/70 hover:bg-red-50'
                                : row.isDueToday
                                  ? 'bg-orange-50/70 hover:bg-orange-50'
                                  : 'hover:bg-slate-50'
                            }
                          >
                            <td className="py-3 px-3 whitespace-nowrap align-top">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-extrabold tabular-nums ${
                                    row.isOverdue
                                      ? 'text-red-700'
                                      : row.isDueToday
                                        ? 'text-orange-700'
                                        : 'text-slate-900'
                                  }`}
                                >
                                  {formatDateVN(row.earliestDate)}
                                </span>
                                {renderDueBadge(row)}
                              </div>
                              {row.mismatchNote && (
                                <div className="text-xs font-semibold text-amber-800 mt-0.5">
                                  {row.mismatchNote}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 align-top">
                              <div className="font-bold text-slate-900">
                                {maskCustomerName(row.customerName, privacyMode)}
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                                Ngày LDS: {formatDateVN(row.ldsDate)}
                              </div>
                              {(rem?.note || rem?.promisedDate) && (
                                <div className="text-xs text-emerald-800 mt-1">
                                  {rem.promisedDate ? `Hẹn ${formatDateVN(rem.promisedDate)}: ` : ''}
                                  {rem.note}
                                </div>
                              )}
                              {isEditing && (
                                <div className="mt-2 p-2.5 rounded-xl bg-white border border-rose-200 flex items-center gap-2">
                                  <input
                                    type="date"
                                    value={draftPromised}
                                    onChange={(e) => setDraftPromised(e.target.value)}
                                    className="px-2 py-1 rounded border border-slate-300 text-sm"
                                  />
                                  <input
                                    type="text"
                                    value={draftNote}
                                    onChange={(e) => setDraftNote(e.target.value)}
                                    placeholder="Ghi chú..."
                                    className="flex-1 px-2 py-1 rounded border border-slate-300 text-sm"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => saveNoteEditor(row.ldsNo)}
                                    className="px-3 py-1 rounded bg-[#8B1D3B] text-white text-xs font-bold"
                                  >
                                    Lưu
                                  </button>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap align-top text-xs font-semibold text-slate-600">
                              {row.customerType === 'CA_NHAN' ? 'Cá nhân' : 'Tổ chức'}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap align-top font-mono text-xs text-slate-700">
                              {row.ldsNo}
                              {row.phone && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {maskPhone(row.phone, privacyMode)}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap align-top text-right font-bold tabular-nums text-slate-900">
                              {formatVND(row.balance, privacyMode)}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap align-top text-center">
                              <span
                                className={`px-2 py-0.5 rounded-md text-xs font-bold ${
                                  row.isBadDebt
                                    ? 'bg-red-600 text-white'
                                    : row.debtGroup === 2
                                      ? 'bg-amber-400 text-slate-950'
                                      : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {row.debtGroupLabel}
                              </span>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap align-top text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleReminded(row)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                                    rem?.reminded
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-white border-slate-300 text-slate-700'
                                  }`}
                                >
                                  {rem?.reminded ? '✓ Đã nhắc' : 'Nhắc'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing ? setEditingLds(null) : openNoteEditor(row)
                                  }
                                  className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700"
                                >
                                  Note
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyZalo(row)}
                                  title="Copy mẫu tin Zalo"
                                  className="p-1.5 rounded-lg bg-white border border-slate-300 text-sky-700"
                                >
                                  {copiedLds === row.ldsNo ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>

        {/* BẢNG 2: CÁC LAV QUÁ HẠN & SẮP HẾT HẠN */}
        <section className="space-y-2.5 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-base md:text-lg font-extrabold text-slate-900">
              Bảng 2: Các LAV quá hạn & sắp hết hạn ({filteredT2.length})
            </h2>

            {/* 4 nút lọc bắt buộc */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['ALL', `Tất cả (${t2Counts.all})`],
                  ['OVERDUE', `🔴 Quá hạn (${t2Counts.overdue})`],
                  ['THIS_MONTH', `🟠 Tháng này (${t2Counts.thisMonth})`],
                  ['NEXT_MONTH', `🟡 Tháng sau (${t2Counts.nextMonth})`],
                ] as Array<[Table2Filter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setT2Filter(key)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    t2Filter === key
                      ? 'bg-[#8B1D3B] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredT2.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
              Không có LAV nào quá hạn hoặc hết hạn trong tháng này / tháng sau.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredT2.map((lav) => {
                const st = lavStatusStyles[lav.status];
                const isExpanded = expandedLav === lav.lavNo;
                return (
                  <div key={lav.lavNo} className={`rounded-2xl border p-3.5 shadow-sm ${st.rowBg}`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${st.badge}`}>
                            {st.label}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {lav.lavNo}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/80 text-slate-700 text-[11px] font-semibold border border-slate-200">
                            {lav.ldsCount} LDS
                          </span>
                        </div>

                        <div className="font-bold text-sm md:text-base text-slate-900">
                          {maskCustomerName(lav.customerName, privacyMode)}{' '}
                          <span className="text-xs font-normal text-slate-600">
                            ({lav.customerType === 'CA_NHAN' ? 'Cá nhân' : 'Tổ chức'})
                          </span>
                        </div>

                        <div className="text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                          <span>Ngày LAV: <b>{formatDateVN(lav.lavDate)}</b></span>
                          <span>Hết hạn LAV: <b>{formatDateVN(lav.lavMaturityDate)}</b></span>
                          <span>Loại vay: <b>{lav.loanType}</b></span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:flex-col md:items-end gap-2">
                        <div className="text-base md:text-lg font-extrabold text-[#8B1D3B] tabular-nums">
                          {formatVND(lav.totalBalance, privacyMode)}
                        </div>
                        {lav.ldsCount > 1 && (
                          <button
                            type="button"
                            onClick={() => setExpandedLav(isExpanded ? null : lav.lavNo)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 bg-white/80 px-2.5 py-1 rounded-lg border border-slate-300"
                          >
                            {isExpanded ? 'Ẩn LDS' : `Xem ${lav.ldsCount} LDS`}
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-2.5 border-t border-black/10 space-y-1.5">
                        {lav.ldsItems.map((sub) => (
                          <div
                            key={sub.ldsNo}
                            className="flex items-center justify-between text-xs bg-white/85 px-3 py-2 rounded-xl"
                          >
                            <div>
                              <span className="font-mono font-bold">{sub.ldsNo}</span>
                              <span className="text-slate-500 ml-2">
                                (Giải ngân: {formatDateVN(sub.ldsDate)})
                              </span>
                            </div>
                            <span className="font-bold tabular-nums">
                              {formatVND(sub.balance, privacyMode)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
