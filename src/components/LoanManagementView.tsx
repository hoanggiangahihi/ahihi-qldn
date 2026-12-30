import { useEffect, useMemo, useRef, useState } from 'react';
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
  Users,
  NotebookPen,
  Plus,
  Circle,
  ShieldCheck,
} from 'lucide-react';
import type {
  LoanNote,
  LoanRecord,
  LavStatus,
  LoanTermKey,
  OfficerSummary,
  PortfolioBreakdown,
  PortfolioKpi,
  ReminderStatus,
  ScopeMode,
  SectorTT15Stat,
  Table1Row,
  Table2Row,
} from '../types/loan';
import type { CollateralRecord } from '../types/postLoan';
import {
  formatBillionVN,
  formatDateVN,
  formatMillionOrBillion,
  formatPercentVN,
  formatRateVN,
  formatShortDateVN,
  formatVND,
  maskCustomerName,
  maskPhone,
  removeDiacritics,
} from '../utils/vn';
import {
  formatCollateralAreaM2,
  getCustomerCollaterals,
  resolveCollateralForCustomer,
} from '../utils/loanEngine';
import { exportLoanReportExcel } from '../utils/excelExport';
import { LoanNoteModal, type LoanNoteTarget } from './LoanNoteModal';
import {
  LOAN_NOTE_CATEGORY_LABELS,
  getActiveLoanNotes,
  getUpcomingLoanNoteReminders,
  isNoteSettled,
} from '../utils/loanNotesEngine';

interface LoanManagementViewProps {
  readOnly?: boolean;
  scope: ScopeMode;
  onChangeScope: (s: ScopeMode) => void;
  officers: OfficerSummary[];
  selectedOfficer: string;
  onChangeOfficer: (code: string) => void;
  scopeLabel: string;
  fallbackScopeUsed: boolean;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  kpi: PortfolioKpi;
  breakdown: PortfolioBreakdown;
  table1Rows: Table1Row[];
  table2Rows: Table2Row[];
  reminders: Record<string, ReminderStatus>;
  onSaveReminder: (rem: ReminderStatus) => Promise<void>;
  onBack: () => void;
  onOpenAi: () => void;
  onImportLocalFiles: (files: FileList) => Promise<void>;
  onSyncDrive: () => Promise<string | void>;
  hasGasConfigured: boolean;
  syncing: boolean;
  todayISO: string;
  allScopedLoans: LoanRecord[];
  collaterals?: CollateralRecord[];
  loanNotes: LoanNote[];
  customDocTypes: string[];
  onSaveLoanNote: (note: LoanNote) => Promise<void>;
  onAddCustomDocType: (label: string) => Promise<void>;
  jumpTarget?: { tab?: 'NEED' | 'ALL' | 'NOTES'; search?: string; cif?: string; nonce: number } | null;
}

type MainTab = 'NEED' | 'ALL' | 'NOTES';
type NotesFilter = 'ALL' | 'DON_DOC' | 'KHOI_KIEN' | 'CHUNG' | 'UPCOMING' | 'OPEN' | 'SETTLED';

type Table1Filter = 'ALL' | 'OVERDUE' | 'THIS_MONTH' | 'CA_NHAN' | 'TO_CHUC' | 'BAD_DEBT' | 'UNREMINDED';
type Table2Filter = 'ALL' | LavStatus;

