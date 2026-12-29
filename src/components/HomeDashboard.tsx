import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Calculator,
  FileText,
  ListChecks,
  Wallet,
  ShieldCheck,
  Percent,
  Eye,
  EyeOff,
  Sparkles,
  Settings,
  Lock,
  Upload,
  RefreshCw,
  Monitor,
  BookOpen,
  LayoutGrid,
  PanelLeft,
  ShieldAlert,
} from 'lucide-react';
import type { OfficerSummary, PortfolioKpi, ScopeMode, SyncMeta } from '../types/loan';
import type { PostLoanSummary } from '../utils/postLoanEngine';
import { isIosSafariBrowserMode } from '../utils/localVault';
import { formatBillionVN, formatDateVN, formatMillionOrBillion } from '../utils/vn';

export type ActiveRoute = 'HOME' | 'BTN1' | 'BTN2' | 'BTN3' | 'BTN4' | 'BTN5' | 'BTN6' | 'BTN7' | 'BTN8';

interface HomeDashboardProps {
  isViewer: boolean;
  isShared?: boolean;
  scope: ScopeMode;
  onChangeScope: (s: ScopeMode) => void;
  officers: OfficerSummary[];
  selectedOfficer: string;
  onChangeOfficer: (code: string) => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  pinEnabled: boolean;
  onLockNow: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenAi: () => void;
  onOpenSettings: () => void;
  onImportLocalFiles: (files: FileList) => Promise<void>;
  onSyncDrive: () => Promise<void>;
  hasGasConfigured: boolean;
  syncing: boolean;
  kpi: PortfolioKpi;
  syncMeta: SyncMeta | null;
  todayISO: string;
  hasData: boolean;
  savedPlansCount: number;
  postLoanSummary: PostLoanSummary;
  notesCount: number;
  activeCasesCount: number;
  promoCount: number;
  bankScreensCount: number;
  policyCount?: number;
  showHomeTiles: boolean;
  onToggleHomeTiles: () => void;
}

interface HomeTileConfig {
  route: ActiveRoute;
  themeClass: string;
  title: string;
  icon: ReactNode;
}

const HOME_TILES: HomeTileConfig[] = [
  {
    route: 'BTN1',
    themeClass: 'glass-tile-sky',
    title: '1. Dự kiến khoản vay & Trả nợ',
    icon: <Calculator className="w-6 h-6" />,
  },
  {
    route: 'BTN2',
    themeClass: 'glass-tile-amber',
    title: '2. Note đã chốt với khách hàng',
    icon: <FileText className="w-6 h-6" />,
  },
  {
    route: 'BTN3',
    themeClass: 'glass-tile-indigo',
    title: '3. Tiến độ cho vay (9 bước)',
    icon: <ListChecks className="w-6 h-6" />,
  },
  {
    route: 'BTN4',
    themeClass: 'glass-tile-ruby',
    title: '4. Quản lý toàn bộ khoản vay',
    icon: <Wallet className="w-6 h-6" />,
  },
  {
    route: 'BTN5',
    themeClass: 'glass-tile-emerald',
    title: '5. Việc sau cho vay',
    icon: <ShieldCheck className="w-6 h-6" />,
  },
  {
    route: 'BTN6',
    themeClass: 'glass-tile-violet',
    title: '6. Gói vay ưu đãi & Lãi suất',
    icon: <Percent className="w-6 h-6" />,
  },
  {
    route: 'BTN7',
    themeClass: 'glass-tile-teal',
    title: '7. CÁC MÀN HÌNH ÍT DÙNG',
    icon: <Monitor className="w-6 h-6" />,
  },
  {
    route: 'BTN8',
    themeClass: 'glass-tile-cyan',
    title: '8. Quy chế - Quy định & TSBĐ',
    icon: <BookOpen className="w-6 h-6" />,
  },
];

