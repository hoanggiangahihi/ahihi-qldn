import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  ListChecks,
  Lock,
  Monitor,
  Percent,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { PortfolioKpi } from '../types/loan';
import type { PolicyCategory } from '../types/policy';
import { formatMillionOrBillion, removeDiacritics } from '../utils/vn';
import type { ActiveRoute } from './HomeDashboard';

export type PromoTabKey = 'PROMOS' | 'FEES' | 'DEPOSIT' | 'FTP';

interface GlassySidebarProps {
  isViewer?: boolean;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  onOpenPromoTab: (tab: PromoTabKey) => void;
  onOpenPolicyCategory: (cat: PolicyCategory | 'ALL') => void;
  scopeLabel: string;
  kpi: PortfolioKpi;
  hasData: boolean;
  overdueCount: number;
  postLoanUrgentCount: number;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  onOpenAi: () => void;
  onOpenSettings: () => void;
  hasGasConfigured: boolean;
  syncing: boolean;
  onSyncDrive: () => Promise<void>;
  pinEnabled: boolean;
  onLockNow: () => void;
  hidden?: boolean;
}

interface SubMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
}

interface SidebarItemDef {
  route: ActiveRoute;
  label: string;
  shortLabel: string;
  group: 'PRIMARY' | 'LOOKUP';
  bgStyle: string;
  icon: ReactNode;
  isHome?: boolean;
  subKind?: 'PROMO' | 'POLICY';
}

const SIDEBAR_ITEMS: SidebarItemDef[] = [
  {
    route: 'HOME',
    label: 'Trang chủ AHihi',
    shortLabel: 'Trang chủ',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #9F1F42 0%, #631129 100%)',
    isHome: true,
    icon: (
      <span className="text-[13px] md:text-[15px] font-black tracking-tight text-white drop-shadow-sm">
        AH
      </span>
    ),
  },
  {
    route: 'BTN1',
    label: '1. Dự kiến vay',
    shortLabel: 'Dự kiến vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #0EA5E9 0%, #0369A1 100%)',
    icon: <Calculator className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN2',
    label: '2. Note khách hàng',
    shortLabel: 'Note KH',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #F59E0B 0%, #C2410C 100%)',
    icon: <FileText className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN3',
    label: '3. Tiến độ 9 bước',
    shortLabel: 'Tiến độ 9 bước',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #6366F1 0%, #1E40AF 100%)',
    icon: <ListChecks className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN4',
    label: '4. Quản lý khoản vay',
    shortLabel: 'Quản lý vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #A8244A 0%, #661029 100%)',
    icon: <Wallet className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN5',
    label: '5. Việc sau cho vay',
    shortLabel: 'Sau cho vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #10B981 0%, #0F766E 100%)',
    icon: <ShieldCheck className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN6',
    label: '6. Gói vay ưu đãi & LS',
    shortLabel: 'Gói ưu đãi & LS',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #A855F7 0%, #7E22CE 100%)',
    icon: <Percent className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
    subKind: 'PROMO',
  },
  {
    route: 'BTN7',
    label: '7. Màn hình ít dùng',
    shortLabel: 'Màn hình ít dùng',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #14B8A6 0%, #0E7490 100%)',
    icon: <Monitor className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
  },
  {
    route: 'BTN8',
    label: '8. Quy chế & TSBĐ',
    shortLabel: 'Quy chế & TSBĐ',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #06B6D4 0%, #0E7490 100%)',
    icon: <BookOpen className="w-[18px] h-[18px] md:w-5 md:h-5 text-white drop-shadow-sm" />,
    subKind: 'POLICY',
  },
];

const VIEWER_ROUTES: ActiveRoute[] = ['HOME', 'BTN1', 'BTN4', 'BTN6', 'BTN7', 'BTN8'];

const FAN_ROTATIONS = [-5, -1.5, 2, 5];