export function LoanManagementView({
  readOnly = false,
  scope,
  onChangeScope,
  officers,
  selectedOfficer,
  onChangeOfficer,
  scopeLabel,
  fallbackScopeUsed,
  privacyMode,
  onTogglePrivacy,
  kpi,
  breakdown,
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
  allScopedLoans,
  collaterals = [],
  loanNotes,
  customDocTypes,
  onSaveLoanNote,
  onAddCustomDocType,
  jumpTarget,
}: LoanManagementViewProps) {
  const [searchText, setSearchText] = useState('');
  const [t1Filter, setT1Filter] = useState<Table1Filter>('ALL');
  const [t2Filter, setT2Filter] = useState<Table2Filter>('ALL');
  const [editingLds, setEditingLds] = useState<string | null>(null);
  const [draftPromised, setDraftPromised] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [copiedLds, setCopiedLds] = useState<string | null>(null);
  const [expandedLav, setExpandedLav] = useState<string | null>(null);
  const [sectorExpanded, setSectorExpanded] = useState(false);
  const [expandedSectorLabel, setExpandedSectorLabel] = useState<string | null>(null);
  const [officerTableOpen, setOfficerTableOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [mainTab, setMainTab] = useState<MainTab>('NEED');
  const [notesFilter, setNotesFilter] = useState<NotesFilter>('ALL');
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteTarget, setNoteTarget] = useState<LoanNoteTarget | null>(null);
  const [expandedCif, setExpandedCif] = useState<string | null>(null);
  const [collapsedWhenSearching, setCollapsedWhenSearching] = useState<Record<string, boolean>>({});

  const qNorm = useMemo(() => removeDiacritics(searchText), [searchText]);

  useEffect(() => {
    setCollapsedWhenSearching({});
  }, [qNorm]);

  useEffect(() => {
    if (!jumpTarget) return;
    if (jumpTarget.tab) setMainTab(jumpTarget.tab);
    if (jumpTarget.search !== undefined) setSearchText(jumpTarget.search);
    if (jumpTarget.cif) setExpandedCif(jumpTarget.cif);
  }, [jumpTarget?.nonce]);

  const hasExtendedSkDnFields = useMemo(
    () => allScopedLoans.some((l) => Boolean(l.customerAddress || l.udpCode1 || l.udpCode2)),
    [allScopedLoans]
  );

  const hasExtendedCollateralFields = useMemo(
    () =>
      collaterals.some((c) => Boolean(c.serialNo || (c.area ?? 0) > 0)) &&
      collaterals.some((c) => (c.guaranteeScope ?? 0) > 0),
    [collaterals]
  );

  const hasAnyDueAmounts = useMemo(
    () =>
      table1Rows.some(
        (r) =>
          (r.displayPrincipalAmt ?? 0) > 0 || (r.displayInterestAmt ?? 0) > 0
      ),
    [table1Rows]
  );

  const collateralsByCif = useMemo(() => {
    const map = new Map<string, CollateralRecord[]>();
    if (collaterals.length === 0) return map;
    const seenCifs = new Set<string>();
    for (const l of allScopedLoans) {
      const cif = (l.cif || '').trim();
      if (!cif || seenCifs.has(cif)) continue;
      seenCifs.add(cif);
      const list = getCustomerCollaterals(collaterals, cif);
      if (list.length > 0) map.set(cif, list);
    }
    return map;
  }, [allScopedLoans, collaterals]);

  const activeNotes = useMemo(() => getActiveLoanNotes(loanNotes), [loanNotes]);

  const notesByLds = useMemo(() => {
    const map = new Map<string, LoanNote[]>();
    for (const n of activeNotes) {
      if (n.targetLevel === 'LDS' && n.ldsNo) {
        const arr = map.get(n.ldsNo) || [];
        arr.push(n);
        map.set(n.ldsNo, arr);
      }
    }
    return map;
  }, [activeNotes]);

  const notesCountByCif = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of activeNotes) map.set(n.cif, (map.get(n.cif) || 0) + 1);
    return map;
  }, [activeNotes]);

  const openNotes = (target: LoanNoteTarget | null) => {
    setNoteTarget(target);
    setNoteModalOpen(true);
  };

  const upcomingCount = useMemo(
    () => getUpcomingLoanNoteReminders(activeNotes, todayISO).length,
    [activeNotes, todayISO]
  );

  const renderLdsNoteSummary = (ldsNo: string) => {
    if (readOnly) return null;
    const list = notesByLds.get(ldsNo);
    if (!list || list.length === 0) return null;
    return (
      <div className="text-xs bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 text-amber-900 mt-1">
        <b>📝 {list.length} ghi chú</b> — mới nhất: {list[0].title}
      </div>
    );
  };

  const customerGroups = useMemo(() => {
    const map = new Map<
      string,
      { cif: string; name: string; address: string; loans: LoanRecord[] }
    >();
    for (const l of allScopedLoans) {
      const key = l.cif || l.customerName;
      let g = map.get(key);
      if (!g) {
        g = { cif: l.cif, name: l.customerName, address: l.customerAddress || '', loans: [] };
        map.set(key, g);
      } else if (!g.address && l.customerAddress) {
        g.address = l.customerAddress;
      }
      g.loans.push(l);
    }
    const q = qNorm;
    return Array.from(map.values())
      .filter((g) => {
        if (!q) return true;
        const custCols = collateralsByCif.get((g.cif || '').trim()) || [];
        const hay = removeDiacritics(
          `${g.name} ${g.cif} ${g.address} ${g.loans
            .map(
              (x) =>
                `${x.ldsNo} ${x.lavNo} ${x.loanPurpose || ''} ${x.udpCode1 || ''} ${x.udpCode2 || ''} ${x.customerAddress || ''} ${x.phone || ''}`
            )
            .join(' ')} ${custCols
            .map((c) => `${c.clno} ${c.serialNo || ''} ${c.ownerName || ''} ${c.collateralType || ''}`)
            .join(' ')}`
        );
        return hay.includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [allScopedLoans, qNorm, collateralsByCif]);

  const filteredNotesList = useMemo(() => {
    const upcomingIds = new Set(
      getUpcomingLoanNoteReminders(activeNotes, todayISO).map((n) => n.id)
    );
    return activeNotes.filter((n) => {
      if (notesFilter === 'DON_DOC' || notesFilter === 'KHOI_KIEN' || notesFilter === 'CHUNG') {
        if (n.category !== notesFilter) return false;
      }
      if (notesFilter === 'UPCOMING' && !upcomingIds.has(n.id)) return false;
      if (notesFilter === 'OPEN' && n.done) return false;
      if (notesFilter === 'SETTLED' && !isNoteSettled(n, allScopedLoans)) return false;
      if (!qNorm) return true;
      return removeDiacritics(
        `${n.customerName} ${n.cif} ${n.title} ${n.content} ${n.ldsNo || ''} ${n.lavNo || ''}`
      ).includes(qNorm);
    });
  }, [activeNotes, notesFilter, qNorm, allScopedLoans, todayISO]);

  const showToast = (msg: string, ms = 6000) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), ms);
  };


  const filteredT1 = useMemo(() => {
    return table1Rows.filter((r) => {
      if (t1Filter === 'OVERDUE' && !r.isOverdue) return false;
      if (t1Filter === 'THIS_MONTH' && r.isOverdue) return false;
      if (t1Filter === 'CA_NHAN' && r.customerType !== 'CA_NHAN') return false;
      if (t1Filter === 'TO_CHUC' && r.customerType !== 'TO_CHUC') return false;
      if (t1Filter === 'BAD_DEBT' && !r.isBadDebt) return false;
      if (!readOnly && t1Filter === 'UNREMINDED' && reminders[r.ldsNo]?.reminded) return false;

      if (!qNorm) return true;
      const hay = removeDiacritics(
        `${r.customerName} ${r.cif} ${r.lavNo} ${r.ldsNo} ${r.phone || ''} ${r.officerName} ${r.officerCode}`
      );
      return hay.includes(qNorm);
    });
  }, [table1Rows, t1Filter, qNorm, reminders, readOnly]);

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
        `${lav.customerName} ${lav.cif} ${lav.lavNo} ${lav.loanType} ${lav.officerName} ${lav.officerCode}`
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
        scopeLabel,
        todayISO,
        breakdown,
        loanNotes: readOnly ? [] : activeNotes,
        isViewer: readOnly,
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
    const prinAmt = row.displayPrincipalAmt ?? row.duePrincipalAmt;
    const intAmt = row.displayInterestAmt ?? row.dueInterestAmt;
    const totalAmt =
      row.displayTotalDueAmt ??
      (prinAmt && intAmt ? prinAmt + intAmt : undefined);
    const amtParts: string[] = [];
    if (prinAmt) amtParts.push(`Gốc: ${formatVND(prinAmt)}`);
    if (intAmt) amtParts.push(`Lãi: ${formatVND(intAmt)}`);
    if (totalAmt) amtParts.push(`Tổng: ${formatVND(totalAmt)}`);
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

  const renderDueAmounts = (row: Table1Row, compact = false) => {
    const hasPrin = (row.displayPrincipalAmt ?? 0) > 0;
    const hasInt = (row.displayInterestAmt ?? 0) > 0;
    const hasTotal = (row.displayTotalDueAmt ?? 0) > 0;
    if (!hasPrin && !hasInt) return null;

    const prinDateMismatch =
      hasPrin && row.duePrincipalDate && row.duePrincipalDate !== row.nextPrincipalDate;
    const intDateMismatch =
      hasInt && row.dueInterestDate && row.dueInterestDate !== row.nextInterestDate;

    return (
      <div
        className={`rounded-xl bg-white/85 border border-slate-200/90 px-2.5 py-1.5 text-[11px] tabular-nums space-y-0.5 ${
          compact ? 'text-right' : ''
        }`}
      >
        {hasPrin && (
          <div className="flex items-center justify-between gap-2 text-sky-900">
            <span className="font-semibold">Gốc:</span>
            <span className="font-bold">
              {formatVND(row.displayPrincipalAmt || 0, privacyMode)}
              {prinDateMismatch && (
                <span className="ml-1 text-[10px] font-normal text-amber-700">
                  (kỳ lnma {formatShortDateVN(row.duePrincipalDate || '', todayISO)})
                </span>
              )}
            </span>
          </div>
        )}
        {hasInt && (
          <div className="flex items-center justify-between gap-2 text-teal-900">
            <span className="font-semibold">Lãi:</span>
            <span className="font-bold">
              {formatVND(row.displayInterestAmt || 0, privacyMode)}
              {intDateMismatch && (
                <span className="ml-1 text-[10px] font-normal text-amber-700">
                  (kỳ lnma {formatShortDateVN(row.dueInterestDate || '', todayISO)})
                </span>
              )}
            </span>
          </div>
        )}
        {hasTotal && (
          <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-200 text-[#8B1D3B]">
            <span className="font-extrabold">Tổng (Gốc + Lãi):</span>
            <span className="font-extrabold">
              {formatVND(row.displayTotalDueAmt || 0, privacyMode)}
            </span>
          </div>
        )}
      </div>
    );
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

  const debtGroupStyle = (group: number) => {
    if (group >= 3) return { dot: 'bg-red-500', bar: 'bg-red-500', text: 'text-red-700' };
    if (group === 2) return { dot: 'bg-amber-400', bar: 'bg-amber-400', text: 'text-amber-700' };
    return { dot: 'bg-emerald-500', bar: 'bg-emerald-500', text: 'text-emerald-700' };
  };

  const termColorMap: Record<LoanTermKey, { dot: string; bar: string }> = {
    THAU_CHI: { dot: 'bg-indigo-500', bar: 'bg-indigo-500' },
    NGAN_HAN: { dot: 'bg-sky-500', bar: 'bg-sky-500' },
    TRUNG_DAI_HAN: { dot: 'bg-[#8B1D3B]', bar: 'bg-[#8B1D3B]' },
  };

  const visibleSectors = sectorExpanded ? breakdown.sectors : breakdown.sectors.slice(0, 2);
  const canExpandSectors = breakdown.sectors.length > 2;
  const totalPgdBalance = useMemo(
    () => officers.reduce((s, o) => s + o.totalBalance, 0),
    [officers]
  );

  const shortOfficerName = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length <= 2) return name;
    return parts.slice(-2).join(' ');
  };

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 glass-header-3d text-white px-3 md:px-5 py-3 safe-top">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-2 glass-header-btn text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight">
              4. Quản lý khoản vay
            </h1>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Scope Switch hoặc Badge Chỉ xem */}
            {readOnly ? (
              <span className="px-3 py-1.5 rounded-full bg-white/15 border border-white/30 text-xs font-extrabold">
                👁️ Chỉ xem
              </span>
            ) : (
              <div className="glass-scope-shell">
                <button
                  type="button"
                  onClick={() => onChangeScope('MINE')}
                  className={scope === 'MINE' ? 'glass-scope-btn-active' : 'glass-scope-btn'}
                >
                  Của tôi
                </button>
                <button
                  type="button"
                  onClick={() => onChangeScope('ALL')}
                  className={scope === 'ALL' ? 'glass-scope-btn-active' : 'glass-scope-btn'}
                >
                  Toàn PGD
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onTogglePrivacy}
              className="p-2 glass-header-btn"
              title="Ẩn/Hiện số liệu nhạy cảm"
            >
              {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>

            {!readOnly && (
              <>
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
                  className="px-2.5 py-2 glass-header-btn text-xs font-bold flex items-center gap-1"
                  title="Nạp file .XLS từ máy"
                >
                  <Upload className="w-4 h-4" />
                  <span className="hidden md:inline">Nạp .XLS</span>
                </button>
              </>
            )}

            {hasGasConfigured && (
              <button
                type="button"
                disabled={syncing}
                onClick={async () => {
                  try {
                    const msg = await onSyncDrive();
                    showToast(msg || 'Đã đồng bộ Drive.', 6500);
                  } catch (err) {
                    showToast(
                      `Lỗi đồng bộ Drive: ${err instanceof Error ? err.message : 'Không xác định'}`,
                      7000
                    );
                  }
                }}
                className="p-2 glass-header-btn"
                title="Đồng bộ Drive"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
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

            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="px-3 py-2 rounded-2xl bg-emerald-500/95 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 border border-white/40 shadow-md transition-transform active:scale-95 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? 'Đang xuất...' : 'Xuất Excel'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-5 py-4 pb-28 space-y-5">
        {fallbackScopeUsed && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              File đang nạp chỉ có 1 CBTD và chưa khớp mã cấu hình — đang hiển thị toàn bộ dữ liệu
              trong file.
            </span>
          </div>
        )}

        {/* Bộ lọc & So sánh theo CBTD (dành cho Trưởng/Phó phòng & chế độ Toàn PGD) */}
        {(readOnly || scope === 'ALL') && officers.length > 0 && (
          <section className="glass-surface-card rounded-3xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#8B1D3B]">
                <Users className="w-4 h-4" />
                <span>Lọc theo Cán bộ tín dụng (CBTD)</span>
              </div>
              <div className="flex items-center gap-1.5">
                {selectedOfficer && (
                  <button
                    type="button"
                    onClick={() => onChangeOfficer('')}
                    className="px-2.5 py-1 rounded-full bg-rose-100 text-[#8B1D3B] text-[11px] font-bold"
                  >
                    Xem toàn PGD
                  </button>
                )}
                {officers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setOfficerTableOpen((v) => !v)}
                    className="px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    {officerTableOpen ? 'Thu gọn bảng CBTD' : `So sánh ${officers.length} CBTD`}
                    {officerTableOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <select
              aria-label="Chọn Cán bộ tín dụng"
              value={selectedOfficer}
              onChange={(e) => onChangeOfficer(e.target.value)}
              className="w-full px-3 py-2.5 rounded-2xl border border-slate-300 bg-white text-base font-bold text-slate-900 focus:outline-none focus:border-[#8B1D3B]"
            >
              <option value="">
                Toàn PGD — Tất cả CBTD ({officers.length} CBTD •{' '}
                {formatBillionVN(totalPgdBalance, privacyMode)})
              </option>
              {officers.map((o) => (
                <option key={o.officerCode} value={o.officerCode}>
                  {o.officerName}
                  {!o.officerCode.startsWith('NAME:') ? ` (${o.officerCode})` : ''} —{' '}
                  {formatBillionVN(o.totalBalance, privacyMode)} • {o.customerCount} KH
                  {o.overdueLdss > 0 ? ` • ${o.overdueLdss} QH` : ''}
                </option>
              ))}
            </select>

            {/* Quick-select chips */}
            {officers.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto py-1 px-0.5">
                <button
                  type="button"
                  onClick={() => onChangeOfficer('')}
                  className={`shrink-0 px-3 py-1.5 text-xs font-bold ${
                    selectedOfficer === '' ? 'glass-pill-active' : 'glass-pill'
                  }`}
                >
                  Tất cả ({officers.length})
                </button>
                {officers.map((o) => {
                  const active = selectedOfficer === o.officerCode;
                  return (
                    <button
                      key={o.officerCode}
                      type="button"
                      onClick={() => onChangeOfficer(active ? '' : o.officerCode)}
                      className={`shrink-0 px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                        active ? 'glass-pill-active' : 'glass-pill'
                      }`}
                    >
                      <span>{shortOfficerName(o.officerName)}</span>
                      <span className="opacity-80 tabular-nums">
                        {formatBillionVN(o.totalBalance, privacyMode)}
                      </span>
                      {o.overdueLdss > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                            active ? 'bg-white text-[#8B1D3B]' : 'bg-red-600 text-white'
                          }`}
                        >
                          {o.overdueLdss}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bảng so sánh nhanh theo CBTD */}
            {officerTableOpen && officers.length > 1 && (
              <>
                <div className="space-y-2 md:hidden pt-1">
                  {officers.map((o) => {
                    const active = selectedOfficer === o.officerCode;
                    const share = totalPgdBalance > 0 ? (o.totalBalance / totalPgdBalance) * 100 : 0;
                    return (
                      <button
                        key={o.officerCode}
                        type="button"
                        onClick={() => onChangeOfficer(active ? '' : o.officerCode)}
                        className={`w-full text-left rounded-2xl border p-3 transition-colors ${
                          active
                            ? 'bg-rose-50 border-[#8B1D3B]'
                            : 'bg-white/90 border-slate-200 hover:bg-rose-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-xs text-slate-900">
                            {o.officerName}
                            {!o.officerCode.startsWith('NAME:') && (
                              <span className="ml-1 font-mono text-[11px] text-slate-500">
                                ({o.officerCode})
                              </span>
                            )}
                          </div>
                          <div className="font-extrabold text-xs text-[#8B1D3B] tabular-nums">
                            {formatBillionVN(o.totalBalance, privacyMode)} ({formatPercentVN(share, privacyMode)})
                          </div>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 tabular-nums">
                          <span>{o.customerCount} KH • {o.ldsCount} LDS</span>
                          {o.group2Balance > 0 && (
                            <span className="text-amber-700 font-semibold">
                              N2: {formatBillionVN(o.group2Balance, privacyMode)}
                            </span>
                          )}
                          {o.badDebtBalance > 0 && (
                            <span className="text-red-700 font-semibold">
                              NX: {formatBillionVN(o.badDebtBalance, privacyMode)} ({formatPercentVN(o.badDebtRatio, privacyMode)})
                            </span>
                          )}
                          {o.overdueLdss > 0 && (
                            <span className="text-red-700 font-bold">🔴 {o.overdueLdss} quá hạn</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase text-[11px]">
                        <th className="py-2 px-3 font-bold">CBTD</th>
                        <th className="py-2 px-2.5 text-right font-bold">KH</th>
                        <th className="py-2 px-2.5 text-right font-bold">LDS</th>
                        <th className="py-2 px-3 text-right font-bold">Dư nợ</th>
                        <th className="py-2 px-2.5 text-right font-bold">Tỷ trọng</th>
                        <th className="py-2 px-2.5 text-right font-bold">Nhóm 2</th>
                        <th className="py-2 px-2.5 text-right font-bold">Nợ xấu (N3–5)</th>
                        <th className="py-2 px-3 text-right font-bold">Quá hạn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {officers.map((o) => {
                        const active = selectedOfficer === o.officerCode;
                        const share = totalPgdBalance > 0 ? (o.totalBalance / totalPgdBalance) * 100 : 0;
                        return (
                          <tr
                            key={o.officerCode}
                            onClick={() => onChangeOfficer(active ? '' : o.officerCode)}
                            className={`cursor-pointer transition-colors ${
                              active ? 'bg-rose-50 font-semibold' : 'hover:bg-rose-50/40'
                            }`}
                          >
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {o.officerName}
                              {!o.officerCode.startsWith('NAME:') && (
                                <span className="ml-1.5 font-mono text-[11px] font-normal text-slate-500">
                                  {o.officerCode}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-right tabular-nums">{o.customerCount}</td>
                            <td className="py-2 px-2.5 text-right tabular-nums">{o.ldsCount}</td>
                            <td className="py-2 px-3 text-right tabular-nums font-extrabold text-[#8B1D3B]">
                              {formatBillionVN(o.totalBalance, privacyMode)}
                            </td>
                            <td className="py-2 px-2.5 text-right tabular-nums font-semibold">
                              {formatPercentVN(share, privacyMode)}
                            </td>
                            <td className="py-2 px-2.5 text-right tabular-nums text-amber-700 font-semibold">
                              {o.group2Balance > 0 ? formatBillionVN(o.group2Balance, privacyMode) : '—'}
                            </td>
                            <td className="py-2 px-2.5 text-right tabular-nums text-red-700 font-semibold">
                              {o.badDebtBalance > 0
                                ? `${formatBillionVN(o.badDebtBalance, privacyMode)} (${formatPercentVN(o.badDebtRatio, privacyMode)})`
                                : '—'}
                            </td>
                            <td className="py-2 px-3 text-right tabular-nums font-bold text-red-700">
                              {o.overdueLdss > 0 ? `🔴 ${o.overdueLdss}` : '0'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {/* KPI Bar (4 thẻ to) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-surface-card rounded-3xl p-3.5">
            <div className="text-[11px] font-bold uppercase text-slate-500">Khách hàng (CIF)</div>
            <div className="text-xl md:text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
              {kpi.totalCustomers}
            </div>
            <div className="text-xs text-slate-600 mt-1 tabular-nums">
              Cá nhân: <b>{kpi.individualCustomers}</b> • Tổ chức: <b>{kpi.orgCustomers}</b>
            </div>
          </div>

          <div className="glass-surface-card rounded-3xl p-3.5">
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
            className={`text-left rounded-3xl border p-3.5 shadow-sm transition-all duration-200 ${
              t1Filter === 'BAD_DEBT'
                ? 'bg-red-50/90 border-red-400 scale-[1.02] shadow-md'
                : 'glass-surface-card hover:scale-[1.01]'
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
            className={`text-left rounded-3xl border p-3.5 shadow-sm transition-all duration-200 ${
              t1Filter === 'OVERDUE'
                ? 'bg-red-50/90 border-red-400 scale-[1.02] shadow-md'
                : 'glass-surface-card hover:scale-[1.01]'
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

        {/* TẦNG BÁO CÁO CƠ CẤU: NHÓM NỢ & DƯ NỢ THEO THỜI HẠN */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Ô 1: NHÓM NỢ */}
          <div className="glass-surface-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase text-slate-500 tracking-wide">
                Nhóm nợ
              </div>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {breakdown.totalLdss} LDS
              </span>
            </div>

            {breakdown.debtGroups.length === 0 ? (
              <div className="text-xs text-slate-400 py-2">Chưa có dữ liệu nhóm nợ.</div>
            ) : (
              <div className="space-y-2.5">
                {breakdown.debtGroups.map((g) => {
                  const st = debtGroupStyle(g.group);
                  const barW = g.balance > 0 ? Math.max(g.ratio, 1.5) : 0;
                  return (
                    <div key={g.group} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs md:text-sm">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                          <span className={`font-bold ${st.text}`}>{g.label}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold tabular-nums">
                            {g.ldsCount} LDS
                          </span>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="font-extrabold text-slate-900">
                            {formatBillionVN(g.balance, privacyMode)}
                          </span>
                          <span className="text-slate-400 mx-1">/</span>
                          <span className="text-xs font-semibold text-slate-600">
                            tỷ lệ {formatPercentVN(g.ratio, privacyMode)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${st.bar}`}
                          style={{ width: `${Math.min(barW, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ô 2: DƯ NỢ THEO THỜI HẠN */}
          <div className="glass-surface-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase text-slate-500 tracking-wide">
                Dư nợ theo thời hạn
              </div>
              <span className="text-xs font-extrabold text-[#8B1D3B] tabular-nums">
                {formatBillionVN(breakdown.totalBalance, privacyMode)}
              </span>
            </div>

            {/* Thanh cơ cấu ngang 3 màu */}
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
              {breakdown.terms.map((t) => {
                if (t.ratio <= 0) return null;
                return (
                  <div
                    key={t.key}
                    className={`h-full ${termColorMap[t.key].bar}`}
                    style={{ width: `${t.ratio}%` }}
                    title={`${t.label}: ${formatPercentVN(t.ratio, privacyMode)}`}
                  />
                );
              })}
            </div>

            <div className="space-y-2">
              {breakdown.terms.map((t) => {
                const isZero = t.balance === 0 && t.ldsCount === 0;
                return (
                  <div
                    key={t.key}
                    className={`flex items-center justify-between gap-2 text-xs md:text-sm ${
                      isZero ? 'text-slate-400' : 'text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isZero ? 'bg-slate-300' : termColorMap[t.key].dot
                        }`}
                      />
                      <span className="font-semibold truncate">{t.label}</span>
                      {t.ldsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold tabular-nums shrink-0">
                          {t.ldsCount} LDS
                        </span>
                      )}
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span className={`font-extrabold ${isZero ? 'text-slate-400' : 'text-slate-900'}`}>
                        {formatBillionVN(t.balance, privacyMode)}
                      </span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className={`text-xs font-semibold ${isZero ? 'text-slate-400' : 'text-slate-600'}`}>
                        tỷ lệ {formatPercentVN(t.ratio, privacyMode)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Ô 3: DƯ NỢ THEO MÃ NGÀNH KINH TẾ (TT 15/2023/TT-NHNN) - THU GỌN MẶC ĐỊNH */}
        <section className="glass-surface-card rounded-3xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-500 tracking-wide">
                Dư nợ theo mã ngành kinh tế (TT 15/2023/TT-NHNN)
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {breakdown.sectors.length} ngành •{' '}
                <b className="text-[#8B1D3B]">{formatBillionVN(breakdown.totalBalance, privacyMode)}</b> •
                LS BQ: <b>{formatRateVN(breakdown.weightedAvgRate)}</b>
                {!sectorExpanded && canExpandSectors && (
                  <span className="text-slate-400"> • Đang hiện Top 2</span>
                )}
              </div>
            </div>

            {canExpandSectors && (
              <button
                type="button"
                onClick={() => setSectorExpanded((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/90 border border-slate-200 text-xs font-bold text-[#8B1D3B] shadow-sm hover:bg-rose-50 transition-colors"
              >
                {sectorExpanded ? (
                  <>
                    Thu gọn
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Xem tất cả ({breakdown.sectors.length})
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>

          {breakdown.totalLdss > 0 && !breakdown.hasSectorData ? (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Dữ liệu hiện tại được nạp từ phiên bản trước nên chưa có 2 cột mã ngành kinh tế (
                <code>fndprpstpcd_code</code>, <code>fndprpstpcd</code>). Hãy bấm{' '}
                <b>Nạp .XLS</b> hoặc <b>Đồng bộ Drive</b> để hiển thị phân loại theo TT 15/2023.
              </span>
            </div>
          ) : breakdown.sectors.length === 0 ? (
            <div className="text-xs text-slate-400 py-2">Chưa có dữ liệu ngành kinh tế.</div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="space-y-2 md:hidden">
                {visibleSectors.map((sec) => {
                  const isOpen = expandedSectorLabel === sec.label;
                  const barW = sec.balance > 0 ? Math.max(sec.ratio, 1.5) : 0;
                  return (
                    <div
                      key={sec.label}
                      className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 space-y-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedSectorLabel(isOpen ? null : sec.label)}
                        className="w-full text-left space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 leading-snug">
                            {sec.label}
                          </span>
                          <span className="text-xs font-extrabold text-[#8B1D3B] tabular-nums shrink-0">
                            {formatBillionVN(sec.balance, privacyMode)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#8B1D3B]"
                            style={{ width: `${Math.min(barW, 100)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
                          <span>
                            {sec.customerCount} KH • {sec.ldsCount} LDS • LS BQ{' '}
                            {formatRateVN(sec.weightedAvgRate)}
                          </span>
                          <span className="font-bold text-slate-800">
                            {formatPercentVN(sec.ratio, privacyMode)}
                          </span>
                        </div>
                        {(sec.group2Balance > 0 || sec.badDebtBalance > 0) && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                            {sec.group2Balance > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold tabular-nums">
                                N2: {formatBillionVN(sec.group2Balance, privacyMode)}
                              </span>
                            )}
                            {sec.badDebtBalance > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold tabular-nums">
                                NX (3–5): {formatBillionVN(sec.badDebtBalance, privacyMode)}
                              </span>
                            )}
                          </div>
                        )}
                      </button>

                      {isOpen && sec.details.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/80 space-y-1">
                          {sec.details.map((det) => (
                            <div
                              key={`${det.sectorCode}-${det.loanPurpose}`}
                              className="flex items-center justify-between gap-2 text-[11px] text-slate-600 bg-slate-50/90 px-2 py-1 rounded-lg"
                            >
                              <span className="truncate">
                                {det.sectorCode ? `[${det.sectorCode}] ` : ''}
                                {det.loanPurpose} ({det.ldsCount})
                              </span>
                              <span className="font-bold text-slate-800 tabular-nums shrink-0">
                                {formatBillionVN(det.balance, privacyMode)} (
                                {formatPercentVN(det.ratio, privacyMode)})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/85">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/90 text-slate-700 text-[11px] uppercase">
                      <th className="py-2.5 px-3 font-bold">
                        Nhóm Ngành Kinh Tế (TT 15/2023/TT-NHNN)
                      </th>
                      <th className="py-2.5 px-2.5 font-bold text-right">Số KH</th>
                      <th className="py-2.5 px-2.5 font-bold text-right">Số LDS</th>
                      <th className="py-2.5 px-3 font-bold text-right">Tổng Dư Nợ</th>
                      <th className="py-2.5 px-2.5 font-bold text-right">Tỷ Trọng</th>
                      <th className="py-2.5 px-2.5 font-bold text-right">Nhóm 2</th>
                      <th className="py-2.5 px-2.5 font-bold text-right">Nợ Xấu (3–5)</th>
                      <th className="py-2.5 px-3 font-bold text-right">LS BQ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleSectors.map((sec) => {
                      const isOpen = expandedSectorLabel === sec.label;
                      return (
                        <FragmentRow
                          key={sec.label}
                          sec={sec}
                          isOpen={isOpen}
                          privacyMode={privacyMode}
                          onToggle={() => setExpandedSectorLabel(isOpen ? null : sec.label)}
                        />
                      );
                    })}
                    {(sectorExpanded || !canExpandSectors) && (
                      <tr className="bg-rose-50/70 font-extrabold text-slate-900">
                        <td className="py-2.5 px-3">TỔNG CỘNG (KH duy nhất toàn danh mục)</td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {breakdown.totalCustomers}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {breakdown.totalLdss}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#8B1D3B]">
                          {formatBillionVN(breakdown.totalBalance, privacyMode)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums">
                          {formatPercentVN(breakdown.totalBalance > 0 ? 100 : 0, privacyMode)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-amber-700">
                          {breakdown.totalGroup2Balance > 0
                            ? formatBillionVN(breakdown.totalGroup2Balance, privacyMode)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right tabular-nums text-red-700">
                          {breakdown.totalBadDebtBalance > 0
                            ? formatBillionVN(breakdown.totalBadDebtBalance, privacyMode)
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {formatRateVN(breakdown.weightedAvgRate)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {!sectorExpanded && canExpandSectors && (
                <button
                  type="button"
                  onClick={() => setSectorExpanded(true)}
                  className="w-full py-2 rounded-xl bg-white/80 hover:bg-rose-50 border border-slate-200 text-xs font-bold text-[#8B1D3B] transition-colors"
                >
                  Xem đầy đủ {breakdown.sectors.length} ngành (còn {breakdown.sectors.length - 2}{' '}
                  ngành khác)
                </button>
              )}
            </>
          )}
        </section>

        {/* Thanh chuyển 3 mục nhỏ */}
        <section className="grid grid-cols-3 gap-2">
          {(
            [
              ['NEED', 'Cần xử lý'],
              ['ALL', 'Tất cả khoản vay'],
              ...(readOnly ? [] : ([['NOTES', `Sổ ghi chú (${activeNotes.length})`]] as Array<[MainTab, string]>)),
            ] as Array<[MainTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMainTab(key)}
              className={`py-2 px-2 text-xs md:text-sm font-bold ${
                mainTab === key ? 'glass-tab-active' : 'glass-tab'
              }`}
            >
              {label}
              {key === 'NOTES' && upcomingCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px]">
                  {upcomingCount}
                </span>
              )}
            </button>
          ))}
        </section>

        {/* Search & Quick Filters */}
        <section className="glass-surface-card rounded-3xl p-3 space-y-1.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm tên khách hàng (không dấu), CIF, số LAV, số LDS..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200/80 bg-white/80 text-base focus:outline-none focus:bg-white focus:border-[#8B1D3B]"
            />
          </div>

          {mainTab === 'NEED' && (
          <div className="flex items-center gap-2 overflow-x-auto py-2 px-1">
            {(
              [
                ['ALL', `Tất cả (${table1Rows.length})`],
                ['OVERDUE', `🔴 Quá hạn (${kpi.overdueLdss})`],
                ['THIS_MONTH', `🟠 Tháng này (${kpi.thisMonthLdss})`],
                ...(readOnly ? [] : ([['UNREMINDED', 'Chưa nhắc']] as Array<[Table1Filter, string]>)),
                ['CA_NHAN', 'Cá nhân'],
                ['TO_CHUC', 'Tổ chức'],
                ['BAD_DEBT', `Nợ xấu (${kpi.badDebtLdss})`],
              ] as Array<[Table1Filter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setT1Filter(key)}
                className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                  t1Filter === key ? 'glass-pill-active' : 'glass-pill'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          )}
        </section>

        {mainTab === 'NEED' && (
        <>
        {/* BẢNG 1: NHỮNG LDS ĐẾN HẠN */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base md:text-lg font-extrabold text-slate-900">
              Bảng 1: Những LDS đến hạn ({filteredT1.length})
            </h2>
            <span className="text-xs text-slate-500">Mốc: đến hết tháng hiện tại</span>
          </div>

          {table1Rows.length > 0 && !hasAnyDueAmounts && (
            <div className="p-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-sky-700 shrink-0" />
              <span>
                Chưa có số tiền Gốc/Lãi đến hạn khớp LDS — hãy nạp thêm file{' '}
                <b>Goc den han_lnma01</b> / <b>Lai den han_lnma01</b> (hoặc Đồng bộ Drive).
              </span>
            </div>
          )}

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

                      <div className="text-[11px] text-slate-500 font-mono flex items-center justify-between gap-2 flex-wrap">
                        <span>LDS: {row.ldsNo}</span>
                        {scope === 'ALL' && row.officerName && (
                          <span className="font-sans font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                            CBTD: {row.officerName}
                          </span>
                        )}
                        {row.phone && <span>SĐT: {maskPhone(row.phone, privacyMode)}</span>}
                      </div>

                      {renderDueAmounts(row)}

                      {!readOnly && (rem?.note || rem?.promisedDate) ? (
                        <div className="text-xs bg-white/80 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700">
                          {rem.promisedDate && (
                            <span className="font-bold text-emerald-700 mr-2">
                              Hẹn: {formatDateVN(rem.promisedDate)}
                            </span>
                          )}
                          {rem.note}
                        </div>
                      ) : null}
                      {renderLdsNoteSummary(row.ldsNo)}

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-1">
                        {!readOnly && (
                          <>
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
                              Hẹn trả
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openNotes({
                                  level: 'LDS',
                                  cif: row.cif,
                                  ldsNo: row.ldsNo,
                                  lavNo: row.lavNo,
                                })
                              }
                              className="py-2 px-2.5 rounded-xl text-xs font-bold bg-amber-50 border border-amber-300 text-amber-900 flex items-center gap-1"
                            >
                              <NotebookPen className="w-3.5 h-3.5" />
                              Ghi chú{(notesByLds.get(row.ldsNo)?.length || 0) > 0 ? ` (${notesByLds.get(row.ldsNo)?.length})` : ''}
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopyZalo(row)}
                          className={`${
                            readOnly ? 'flex-1 justify-center' : ''
                          } py-2 px-2.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-sky-700 flex items-center gap-1`}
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
                            className={`${
                              readOnly ? 'flex-1 justify-center' : ''
                            } py-2 px-2.5 rounded-xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-1`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Gọi
                          </a>
                        )}
                      </div>

                      {!readOnly && isEditing && (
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
                        <th className="py-3 px-3 font-bold text-right">Gốc & Lãi đến hạn</th>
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
                                {scope === 'ALL' && row.officerName ? ` • CBTD: ${row.officerName}` : ''}
                              </div>
                              {!readOnly && (rem?.note || rem?.promisedDate) && (
                                <div className="text-xs text-emerald-800 mt-1">
                                  {rem.promisedDate ? `Hẹn ${formatDateVN(rem.promisedDate)}: ` : ''}
                                  {rem.note}
                                </div>
                              )}
                              {renderLdsNoteSummary(row.ldsNo)}
                              {!readOnly && isEditing && (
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

                            <td className="py-3 px-3 whitespace-nowrap align-top min-w-[200px]">
                              {renderDueAmounts(row, true) || (
                                <div className="text-right text-xs text-slate-400">—</div>
                              )}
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
                                {!readOnly && (
                                  <>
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
                                      Hẹn
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openNotes({
                                          level: 'LDS',
                                          cif: row.cif,
                                          ldsNo: row.ldsNo,
                                          lavNo: row.lavNo,
                                        })
                                      }
                                      className="px-2 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 border border-amber-300 text-amber-900"
                                    >
                                      Ghi chú{(notesByLds.get(row.ldsNo)?.length || 0) > 0 ? ` (${notesByLds.get(row.ldsNo)?.length})` : ''}
                                    </button>
                                  </>
                                )}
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
            <div className="flex items-center gap-2 overflow-x-auto py-2 px-1">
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
                  className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                    t2Filter === key ? 'glass-pill-active' : 'glass-pill'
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
                          {scope === 'ALL' && lav.officerName && (
                            <span>CBTD: <b>{lav.officerName}</b></span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:flex-col md:items-end gap-2">
                        <div className="text-base md:text-lg font-extrabold text-[#8B1D3B] tabular-nums">
                          {formatVND(lav.totalBalance, privacyMode)}
                        </div>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() =>
                              openNotes({ level: 'LAV', cif: lav.cif, lavNo: lav.lavNo })
                            }
                            className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-300"
                          >
                            <NotebookPen className="w-3.5 h-3.5" />
                            Ghi chú
                          </button>
                        )}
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
        </>
        )}

        {mainTab === 'ALL' && (
          <section className="space-y-2.5">
            <h2 className="text-base md:text-lg font-extrabold text-slate-900 px-1">
              Tất cả khoản vay ({customerGroups.length} khách hàng)
            </h2>
            {allScopedLoans.length > 0 && !hasExtendedSkDnFields && (
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  Chưa có <b>Địa chỉ KH (cột BA)</b> / <b>Mã UDP (cột CG/CH)</b>. Nếu dùng{' '}
                  <b>Đồng bộ Drive</b>, hãy cập nhật <code>apps-script/Code.gs</code> rồi{' '}
                  <b>Triển khai → Quản lý các bản triển khai → Chỉnh sửa → Phiên bản mới</b> và bấm{' '}
                  <b>Đồng bộ Drive</b> lại; hoặc bấm <b>Nạp .XLS</b> trực tiếp từ máy.
                </span>
              </div>
            )}
            {collaterals.length > 0 && !hasExtendedCollateralFields && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Dữ liệu TSBĐ chưa có <b>Phạm vi BĐ (cột AJ)</b>, <b>Số seri (cột BR)</b> hoặc{' '}
                  <b>Diện tích (cột BI)</b>. Nếu dùng <b>Đồng bộ Drive</b>, hãy cập nhật{' '}
                  <code>apps-script/Code.gs</code> rồi{' '}
                  <b>Triển khai → Quản lý các bản triển khai → Chỉnh sửa → Phiên bản mới</b> và bấm{' '}
                  <b>Đồng bộ Drive</b> lại (không cần thả lại file vào Drive); hoặc bấm{' '}
                  <b>Nạp .XLS</b> file <b>SK TSBD _ PHAM VI (lncl05)</b> trực tiếp từ máy.
                </span>
              </div>
            )}
            {customerGroups.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Không có khách hàng nào khớp.
              </div>
            ) : (
              <div className="space-y-2">
                {customerGroups.slice(0, 100).map((g) => {
                  const key = g.cif || g.name;
                  const total = g.loans.reduce((s, l) => s + (l.balance || 0), 0);
                  const maxGroup = Math.max(...g.loans.map((l) => l.debtGroup || 1));
                  const custCollaterals = collateralsByCif.get((g.cif || '').trim()) || [];
                  const autoExpand = qNorm.length > 0 && customerGroups.length <= 15;
                  const isOpen = autoExpand
                    ? !collapsedWhenSearching[key]
                    : expandedCif === key;
                  const nCount = notesCountByCif.get(g.cif) || 0;
                  const toggleCustomer = () => {
                    if (autoExpand) {
                      setCollapsedWhenSearching((prev) => ({
                        ...prev,
                        [key]: !prev[key],
                      }));
                    } else {
                      setExpandedCif(isOpen ? null : key);
                    }
                  };
                  return (
                    <div key={key} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={toggleCustomer}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                            {maskCustomerName(g.name, privacyMode)}
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {g.loans.length} LDS • Nhóm {maxGroup} • CIF {g.cif.slice(-9)}
                            {custCollaterals.length > 0 && (
                              <span className="ml-1 font-semibold text-teal-700">
                                • {custCollaterals.length} TSBĐ
                              </span>
                            )}
                          </div>
                          {g.address && (
                            <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">
                              📍 {privacyMode ? '***' : g.address}
                            </div>
                          )}
                        </button>
                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-sm text-[#8B1D3B] tabular-nums">
                            {formatVND(total, privacyMode)}
                          </div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => openNotes({ level: 'CIF', cif: g.cif })}
                              className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold"
                            >
                              <NotebookPen className="w-3.5 h-3.5" />
                              Ghi chú{nCount > 0 ? ` (${nCount})` : ''}
                            </button>
                          )}
                        </div>
                      </div>
                      {isOpen && (
                        <div className="mt-2 pt-2 border-t border-slate-100 space-y-2">
                          {g.loans.map((l) => {
                            const udpCodes = [l.udpCode1, l.udpCode2]
                              .map((x) => (x || '').trim())
                              .filter(Boolean);
                            return (
                              <div
                                key={l.ldsNo}
                                className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2.5 space-y-1.5 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                    <span className="font-mono font-bold text-slate-900">
                                      {l.ldsNo}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        l.debtGroup >= 3
                                          ? 'bg-red-100 text-red-700'
                                          : l.debtGroup === 2
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {l.debtGroupLabel}
                                    </span>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <div className="font-extrabold text-[#8B1D3B] tabular-nums">
                                      {formatVND(l.balance, privacyMode)}
                                    </div>
                                    {!readOnly && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openNotes({
                                            level: 'LDS',
                                            cif: l.cif,
                                            ldsNo: l.ldsNo,
                                            lavNo: l.lavNo,
                                          })
                                        }
                                        className="mt-0.5 text-amber-800 font-bold underline"
                                      >
                                        Ghi chú
                                        {(notesByLds.get(l.ldsNo)?.length || 0) > 0
                                          ? ` (${notesByLds.get(l.ldsNo)?.length})`
                                          : ''}
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="text-[11px] text-slate-600 tabular-nums flex flex-wrap gap-x-2 gap-y-0.5">
                                  <span>
                                    <b>Ngày LDS:</b> {formatDateVN(l.ldsDate)}
                                  </span>
                                  <span>
                                    • <b>Đáo hạn:</b> {formatDateVN(l.ldsMaturityDate)}
                                  </span>
                                  <span>
                                    • <b>LS:</b> {l.interestRate}%
                                  </span>
                                  {l.loanType && <span>• {l.loanType}</span>}
                                </div>

                                {(l.loanPurpose || udpCodes.length > 0 || l.customerAddress) && (
                                  <div className="pt-1 border-t border-slate-200/70 space-y-1 text-[11px] text-slate-700">
                                    {l.loanPurpose && (
                                      <div>
                                        🎯 <b>Mục đích:</b> {l.loanPurpose}
                                      </div>
                                    )}
                                    {udpCodes.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1">
                                        {udpCodes.map((code, idx) => (
                                          <span
                                            key={`${code}-${idx}`}
                                            className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono font-bold text-[10px]"
                                          >
                                            🏷️ UDP: {code}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                    {l.customerAddress && (
                                      <div>
                                        📍 <b>Địa chỉ:</b>{' '}
                                        {privacyMode ? '***' : l.customerAddress}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Khối thông tin Tài sản bảo đảm của khách hàng */}
                          {custCollaterals.length > 0 ? (
                            <div className="pt-2 border-t border-slate-200/80 space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800">
                                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                                <span>Tài sản bảo đảm ({custCollaterals.length})</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {custCollaterals.map((col) => {
                                  const areaText = formatCollateralAreaM2(col.area);
                                  const resolved = resolveCollateralForCustomer(col, g.cif);
                                  return (
                                    <div
                                      key={col.clno}
                                      className="rounded-xl bg-teal-50/60 border border-teal-200/80 px-3 py-2.5 space-y-1.5 text-xs"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <span className="font-bold text-teal-950">
                                          {col.collateralType || '—'}
                                        </span>
                                        <div className="text-right shrink-0">
                                          <div className="font-extrabold text-[#8B1D3B] tabular-nums">
                                            {resolved.displayValue > 0
                                              ? formatVND(resolved.displayValue, privacyMode)
                                              : '—'}
                                          </div>
                                          <div className="text-[10px] font-semibold text-teal-800 tabular-nums">
                                            Phạm vi BĐ:{' '}
                                            {resolved.guaranteeScope && resolved.guaranteeScope > 0
                                              ? formatVND(resolved.guaranteeScope, privacyMode)
                                              : '—'}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-slate-700">
                                        <div>
                                          <span className="text-slate-500">Mã thế chấp: </span>
                                          <span className="font-mono font-bold text-slate-900">
                                            {col.clno}
                                          </span>
                                        </div>
                                        <div>
                                          <span className="text-slate-500">Số seri: </span>
                                          <span className="font-mono font-semibold text-slate-900">
                                            {col.serialNo || '—'}
                                          </span>
                                        </div>
                                        <div>
                                          <span className="text-slate-500">Chủ TS: </span>
                                          <span className="font-semibold text-slate-900">
                                            {resolved.ownerName
                                              ? maskCustomerName(resolved.ownerName, privacyMode)
                                              : '—'}
                                          </span>
                                        </div>
                                        <div>
                                          <span className="text-slate-500">Diện tích: </span>
                                          <span className="font-semibold text-slate-900 tabular-nums">
                                            {areaText || '—'}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            collaterals.length === 0 &&
                            qNorm.length > 0 && (
                              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 italic">
                                Chưa nạp file <b>SK TSBD .XLS</b> nên chưa có thông tin tài sản bảo
                                đảm.
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {customerGroups.length > 100 && (
                  <div className="text-center text-xs text-slate-500 py-2">
                    Đang hiện 100 khách hàng đầu — hãy gõ tìm kiếm để thu hẹp.
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {!readOnly && mainTab === 'NOTES' && (
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="text-base md:text-lg font-extrabold text-slate-900">
                Sổ ghi chú ({filteredNotesList.length})
              </h2>
              <button
                type="button"
                onClick={() => openNotes(null)}
                className="px-3 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Thêm ghi chú mới
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto py-1 px-1">
              {(
                [
                  ['ALL', 'Tất cả'],
                  ['DON_DOC', 'Đôn đốc'],
                  ['KHOI_KIEN', 'Khởi kiện/THA'],
                  ['CHUNG', 'Bình thường'],
                  ['UPCOMING', `Sắp đến hẹn (${upcomingCount})`],
                  ['OPEN', 'Chưa xong'],
                  ['SETTLED', 'Đã tất toán'],
                ] as Array<[NotesFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNotesFilter(key)}
                  className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                    notesFilter === key ? 'glass-pill-active' : 'glass-pill'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {filteredNotesList.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                Chưa có ghi chú nào khớp.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredNotesList.map((n) => {
                  const settled = isNoteSettled(n, allScopedLoans);
                  const overdueAction =
                    !n.done && n.nextActionDate && n.nextActionDate < todayISO;
                  return (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-3 shadow-sm ${
                        n.done ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openNotes({
                              level: n.targetLevel,
                              cif: n.cif,
                              ldsNo: n.ldsNo,
                              lavNo: n.lavNo,
                            })
                          }
                          className="text-left min-w-0 flex-1"
                        >
                          <div className={`font-bold text-sm text-slate-900 ${n.done ? 'line-through' : ''}`}>
                            {n.title}
                          </div>
                          <div className="text-xs text-slate-600">
                            {maskCustomerName(n.customerName, privacyMode)} •{' '}
                            {n.targetLevel === 'LDS'
                              ? `LDS ${n.ldsNo}`
                              : n.targetLevel === 'LAV'
                                ? `LAV ${n.lavNo}`
                                : 'Chung KH'}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2 mt-0.5">
                            <span>{LOAN_NOTE_CATEGORY_LABELS[n.category]}</span>
                            {settled && (
                              <span className="px-1.5 rounded bg-slate-200 text-slate-700 font-bold">
                                Đã tất toán
                              </span>
                            )}
                            {n.nextActionDate && (
                              <span
                                className={`font-bold ${
                                  overdueAction ? 'text-red-600' : 'text-emerald-700'
                                }`}
                              >
                                Hẹn {formatDateVN(n.nextActionDate)}
                              </span>
                            )}
                          </div>
                          {n.content && (
                            <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap line-clamp-3">
                              {n.content}
                            </p>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveLoanNote({
                              ...n,
                              done: !n.done,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          title={n.done ? 'Bỏ đánh dấu xong' : 'Đánh dấu đã xong'}
                          className={`p-1.5 shrink-0 ${n.done ? 'text-emerald-600' : 'text-slate-400'}`}
                        >
                          {n.done ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {!readOnly && (
          <LoanNoteModal
            open={noteModalOpen}
            onClose={() => setNoteModalOpen(false)}
            initialTarget={noteTarget}
            loans={allScopedLoans}
            allLoans={allScopedLoans}
            notes={loanNotes}
            reminders={reminders}
            customDocTypes={customDocTypes}
            privacyMode={privacyMode}
            todayISO={todayISO}
            onSave={onSaveLoanNote}
            onAddCustomDocType={onAddCustomDocType}
          />
        )}
      </main>
    </div>
  );
}

function FragmentRow({
  sec,
  isOpen,
  privacyMode,
  onToggle,
}: {
  sec: SectorTT15Stat;
  isOpen: boolean;
  privacyMode: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr onClick={onToggle} className="hover:bg-rose-50/40 cursor-pointer transition-colors">
        <td className="py-2.5 px-3 font-semibold text-slate-900">
          <div className="flex items-center gap-1.5">
            {isOpen ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
            <span>{sec.label}</span>
          </div>
        </td>
        <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700">{sec.customerCount}</td>
        <td className="py-2.5 px-2.5 text-right tabular-nums text-slate-700">{sec.ldsCount}</td>
        <td className="py-2.5 px-3 text-right tabular-nums font-extrabold text-[#8B1D3B]">
          {formatBillionVN(sec.balance, privacyMode)}
        </td>
        <td className="py-2.5 px-2.5 text-right tabular-nums font-bold text-slate-800">
          {formatPercentVN(sec.ratio, privacyMode)}
        </td>
        <td className="py-2.5 px-2.5 text-right tabular-nums text-amber-700 font-semibold">
          {sec.group2Balance > 0 ? formatBillionVN(sec.group2Balance, privacyMode) : '—'}
        </td>
        <td className="py-2.5 px-2.5 text-right tabular-nums text-red-700 font-semibold">
          {sec.badDebtBalance > 0 ? formatBillionVN(sec.badDebtBalance, privacyMode) : '—'}
        </td>
        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700">
          {formatRateVN(sec.weightedAvgRate)}
        </td>
      </tr>
      {isOpen &&
        sec.details.map((det) => (
          <tr
            key={`${det.sectorCode}-${det.loanPurpose}`}
            className="bg-slate-50/80 text-[11px] text-slate-600"
          >
            <td className="py-1.5 px-3 pl-8">
              {det.sectorCode ? (
                <span className="font-mono text-slate-500 mr-1.5">[{det.sectorCode}]</span>
              ) : null}
              {det.loanPurpose}
            </td>
            <td className="py-1.5 px-2.5 text-right tabular-nums">{det.customerCount}</td>
            <td className="py-1.5 px-2.5 text-right tabular-nums">{det.ldsCount}</td>
            <td className="py-1.5 px-3 text-right tabular-nums font-semibold text-slate-800">
              {formatBillionVN(det.balance, privacyMode)}
            </td>
            <td className="py-1.5 px-2.5 text-right tabular-nums">
              {formatPercentVN(det.ratio, privacyMode)}
            </td>
            <td className="py-1.5 px-2.5 text-right tabular-nums text-amber-700">
              {det.group2Balance > 0 ? formatBillionVN(det.group2Balance, privacyMode) : '—'}
            </td>
            <td className="py-1.5 px-2.5 text-right tabular-nums text-red-700">
              {det.badDebtBalance > 0 ? formatBillionVN(det.badDebtBalance, privacyMode) : '—'}
            </td>
            <td className="py-1.5 px-3 text-right tabular-nums">
              {formatRateVN(det.weightedAvgRate)}
            </td>
          </tr>
        ))}
    </>
  );
}