export function HomeDashboard({
  isViewer,
  isShared = false,
  scope,
  onChangeScope,
  officers,
  selectedOfficer,
  onChangeOfficer,
  privacyMode,
  onTogglePrivacy,
  pinEnabled,
  onLockNow,
  onNavigate,
  onOpenAi,
  onOpenSettings,
  onImportLocalFiles,
  onSyncDrive,
  hasGasConfigured,
  syncing,
  kpi,
  syncMeta,
  todayISO,
  hasData,
  savedPlansCount,
  postLoanSummary,
  notesCount,
  activeCasesCount,
  promoCount,
  bankScreensCount,
  policyCount = 0,
  showHomeTiles,
  onToggleHomeTiles,
}: HomeDashboardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseRectsRef = useRef<Array<{ cx: number; cy: number; left: number; top: number }>>([]);
  const launchTimerRef = useRef<number | null>(null);

  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const [launchingRoute, setLaunchingRoute] = useState<ActiveRoute | null>(null);
  const [iosTipDismissed, setIosTipDismissed] = useState<boolean>(() => {
    try {
      const raw = window.localStorage.getItem('ahihi_ios_tip_dismissed_at');
      if (!raw) return false;
      const ms = Date.parse(raw);
      return Number.isFinite(ms) && Date.now() - ms < 7 * 86400 * 1000;
    } catch {
      return false;
    }
  });

  const hasPersonalData = savedPlansCount + notesCount + activeCasesCount > 0;
  const showIosSafariTip = isIosSafariBrowserMode() && hasPersonalData && !iosTipDismissed;

  const dismissIosTip = () => {
    setIosTipDismissed(true);
    try {
      window.localStorage.setItem('ahihi_ios_tip_dismissed_at', new Date().toISOString());
    } catch {
      // ignore
    }
  };

  const visibleTiles = isViewer
    ? HOME_TILES.filter(
        (t) =>
          t.route === 'BTN1' ||
          t.route === 'BTN4' ||
          t.route === 'BTN6' ||
          t.route === 'BTN7' ||
          t.route === 'BTN8'
      )
    : HOME_TILES;

  const captureTileRects = () => {
    baseRectsRef.current = tileRefs.current.slice(0, visibleTiles.length).map((el) => {
      if (!el) return { cx: 0, cy: 0, left: 0, top: 0 };
      const r = el.getBoundingClientRect();
      return {
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        left: r.left,
        top: r.top,
      };
    });
  };

  useEffect(() => {
    tileRefs.current = tileRefs.current.slice(0, visibleTiles.length);
    baseRectsRef.current = [];
  }, [visibleTiles.length]);

  useEffect(() => {
    const onResize = () => {
      baseRectsRef.current = [];
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
    };
  }, []);

  const handleTileSelect = (route: ActiveRoute) => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onNavigate(route);
      return;
    }
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
    }
    setLaunchingRoute(route);
    launchTimerRef.current = window.setTimeout(() => {
      setLaunchingRoute(null);
      launchTimerRef.current = null;
      onNavigate(route);
    }, 180);
  };

  const renderTileFooter = (route: ActiveRoute) => {
    if (isShared && (route === 'BTN4' || route === 'BTN5')) {
      return (
        <div className="text-xs text-white/90 mt-1 line-clamp-2 flex items-center gap-1">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Chức năng dành cho Chủ sở hữu</span>
        </div>
      );
    }
    switch (route) {
      case 'BTN1':
        return (
          <div className="text-xs text-sky-50/90 mt-1 line-clamp-2">
            {isViewer
              ? 'Tính nhanh gốc lãi, DSR & xuất Excel'
              : savedPlansCount > 0
                ? `${savedPlansCount} phương án đã lưu • Tính vay & hồ sơ`
                : 'Tính gốc lãi, khả năng trả nợ & xuất Zalo/Excel'}
          </div>
        );
      case 'BTN2':
        return (
          <div className="text-xs text-amber-50/90 mt-1 line-clamp-2">
            {notesCount > 0
              ? `${notesCount} ghi chú nhanh • Điều khoản theo hồ sơ`
              : 'Ghi chú nhanh & chốt điều kiện làm hồ sơ'}
          </div>
        );
      case 'BTN3':
        return (
          <div className="text-xs text-indigo-50/90 mt-1 line-clamp-2">
            {activeCasesCount > 0
              ? `${activeCasesCount} hồ sơ đang chạy • Bổ sung dần`
              : 'Checklist 9 bước & nhắc giấy tờ Zalo'}
          </div>
        );
      case 'BTN4':
        return hasData ? (
          <div className="flex flex-wrap gap-1 mt-1.5 text-[11px] font-bold tabular-nums">
            <span className="px-2 py-0.5 rounded-full bg-red-500/90 border border-white/30 shadow-sm">
              Quá hạn {kpi.overdueLdss}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 border border-white/50 shadow-sm">
              Tháng này {kpi.thisMonthLdss}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25">
              LAV {kpi.expiringLavs}
            </span>
          </div>
        ) : (
          <div className="text-xs text-rose-50/90 mt-1">
            LDS đến hạn, LAV hết hạn & Xuất Excel
          </div>
        );
      case 'BTN5':
        return postLoanSummary.totalUrgent > 0 ? (
          <div className="flex flex-wrap gap-1 mt-1.5 text-[11px] font-bold tabular-nums">
            {postLoanSummary.check30Urgent > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 border border-white/50 shadow-sm">
                KT30d {postLoanSummary.check30Urgent}
              </span>
            )}
            {postLoanSummary.revalUrgent > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-500/90 border border-white/30 shadow-sm">
                ĐGL {postLoanSummary.revalUrgent}
              </span>
            )}
            {postLoanSummary.insuranceUrgent +
              postLoanSummary.periodicUrgent +
              postLoanSummary.pendingDocsUrgent >
              0 && (
              <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/25">
                Khác{' '}
                {postLoanSummary.insuranceUrgent +
                  postLoanSummary.periodicUrgent +
                  postLoanSummary.pendingDocsUrgent}
              </span>
            )}
          </div>
        ) : (
          <div className="text-xs text-emerald-50/90 mt-1 line-clamp-2">
            KT 30 ngày, ĐGL 12 tháng, BH TSBD & hồ sơ nợ
          </div>
        );
      case 'BTN6':
        return (
          <div className="text-xs text-purple-50/90 mt-1 line-clamp-2">
            {isViewer
              ? `${promoCount} gói • LS huy động & Tính NIM`
              : `${promoCount} gói đang lưu • Đưa thẳng vào Nút 1`}
          </div>
        );
      case 'BTN7':
        return (
          <div className="text-xs text-teal-50/90 mt-1 line-clamp-2">
            {bankScreensCount > 0
              ? `${bankScreensCount} màn hình • Mã DPCB20, DPTP06...`
              : 'Ghi chú mã màn hình phần mềm ngân hàng'}
          </div>
        );
      case 'BTN8':
        return (
          <div className="text-xs text-cyan-50/90 mt-1 line-clamp-2">
            {policyCount > 0
              ? `${policyCount} văn bản/điều khoản • Sàng lọc & LTV`
              : 'Tra cứu quy chế cho vay, TSBĐ & sàng lọc gói'}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen liquid-canvas flex flex-col safe-bottom pb-28">
      {/* Top Bar kính chảy 3D */}
      <header className="glass-header-3d text-white px-4 pt-3 pb-4 safe-top rounded-b-[28px]">
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg md:text-xl font-extrabold tracking-tight drop-shadow-sm">
                  {isViewer
                    ? 'AHihi QLDN — Lãnh đạo PGD'
                    : isShared
                      ? 'AHihi QLDN'
                      : 'AHihi QLDN Cá Nhân'}
                </h1>
                {isViewer && (
                  <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-bold">
                    👁️ Chỉ xem • Mục 1, 4, 6, 7, 8
                  </span>
                )}
                {isShared && (
                  <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-[11px] font-bold">
                    🔒 Dữ liệu riêng trên máy
                  </span>
                )}
              </div>
              <p className="text-xs text-rose-100/95">
                Hôm nay: {formatDateVN(todayISO)}
                {isShared
                  ? ' • Mở khóa Nút 4 & 5 dành cho Chủ sở hữu'
                  : syncMeta
                    ? ` • Nạp ${syncMeta.fileNames[0] || 'dữ liệu'}`
                    : ' • Chưa nạp dữ liệu'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleHomeTiles}
                title={
                  showHomeTiles
                    ? 'Hiện Sidebar dọc & ẩn 8 nút to'
                    : 'Hiện 8 nút to & ẩn Sidebar dọc'
                }
                className="px-2.5 py-2 glass-header-btn font-bold text-xs flex items-center gap-1.5"
              >
                {showHomeTiles ? (
                  <>
                    <PanelLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">Hiện Sidebar</span>
                  </>
                ) : (
                  <>
                    <LayoutGrid className="w-4 h-4" />
                    <span className="hidden sm:inline">Hiện 8 nút</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onTogglePrivacy}
                title={privacyMode ? 'Hiện số liệu' : 'Ẩn số liệu nhạy cảm'}
                className="p-2.5 glass-header-btn"
              >
                {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenAi}
                title="Hỏi AI"
                className="px-2.5 py-2 glass-header-btn-gold font-extrabold text-xs flex items-center gap-1"
              >
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">Hỏi AI</span>
              </button>
              {!isShared && hasGasConfigured && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={onSyncDrive}
                  title="Đồng bộ Google Drive"
                  className="p-2.5 glass-header-btn"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                title="Cài đặt & Nạp file"
                className="p-2.5 glass-header-btn"
              >
                <Settings className="w-4 h-4" />
              </button>
              {pinEnabled && (
                <button
                  type="button"
                  onClick={onLockNow}
                  title="Khóa nhanh"
                  className="p-2.5 glass-header-btn"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Scope Toggle + Lọc CBTD + Quick Status */}
          {!isShared && (
            <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {isViewer ? (
                <span className="px-3 py-1.5 rounded-full bg-white/20 border border-white/30 text-xs font-extrabold">
                  Toàn PGD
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

              {(isViewer ? officers.length > 0 : scope === 'ALL' && officers.length > 1) && (
                <select
                  aria-label="Lọc theo CBTD"
                  value={selectedOfficer}
                  onChange={(e) => onChangeOfficer(e.target.value)}
                  className="px-3 py-1.5 rounded-full bg-white/15 border border-white/30 text-white text-base sm:text-xs font-bold focus:outline-none focus:bg-[#6E142D]"
                >
                  <option value="" className="text-slate-900">
                    Tất cả CBTD ({officers.length})
                  </option>
                  {officers.map((o) => (
                    <option key={o.officerCode} value={o.officerCode} className="text-slate-900">
                      {o.officerName} ({formatBillionVN(o.totalBalance, privacyMode)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {isShared ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Phương án vay (1)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {savedPlansCount} phương án
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Note chốt KH (2)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {notesCount} ghi chú
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Hồ sơ đang chạy (3)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {activeCasesCount} hồ sơ
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Ưu đãi &amp; Quy chế</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#8B1D3B] mt-0.5 tabular-nums">
                    {promoCount} gói • {policyCount} VB
                  </div>
                </div>
              </div>
            ) : hasData && (
              <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
                <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 shadow-sm">
                  {kpi.totalCustomers} KH • {formatMillionOrBillion(kpi.totalBalance, privacyMode)}
                </span>
                {kpi.overdueLdss > 0 && (
                  <span className="px-3 py-1 rounded-full bg-red-500/95 text-white border border-white/35 shadow-sm">
                    🔴 {kpi.overdueLdss} quá hạn
                  </span>
                )}
              </div>
            )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 max-w-5xl w-full mx-auto py-5 space-y-5 ${
          showHomeTiles ? 'px-4' : 'pl-[82px] pr-3 md:px-4'
        }`}
      >
        {/* Nhắc nhở Safari iOS lưu ra màn hình chính để tránh mất dữ liệu sau 7 ngày */}
        {showIosSafariTip && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-950 shadow-sm">
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">Mẹo bảo vệ dữ liệu trên iPhone Safari</div>
                <p className="mt-0.5 text-amber-900/90">
                  Bạn đang mở bằng tab trình duyệt thường. Hãy bấm <b>Chia sẻ → Thêm vào Màn hình chính</b> để Safari không tự xóa ghi chú sau 7 ngày, và thỉnh thoảng sao lưu file <code>.json</code> trong Cài đặt.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold"
              >
                Sao lưu ngay
              </button>
              <button
                type="button"
                onClick={dismissIosTip}
                className="px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-amber-900 text-xs font-bold"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}

        {/* Banner hướng dẫn nạp nhanh file nếu chưa có dữ liệu (ẩn với SHARED) */}
        {!isShared && !hasData && (
          <div className="glass-surface-card rounded-[28px] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-extrabold text-base text-[#8B1D3B]">
                Chưa có dữ liệu Sao kê dư nợ
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {isViewer
                  ? 'Bấm Đồng bộ dữ liệu từ Google Drive để xem báo cáo dư nợ toàn PGD và từng CBTD.'
                  : (
                    <>
                      Chọn file <code>SK DN ... .XLS</code> (có thể chọn kèm{' '}
                      <code>Goc/Lai den han_lnma01.XLS</code>) ngay trên máy để trải nghiệm Nút 4 lập
                      tức, hoặc kết nối Google Drive trong Cài đặt.
                    </>
                  )}
              </p>
            </div>
            {isViewer ? (
              <button
                type="button"
                disabled={syncing}
                onClick={() => (hasGasConfigured ? onSyncDrive() : onOpenSettings())}
                className="shrink-0 w-full sm:w-auto px-5 py-3 glass-pill-active text-sm font-extrabold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                {hasGasConfigured ? 'Đồng bộ dữ liệu Drive' : 'Mở Cài đặt kết nối'}
              </button>
            ) : (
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
                  className="shrink-0 w-full sm:w-auto px-5 py-3 glass-pill-active text-sm font-extrabold flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  Chọn file .XLS ngay
                </button>
              </>
            )}
          </div>
        )}

        {/* Nội dung Trang chủ: Ẩn 8 nút khi đang ở chế độ Sidebar dọc */}
        {!showHomeTiles ? (
          <div className="glass-surface-card rounded-[28px] p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-extrabold text-base sm:text-lg text-[#8B1D3B]">
                  Chế độ Sidebar dọc
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Chọn nhanh các nghiệp vụ ở thanh kính bên trái, hoặc bấm nút{' '}
                  <span className="font-bold text-slate-800">&gt;</span> /{' '}
                  <span className="font-bold text-slate-800">⌘K</span> để mở rộng &amp; tìm nhanh.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleHomeTiles}
                className="shrink-0 w-full sm:w-auto px-4 py-2.5 glass-pill-active text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2"
              >
                <LayoutGrid className="w-4 h-4" />
                <span>Hiện 8 nút to (Ẩn Sidebar)</span>
              </button>
            </div>

            {isShared ? (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Phương án vay (1)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {savedPlansCount} phương án
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Note chốt KH (2)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {notesCount} ghi chú
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Hồ sơ đang chạy (3)</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {activeCasesCount} hồ sơ
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Ưu đãi &amp; Quy chế</div>
                  <div className="text-sm sm:text-base font-extrabold text-[#8B1D3B] mt-0.5 tabular-nums">
                    {promoCount} gói • {policyCount} VB
                  </div>
                </div>
              </div>
            ) : hasData && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Tổng dư nợ</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {formatMillionOrBillion(kpi.totalBalance, privacyMode)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">Số khách hàng</div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {kpi.totalCustomers} KH
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">LDS quá hạn</div>
                  <div
                    className={`text-sm sm:text-base font-extrabold mt-0.5 tabular-nums ${
                      kpi.overdueLdss > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {kpi.overdueLdss}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/75 border border-white/95 p-3 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-500">
                    {isViewer ? 'Gói ưu đãi' : 'Việc sau cho vay'}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-[#8B1D3B] mt-0.5 tabular-nums">
                    {isViewer ? `${promoCount} gói` : `${postLoanSummary.totalUrgent} việc gấp`}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Grid nút bấm TO: Kính chảy 3D + Hiệu ứng phóng to Dock */
          <div
            className={`grid ${
              isViewer ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 md:grid-cols-3'
            } gap-4 md:gap-5 overflow-visible py-2`}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') {
                captureTileRects();
              }
            }}
            onPointerMove={(e) => {
              if (e.pointerType !== 'mouse') return;
              if (baseRectsRef.current.length === 0) {
                captureTileRects();
              }
              setPointerPos({ x: e.clientX, y: e.clientY });
            }}
            onPointerLeave={() => {
              setPointerPos(null);
            }}
          >
            {visibleTiles.map((tile, idx) => {
              const rect = baseRectsRef.current[idx];
              let influence = 0;
              let mx = '50%';
              let my = '18%';

              if (pointerPos && rect && rect.cx > 0) {
                const dx = pointerPos.x - rect.cx;
                const dy = pointerPos.y - rect.cy;
                const dist = Math.hypot(dx, dy);
                const radius = 280;
                if (dist < radius) {
                  influence = 0.5 * (1 + Math.cos((Math.PI * dist) / radius));
                }
                mx = `${Math.round(pointerPos.x - rect.left)}px`;
                my = `${Math.round(pointerPos.y - rect.top)}px`;
              }

              const isLaunching = launchingRoute === tile.route;
              const scale = isLaunching ? 1.11 : 1 + 0.1 * influence;
              const liftY = isLaunching ? -8 : -9 * influence;
              const zIndex = isLaunching ? 40 : Math.round(10 + 20 * influence);
              const iconScale = isLaunching ? 1.16 : 1 + 0.14 * influence;
              const iconLift = isLaunching ? -3 : -2 * influence;

              const tileStyle: CSSProperties & { '--mx'?: string; '--my'?: string } = {
                transform: `translate3d(0, ${liftY}px, 0) scale(${scale})`,
                zIndex,
                '--mx': mx,
                '--my': my,
              };

              const isTileLocked = isShared && (tile.route === 'BTN4' || tile.route === 'BTN5');

              return (
                <button
                  key={tile.route}
                  ref={(el) => {
                    tileRefs.current[idx] = el;
                  }}
                  type="button"
                  data-elevated={influence > 0.35 ? 'true' : 'false'}
                  onClick={() => handleTileSelect(tile.route)}
                  style={tileStyle}
                  className={`min-h-[150px] md:min-h-[172px] glass-tile-3d ${tile.themeClass} ${
                    isLaunching ? 'is-launching' : ''
                  } ${isTileLocked ? 'opacity-75' : ''} text-white p-4 text-left flex flex-col justify-between focus:outline-none`}
                >
                  <div className="relative z-[2] flex items-start justify-between gap-2">
                    <div
                      className="w-12 h-12 glass-icon-3d text-amber-200 flex items-center justify-center"
                      style={{
                        transform: `translate3d(0, ${iconLift}px, 0) scale(${iconScale})`,
                      }}
                    >
                      {isTileLocked ? <Lock className="w-5 h-5" /> : tile.icon}
                    </div>
                    <span
                      className={`px-2.5 py-0.5 glass-badge-3d text-[11px] font-extrabold ${
                        isTileLocked ? 'bg-slate-900/45 border-white/40' : ''
                      }`}
                    >
                      {isTileLocked ? '🔒 Chủ sở hữu' : 'Sẵn sàng'}
                    </span>
                  </div>

                  <div className="relative z-[2]">
                    <div className="font-extrabold text-sm md:text-base leading-snug drop-shadow-sm">
                      {tile.title}
                    </div>
                    {renderTileFooter(tile.route)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