export function GlassySidebar({
  isViewer = false,
  activeRoute,
  onNavigate,
  onOpenPromoTab,
  onOpenPolicyCategory,
  scopeLabel,
  kpi,
  hasData,
  overdueCount,
  postLoanUrgentCount,
  privacyMode,
  onTogglePrivacy,
  onOpenAi,
  onOpenSettings,
  hasGasConfigured,
  syncing,
  onSyncDrive,
  pinEnabled,
  onLockNow,
  hidden = false,
}: GlassySidebarProps) {
  const [expanded, setExpanded] = useState(false);
  const [mobileTucked, setMobileTucked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [hoveredRoute, setHoveredRoute] = useState<ActiveRoute | null>(null);
  const [hoverTop, setHoverTop] = useState<number>(0);
  const [openSubGroups, setOpenSubGroups] = useState<Record<string, boolean>>({
    BTN6: false,
    BTN8: false,
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const railItemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hoverTimerRef = useRef<number | null>(null);
  const focusSearchTimerRef = useRef<number | null>(null);

  const visibleItems = useMemo(
    () =>
      isViewer ? SIDEBAR_ITEMS.filter((it) => VIEWER_ROUTES.includes(it.route)) : SIDEBAR_ITEMS,
    [isViewer]
  );

  const getBadgeCount = (route: ActiveRoute) => {
    if (route === 'BTN4') return overdueCount;
    if (route === 'BTN5') return postLoanUrgentCount;
    return 0;
  };

  const getSubItems = (subKind?: 'PROMO' | 'POLICY'): SubMenuItem[] => {
    if (subKind === 'PROMO') {
      return [
        { id: 'promo-promos', label: 'Gói ưu đãi', onSelect: () => onOpenPromoTab('PROMOS') },
        { id: 'promo-fees', label: 'Biểu phí', onSelect: () => onOpenPromoTab('FEES') },
        { id: 'promo-deposit', label: 'LS Huy động', onSelect: () => onOpenPromoTab('DEPOSIT') },
        { id: 'promo-ftp', label: 'Tính FTP-NIM', onSelect: () => onOpenPromoTab('FTP') },
      ];
    }
    if (subKind === 'POLICY') {
      return [
        { id: 'pol-all', label: 'Tất cả quy chế', onSelect: () => onOpenPolicyCategory('ALL') },
        { id: 'pol-tsbd', label: 'TSBĐ & LTV', onSelect: () => onOpenPolicyCategory('TSBD') },
        {
          id: 'pol-noxh',
          label: 'Cho vay NOXH',
          onSelect: () => onOpenPolicyCategory('CHO_VAY_NOXH'),
        },
        {
          id: 'pol-refi',
          label: 'Trả nợ TCTD khác',
          onSelect: () => onOpenPolicyCategory('CHO_VAY_TRA_NO_TCTD_KHAC'),
        },
      ];
    }
    return [];
  };

  const closeExpanded = () => {
    setExpanded(false);
    setSearchQuery('');
  };

  const openAndFocusSearch = () => {
    setMobileTucked(false);
    setExpanded(true);
    setHoveredRoute(null);
    if (focusSearchTimerRef.current !== null) {
      window.clearTimeout(focusSearchTimerRef.current);
    }
    focusSearchTimerRef.current = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);
  };

  // Phím tắt Cmd+K / Ctrl+K và Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openAndFocusSearch();
      } else if (e.key === 'Escape' && expanded) {
        e.preventDefault();
        closeExpanded();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  // Tự ẩn khi bàn phím ảo mở trên điện thoại
  useEffect(() => {
    const isTextInput = (el: Element | null) => {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = (el as HTMLInputElement).type;
        return !['checkbox', 'radio', 'file', 'button', 'submit', 'reset'].includes(type);
      }
      return false;
    };

    const handleFocusIn = () => {
      if (expanded && document.activeElement === searchInputRef.current) return;
      if (window.innerWidth < 768 && isTextInput(document.activeElement)) {
        setKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 80);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, [expanded]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) window.clearTimeout(hoverTimerRef.current);
      if (focusSearchTimerRef.current !== null) window.clearTimeout(focusSearchTimerRef.current);
    };
  }, []);

  const handleSelectRoute = (route: ActiveRoute) => {
    setHoveredRoute(null);
    onNavigate(route);
    if (expanded) closeExpanded();
  };

  const handleSelectSubItem = (sub: SubMenuItem) => {
    setHoveredRoute(null);
    sub.onSelect();
    if (expanded) closeExpanded();
  };

  const handleRailMouseEnter = (route: ActiveRoute) => {
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    const el = railItemRefs.current[route];
    if (el) {
      const rect = el.getBoundingClientRect();
      setHoverTop(rect.top + rect.height / 2);
    }
    setHoveredRoute(route);
  };

  const handleRailMouseLeave = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
    }
    hoverTimerRef.current = window.setTimeout(() => {
      setHoveredRoute(null);
    }, 140);
  };

  const handleFlyoutEnter = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  // Tìm kiếm nhanh trong chế độ mở rộng
  const normalizedQuery = removeDiacritics(searchQuery.trim().toLowerCase());

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const results: Array<{
      id: string;
      label: string;
      subtitle: string;
      icon: ReactNode;
      bgStyle: string;
      onRun: () => void;
    }> = [];

    for (const item of visibleItems) {
      if (removeDiacritics(item.label.toLowerCase()).includes(normalizedQuery)) {
        results.push({
          id: `route-${item.route}`,
          label: item.label,
          subtitle: item.group === 'PRIMARY' ? 'Tác vụ chính' : 'Tra cứu & Nghiệp vụ',
          icon: item.icon,
          bgStyle: item.bgStyle,
          onRun: () => handleSelectRoute(item.route),
        });
      }
      if (item.subKind) {
        const subs = getSubItems(item.subKind);
        for (const sub of subs) {
          if (removeDiacritics(sub.label.toLowerCase()).includes(normalizedQuery)) {
            results.push({
              id: `sub-${sub.id}`,
              label: sub.label,
              subtitle: item.shortLabel,
              icon: item.icon,
              bgStyle: item.bgStyle,
              onRun: () => handleSelectSubItem(sub),
            });
          }
        }
      }
    }

    const quickActions = [
      {
        id: 'qa-ai',
        label: 'Hỏi AI',
        subtitle: 'Trợ lý nghiệp vụ',
        bgStyle: 'linear-gradient(155deg, #FBBF24 0%, #D97706 100%)',
        icon: <Sparkles className="w-4 h-4 text-white" />,
        onRun: () => {
          closeExpanded();
          onOpenAi();
        },
      },
      {
        id: 'qa-privacy',
        label: privacyMode ? 'Hiện số tiền' : 'Chế độ riêng tư (Ẩn số tiền)',
        subtitle: 'Bảo mật hiển thị',
        bgStyle: 'linear-gradient(155deg, #64748B 0%, #334155 100%)',
        icon: privacyMode ? (
          <Eye className="w-4 h-4 text-white" />
        ) : (
          <EyeOff className="w-4 h-4 text-white" />
        ),
        onRun: () => {
          onTogglePrivacy();
          closeExpanded();
        },
      },
      {
        id: 'qa-settings',
        label: 'Cài đặt & Nạp file',
        subtitle: 'Hệ thống',
        bgStyle: 'linear-gradient(155deg, #78716C 0%, #44403C 100%)',
        icon: <Settings className="w-4 h-4 text-white" />,
        onRun: () => {
          closeExpanded();
          onOpenSettings();
        },
      },
    ];

    if (hasGasConfigured) {
      quickActions.push({
        id: 'qa-sync',
        label: 'Đồng bộ Drive',
        subtitle: 'Cập nhật dữ liệu',
        bgStyle: 'linear-gradient(155deg, #0EA5E9 0%, #0284C7 100%)',
        icon: <RefreshCw className="w-4 h-4 text-white" />,
        onRun: () => {
          closeExpanded();
          void onSyncDrive();
        },
      });
    }

    for (const qa of quickActions) {
      if (removeDiacritics(qa.label.toLowerCase()).includes(normalizedQuery)) {
        results.push(qa);
      }
    }

    return results;
  }, [normalizedQuery, visibleItems, privacyMode, hasGasConfigured]);

  const primaryItems = visibleItems.filter((it) => it.group === 'PRIMARY');
  const lookupItems = visibleItems.filter((it) => it.group === 'LOOKUP');
  const hoveredItem = hoveredRoute ? visibleItems.find((it) => it.route === hoveredRoute) : null;
  const hoveredSubs = hoveredItem?.subKind ? getSubItems(hoveredItem.subKind) : [];

  const isHidden = hidden || keyboardOpen;

  if (isHidden) return null;

  // Trạng thái thu vào mép trái trên Mobile
  if (mobileTucked && !expanded) {
    return (
      <button
        type="button"
        aria-label="Mở lại thanh điều hướng Glassy SideBar"
        onClick={() => setMobileTucked(false)}
        className="md:hidden fixed left-0 top-1/2 -translate-y-1/2 z-40 glassy-sidebar-edge-handle w-5 h-16 flex items-center justify-center text-[#5B3F28]"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <>
      {/* Backdrop mờ nhẹ khi mở rộng */}
      {expanded && (
        <div
          aria-hidden="true"
          onClick={closeExpanded}
          className="fixed inset-0 z-40 bg-[#2b1d12]/20 backdrop-blur-[2px] transition-opacity duration-200"
        />
      )}

      {/* Thanh Glassy SideBar */}
      <aside
        aria-label="Thanh điều hướng Glassy SideBar"
        className={`fixed top-1/2 -translate-y-1/2 z-50 transition-all duration-200 ${
          expanded
            ? 'left-3 w-[280px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)]'
            : 'left-1.5 md:left-3 w-[48px] md:w-[64px] max-h-[calc(100vh-20px)]'
        }`}
      >
        <div
          className={`glassy-sidebar-shell relative flex flex-col max-h-[calc(100vh-24px)] ${
            expanded ? 'rounded-[28px] p-3.5' : 'rounded-full py-2 px-1.5 md:py-2.5 md:px-2'
          }`}
        >
          {/* Nút tròn mở rộng / thu gọn nổi ở mép phải trên cùng */}
          {!expanded && (
            <button
              type="button"
              aria-label="Mở rộng thanh điều hướng"
              title="Mở rộng thanh điều hướng (⌘K)"
              onClick={() => {
                setHoveredRoute(null);
                setExpanded(true);
              }}
              className="glassy-sidebar-toggle-btn absolute -right-3 top-4 z-20"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* ============== TRẠNG THÁI THU GỌN (RAIL DỌC) ============== */}
          {!expanded && (
            <div className="glassy-sidebar-scroll flex flex-col items-center gap-1.5 md:gap-2 overflow-y-auto overflow-x-visible py-0.5">
              {/* Nút tìm kiếm kính tròn */}
              <button
                type="button"
                aria-label="Tìm nhanh"
                title="Tìm nhanh (⌘K)"
                onClick={openAndFocusSearch}
                className="w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-full flex items-center justify-center text-[#5B3F28] bg-white/75 border border-white/95 shadow-sm hover:bg-white hover:scale-105 active:scale-95 transition-all"
              >
                <Search className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </button>

              <div className="w-5 md:w-7 h-px bg-[#6f4f36]/20 shrink-0 my-0.5" />

              {/* Danh sách icon các mục nghiệp vụ */}
              {visibleItems.map((item) => {
                const isActive = activeRoute === item.route;
                const badge = getBadgeCount(item.route);
                return (
                  <div
                    key={item.route}
                    ref={(el) => {
                      railItemRefs.current[item.route] = el;
                    }}
                    className="relative shrink-0"
                    onMouseEnter={() => handleRailMouseEnter(item.route)}
                    onMouseLeave={handleRailMouseLeave}
                  >
                    <button
                      type="button"
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectRoute(item.route)}
                      className={`glassy-sidebar-icon w-9 h-9 md:w-[44px] md:h-[44px] flex items-center justify-center ${
                        isActive
                          ? 'glassy-sidebar-icon-active'
                          : 'hover:scale-105 active:scale-95'
                      }`}
                      style={{ background: item.bgStyle }}
                    >
                      {item.icon}
                    </button>

                    {badge > 0 && (
                      <span className="pointer-events-none absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] font-black leading-[16px] text-center border border-white shadow-sm tabular-nums">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </div>
                );
              })}

              <div className="w-5 md:w-7 h-px bg-[#6f4f36]/20 shrink-0 my-0.5" />

              {/* Tác vụ nhanh đáy rail */}
              <button
                type="button"
                aria-label="Hỏi AI"
                title="Hỏi AI"
                onClick={onOpenAi}
                className="w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-full flex items-center justify-center text-[#7c3f00] bg-gradient-to-br from-amber-200/95 to-amber-400/90 border border-white/90 shadow-sm hover:scale-105 active:scale-95 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </button>

              <button
                type="button"
                aria-label={privacyMode ? 'Hiện số tiền' : 'Ẩn số tiền'}
                title={privacyMode ? 'Hiện số tiền' : 'Ẩn số tiền'}
                onClick={onTogglePrivacy}
                className={`w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-full flex items-center justify-center border transition-all hover:scale-105 active:scale-95 ${
                  privacyMode
                    ? 'bg-[#8B1D3B] text-white border-white/80 shadow-sm'
                    : 'bg-white/65 text-[#5B3F28] border-white/90'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-3.5 h-3.5 md:w-4 md:h-4" />
                ) : (
                  <Eye className="w-3.5 h-3.5 md:w-4 md:h-4" />
                )}
              </button>

              <button
                type="button"
                aria-label="Cài đặt"
                title="Cài đặt"
                onClick={onOpenSettings}
                className="w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-full flex items-center justify-center text-[#5B3F28] bg-white/65 border border-white/90 hover:bg-white hover:scale-105 active:scale-95 transition-all"
              >
                <Settings className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </button>

              {/* Nút thu gọn vào mép trái chỉ hiện trên Mobile */}
              <button
                type="button"
                aria-label="Thu thanh điều hướng vào mép trái"
                onClick={() => setMobileTucked(true)}
                className="md:hidden w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[#5B3F28]/80 bg-white/45 border border-white/75 active:scale-95 transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ============== TRẠNG THÁI MỞ RỘNG (PANEL ĐẦY ĐỦ) ============== */}
          {expanded && (
            <div className="flex flex-col gap-3 max-h-[calc(100vh-52px)]">
              {/* Header */}
              <div className="flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSelectRoute('HOME')}
                  className="flex items-center gap-2.5 text-left min-w-0"
                >
                  <div
                    className="glassy-sidebar-icon w-9 h-9 shrink-0 flex items-center justify-center"
                    style={{ background: 'linear-gradient(155deg, #9F1F42 0%, #631129 100%)' }}
                  >
                    <span className="text-[13px] font-black text-white">AH</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[15px] font-extrabold text-[#362417] truncate">
                        AHihi Mobile
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wide bg-gradient-to-r from-[#A8244A] to-[#7A1734] text-white shrink-0">
                        {isViewer ? 'VIEWER' : 'CBTD'}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#6f523a] truncate">
                      QLDN Agribank
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label="Thu gọn thanh điều hướng"
                  onClick={closeExpanded}
                  className="glassy-sidebar-toggle-btn shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Ô tìm kiếm nhanh */}
              <div className="relative shrink-0">
                <Search className="w-3.5 h-3.5 text-[#7a5b42] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchResults.length > 0) {
                      e.preventDefault();
                      searchResults[0].onRun();
                    }
                  }}
                  placeholder="Tìm nhanh..."
                  className="w-full pl-8 pr-14 py-2 rounded-xl text-[13px] text-[#362417] placeholder:text-[#86674e] bg-white/55 border border-white/85 shadow-inner focus:outline-none focus:bg-white/80 focus:border-white"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    aria-label="Xóa tìm kiếm"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#7a5b42] hover:bg-white/70"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="pointer-events-none hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold text-[#7a5b42] bg-white/60 border border-white/80 absolute right-2.5 top-1/2 -translate-y-1/2">
                    ⌘K
                  </span>
                )}
              </div>

              {/* Vùng cuộn menu */}
              <div className="glassy-sidebar-scroll flex-1 overflow-y-auto pr-0.5 space-y-3">
                {normalizedQuery ? (
                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[#7a5b42]">
                      Kết quả tìm kiếm ({searchResults.length})
                    </div>
                    {searchResults.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-[#7a5b42]">
                        Không tìm thấy mục phù hợp.
                      </div>
                    ) : (
                      searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={res.onRun}
                          className="glassy-sidebar-row w-full flex items-center gap-2.5 px-2.5 py-2 text-left"
                        >
                          <div
                            className="glassy-sidebar-icon w-7 h-7 shrink-0 flex items-center justify-center scale-[0.9]"
                            style={{ background: res.bgStyle }}
                          >
                            {res.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[#362417] truncate">
                              {res.label}
                            </div>
                            <div className="text-[10px] text-[#7a5b42] truncate">
                              {res.subtitle}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                ) : (
                  <>
                    {/* Nhóm 1: Tác vụ chính */}
                    <div className="space-y-0.5">
                      <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#7a5b42]">
                        Tác vụ chính
                      </div>
                      {primaryItems.map((item) => {
                        const isActive = activeRoute === item.route;
                        const badge = getBadgeCount(item.route);
                        return (
                          <button
                            key={item.route}
                            type="button"
                            onClick={() => handleSelectRoute(item.route)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-left ${
                              isActive ? 'glassy-sidebar-row-active' : 'glassy-sidebar-row'
                            }`}
                          >
                            <div
                              className="glassy-sidebar-icon w-7 h-7 shrink-0 flex items-center justify-center"
                              style={{ background: item.bgStyle }}
                            >
                              <div className="scale-[0.8] flex items-center justify-center">
                                {item.icon}
                              </div>
                            </div>
                            <span
                              className={`flex-1 text-[13px] truncate ${
                                isActive
                                  ? 'font-extrabold text-[#362417]'
                                  : 'font-semibold text-[#4b3524]'
                              }`}
                            >
                              {item.label}
                            </span>
                            {badge > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black leading-none tabular-nums shadow-sm">
                                {badge > 99 ? '99+' : badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Nhóm 2: Tra cứu & Nghiệp vụ */}
                    <div className="space-y-0.5">
                      <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#7a5b42]">
                        Tra cứu &amp; Nghiệp vụ
                      </div>
                      {lookupItems.map((item) => {
                        const isActive = activeRoute === item.route;
                        const subs = item.subKind ? getSubItems(item.subKind) : [];
                        const isSubOpen = Boolean(openSubGroups[item.route]);
                        return (
                          <div key={item.route} className="space-y-0.5">
                            <div
                              className={`flex items-center ${
                                isActive ? 'glassy-sidebar-row-active' : 'glassy-sidebar-row'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectRoute(item.route)}
                                className="flex-1 flex items-center gap-2.5 px-2.5 py-1.5 text-left min-w-0"
                              >
                                <div
                                  className="glassy-sidebar-icon w-7 h-7 shrink-0 flex items-center justify-center"
                                  style={{ background: item.bgStyle }}
                                >
                                  <div className="scale-[0.8] flex items-center justify-center">
                                    {item.icon}
                                  </div>
                                </div>
                                <span
                                  className={`flex-1 text-[13px] truncate ${
                                    isActive
                                      ? 'font-extrabold text-[#362417]'
                                      : 'font-semibold text-[#4b3524]'
                                  }`}
                                >
                                  {item.label}
                                </span>
                              </button>
                              {subs.length > 0 && (
                                <button
                                  type="button"
                                  aria-label={`Mở menu con ${item.shortLabel}`}
                                  onClick={() =>
                                    setOpenSubGroups((prev) => ({
                                      ...prev,
                                      [item.route]: !prev[item.route],
                                    }))
                                  }
                                  className="p-2 text-[#6f523a] hover:text-[#362417] transition-transform"
                                >
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                      isSubOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>
                              )}
                            </div>

                            {subs.length > 0 && isSubOpen && (
                              <div className="ml-9 pl-2.5 border-l border-[#8f6d52]/25 space-y-0.5 py-0.5">
                                {subs.map((sub) => (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleSelectSubItem(sub)}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold text-[#5b3f28] hover:bg-white/60 hover:text-[#8B1D3B] transition-colors"
                                  >
                                    {sub.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Thẻ Widget Trạng thái & Tác vụ nhanh */}
              <div className="glassy-sidebar-widget p-2.5 space-y-2 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7a5b42] truncate">
                      {scopeLabel}
                    </div>
                    <div className="text-[14px] font-extrabold text-[#362417] tabular-nums truncate">
                      {hasData
                        ? formatMillionOrBillion(kpi.totalBalance, privacyMode)
                        : 'Chưa nạp dữ liệu'}
                    </div>
                    {hasData && (
                      <div className="text-[10px] font-semibold text-[#6f523a] tabular-nums">
                        {kpi.totalCustomers} KH
                        {overdueCount > 0 ? ` • ${overdueCount} quá hạn` : ' • Ổn định'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      closeExpanded();
                      onOpenAi();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold text-[#3b2100] bg-gradient-to-br from-amber-300 to-amber-400 border border-white/85 shadow-sm hover:brightness-105 active:scale-95 transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Hỏi AI
                  </button>
                  {hasGasConfigured && (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => {
                        void onSyncDrive();
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[11px] font-bold text-[#3b2819] bg-white/75 border border-white/95 shadow-sm hover:bg-white active:scale-95 disabled:opacity-60 transition-all"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      Đồng bộ
                    </button>
                  )}
                </div>
              </div>

              {/* Dòng công tắc Chế độ riêng tư */}
              <div className="flex items-center justify-between px-1.5 py-0.5 shrink-0">
                <div className="flex items-center gap-2 text-[12px] font-bold text-[#4b3524]">
                  {privacyMode ? (
                    <EyeOff className="w-3.5 h-3.5 text-[#8B1D3B]" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[#6f523a]" />
                  )}
                  <span>Ẩn số tiền</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={privacyMode}
                  aria-label="Chế độ riêng tư ẩn số tiền"
                  onClick={onTogglePrivacy}
                  className={`relative w-10 h-5 rounded-full transition-colors duration-200 border ${
                    privacyMode
                      ? 'bg-[#8B1D3B] border-[#8B1D3B]'
                      : 'bg-[#cbb6a0]/70 border-white/80'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-transform duration-200 ${
                      privacyMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Footer hồ sơ */}
              <div className="pt-2 border-t border-[#8f6d52]/20 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#9F1F42] to-[#631129] border border-white/90 shadow-sm flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-extrabold text-[#362417] truncate">
                      {scopeLabel}
                    </div>
                    <div className="text-[10px] text-[#7a5b42] truncate">
                      {isViewer ? 'Chế độ Chỉ xem' : 'Cán bộ tín dụng'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Cài đặt & Nạp file"
                    title="Cài đặt"
                    onClick={() => {
                      closeExpanded();
                      onOpenSettings();
                    }}
                    className="p-1.5 rounded-xl bg-white/65 border border-white/90 text-[#4b3524] hover:bg-white transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                  {pinEnabled && (
                    <button
                      type="button"
                      aria-label="Khóa nhanh"
                      title="Khóa PIN"
                      onClick={() => {
                        closeExpanded();
                        onLockNow();
                      }}
                      className="p-1.5 rounded-xl bg-white/65 border border-white/90 text-[#4b3524] hover:bg-white transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Tooltip / Fan-out submenu nổi bên phải rail khi hover trên Desktop */}
      {!expanded && hoveredItem && (
        <div
          onMouseEnter={handleFlyoutEnter}
          onMouseLeave={handleRailMouseLeave}
          className="hidden md:flex fixed left-[86px] z-50 flex-col gap-1.5 -translate-y-1/2"
          style={{ top: `${Math.min(Math.max(hoverTop, 96), window.innerHeight - 110)}px` }}
        >
          {hoveredSubs.length > 0 ? (
            hoveredSubs.map((sub, idx) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectSubItem(sub)}
                className="glassy-fanout-card flex items-center gap-2 text-left"
                style={
                  {
                    '--fan-rot': `${FAN_ROTATIONS[idx] ?? 0}deg`,
                    '--fan-delay': `${idx * 35}ms`,
                  } as CSSProperties
                }
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#A8244A]" />
                <span>{sub.label}</span>
              </button>
            ))
          ) : (
            <div className="glassy-sidebar-tooltip flex items-center gap-2">
              <span>{hoveredItem.label}</span>
              {getBadgeCount(hoveredItem.route) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black leading-none tabular-nums">
                  {getBadgeCount(hoveredItem.route)}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
