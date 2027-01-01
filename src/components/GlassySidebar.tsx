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
  LayoutGrid,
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
} from 'lucide-react';
import type { PortfolioKpi } from '../types/loan';
import type { PolicyCategory } from '../types/policy';
import { formatMillionOrBillion, removeDiacritics } from '../utils/vn';
import type { ActiveRoute } from './HomeDashboard';

export type PromoTabKey = 'PROMOS' | 'FEES' | 'DEPOSIT' | 'FTP';

interface GlassySidebarProps {
  isViewer?: boolean;
  isShared?: boolean;
  sharedNotesCount?: number;
  sharedCasesCount?: number;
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
  onOpenGlobalSearch: () => void;
  onHideSidebarShowTiles?: () => void;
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
  monoBgStyle: string;
  isHome?: boolean;
  subKind?: 'PROMO' | 'POLICY';
}

const SIDEBAR_ITEMS: SidebarItemDef[] = [
  {
    route: 'HOME',
    label: 'Trang chủ AHihi',
    shortLabel: 'Trang chủ',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    monoBgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    isHome: true,
  },
  {
    route: 'BTN1',
    label: '1. Dự kiến vay',
    shortLabel: 'Dự kiến vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN2',
    label: '2. Note khách hàng',
    shortLabel: 'Note KH',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN3',
    label: '3. Tiến độ 9 bước',
    shortLabel: 'Tiến độ 9 bước',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN4',
    label: '4. Quản lý khoản vay',
    shortLabel: 'Quản lý vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    monoBgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
  },
  {
    route: 'BTN5',
    label: '5. Việc sau cho vay',
    shortLabel: 'Sau cho vay',
    group: 'PRIMARY',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
  {
    route: 'BTN6',
    label: '6. Gói vay ưu đãi & LS',
    shortLabel: 'Gói ưu đãi',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    subKind: 'PROMO',
  },
  {
    route: 'BTN7',
    label: '7. Màn hình ít dùng',
    shortLabel: 'Ít dùng',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
  {
    route: 'BTN8',
    label: '8. Quy chế & TSBĐ',
    shortLabel: 'Quy chế',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    subKind: 'POLICY',
  },
  {
    route: 'BTN9',
    label: '9. Khoán KPI & Lương',
    shortLabel: 'Khoán 2027',
    group: 'LOOKUP',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
];

function renderRailIcon(route: ActiveRoute): ReactNode {
  const cls = 'w-5 h-5 md:w-6 md:h-6 text-white drop-shadow-sm';
  switch (route) {
    case 'HOME':
      return (
        <span className="text-[17px] md:text-[21px] font-black leading-none tracking-tight text-white drop-shadow-sm">
          AHi
        </span>
      );
    case 'BTN1':
      return <Calculator className={cls} />;
    case 'BTN2':
      return <FileText className={cls} />;
    case 'BTN3':
      return <ListChecks className={cls} />;
    case 'BTN4':
      return <Wallet className={cls} />;
    case 'BTN5':
      return <ShieldCheck className={cls} />;
    case 'BTN6':
      return <Percent className={cls} />;
    case 'BTN7':
      return <Monitor className={cls} />;
    case 'BTN8':
      return <BookOpen className={cls} />;
    case 'BTN9':
      return <ListChecks className={cls} />;
  }
}

function renderSmallIcon(route: ActiveRoute): ReactNode {
  const cls = 'w-4 h-4 text-white drop-shadow-sm';
  switch (route) {
    case 'HOME':
      return <span className="text-[11px] font-black leading-none text-white">AHi</span>;
    case 'BTN1':
      return <Calculator className={cls} />;
    case 'BTN2':
      return <FileText className={cls} />;
    case 'BTN3':
      return <ListChecks className={cls} />;
    case 'BTN4':
      return <Wallet className={cls} />;
    case 'BTN5':
      return <ShieldCheck className={cls} />;
    case 'BTN6':
      return <Percent className={cls} />;
    case 'BTN7':
      return <Monitor className={cls} />;
    case 'BTN8':
      return <BookOpen className={cls} />;
    case 'BTN9':
      return <ListChecks className={cls} />;
  }
}

const VIEWER_ROUTES: ActiveRoute[] = ['HOME', 'BTN1', 'BTN4', 'BTN6', 'BTN7', 'BTN8'];

const FAN_ROTATIONS = [-5, -1.5, 2, 5];

export function GlassySidebar({
  isViewer = false,
  isShared = false,
  sharedNotesCount = 0,
  sharedCasesCount = 0,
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
  onOpenGlobalSearch,
  onHideSidebarShowTiles,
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
    if (isShared) return 0;
    if (route === 'BTN4') return overdueCount;
    if (route === 'BTN5') return postLoanUrgentCount;
    return 0;
  };

  const isItemOwnerLocked = (route: ActiveRoute) =>
    isShared && (route === 'BTN4' || route === 'BTN5');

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
    setHoveredRoute(null);
    if (expanded) closeExpanded();
    onOpenGlobalSearch();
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
  }, [expanded, onOpenGlobalSearch]);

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
    if (typeof window === 'undefined' || window.innerWidth >= 768) return;
    if (activeRoute === 'HOME') {
      setMobileTucked(false);
    } else {
      setMobileTucked(true);
    }
  }, [activeRoute]);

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
          icon: renderSmallIcon(item.route),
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
              icon: renderSmallIcon(item.route),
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

    if (hasGasConfigured && !isShared) {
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
        className="md:hidden fixed left-0 top-1/2 -translate-y-1/2 z-40 glassy-sidebar-edge-handle w-7 h-[72px] flex flex-col items-center justify-center gap-0.5 text-[#520A1C]"
      >
        <span className="text-[10px] font-black text-[#AE1C3F] leading-none">AHi</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    );
  }

  const showMobileSubBackdrop = !expanded && !mobileTucked && activeRoute !== 'HOME';

  return (
    <>
      {/* Backdrop mờ nhẹ khi mở rộng */}
      {expanded && (
        <div
          aria-hidden="true"
          onClick={closeExpanded}
          className="fixed inset-0 z-40 bg-[#2A0912]/25 backdrop-blur-[2px] transition-opacity duration-200"
        />
      )}

      {/* Backdrop trên màn hình con Mobile khi người dùng chủ động bung lại rail dọc 3x */}
      {showMobileSubBackdrop && (
        <div
          aria-hidden="true"
          onClick={() => setMobileTucked(true)}
          className="md:hidden fixed inset-0 z-40 bg-[#2A0912]/25 backdrop-blur-[2px] transition-opacity duration-200"
        />
      )}

      {/* Thanh Glassy SideBar */}
      <aside
        aria-label="Thanh điều hướng Glassy SideBar"
        className={`fixed z-50 transition-all duration-200 ${
          expanded
            ? 'left-3 top-1/2 -translate-y-1/2 w-[280px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)]'
            : activeRoute === 'HOME'
              ? 'left-2 top-[max(162px,calc(env(safe-area-inset-top,0px)+118px))] bottom-3 translate-y-0 md:left-3 md:top-1/2 md:bottom-auto md:-translate-y-1/2 w-[102px] md:w-[138px] md:max-h-[calc(100vh-24px)]'
              : 'left-2 top-3 bottom-3 translate-y-0 md:left-3 md:top-1/2 md:bottom-auto md:-translate-y-1/2 w-[102px] md:w-[138px] md:max-h-[calc(100vh-24px)]'
        }`}
      >
        <div
          className={`glassy-sidebar-shell relative flex flex-col ${
            expanded
              ? 'rounded-[28px] p-3.5 max-h-[calc(100vh-24px)]'
              : 'rounded-[34px] md:rounded-[44px] py-2 px-1.5 md:py-3 md:px-2 h-full md:h-auto md:max-h-[calc(100vh-24px)]'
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
              className="glassy-sidebar-toggle-btn absolute -right-3.5 top-5 z-20"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          {/* ============== TRẠNG THÁI THU GỌN (RAIL DỌC) ============== */}
          {!expanded && (
            <div className="glassy-sidebar-scroll flex flex-col items-center gap-1.5 md:gap-2.5 overflow-y-auto overflow-x-visible py-0.5">
              {/* Nút tìm kiếm kính tròn */}
              <button
                type="button"
                aria-label="Tìm nhanh"
                title="Tìm nhanh (⌘K)"
                onClick={openAndFocusSearch}
                className="w-[40px] h-[40px] md:w-[48px] md:h-[48px] shrink-0 rounded-full flex items-center justify-center text-[#520A1C] btn-3d-secondary"
              >
                <Search className="w-4 h-4 md:w-5 md:h-5" />
              </button>

              <div className="w-14 md:w-20 h-px bg-[#AE1C3F]/20 shrink-0 my-0.5" />

              {/* Danh sách icon các mục nghiệp vụ */}
              {visibleItems.map((item) => {
                const isActive = activeRoute === item.route;
                const badge = getBadgeCount(item.route);
                const ownerLocked = isItemOwnerLocked(item.route);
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
                      aria-label={ownerLocked ? `${item.label} (Chủ sở hữu)` : item.label}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleSelectRoute(item.route)}
                      className={`glassy-sidebar-icon nav-item-bg w-[78px] h-[50px] md:w-[104px] md:h-[64px] flex flex-col items-center justify-center gap-0.5 md:gap-1 px-1.5 ${
                        isActive
                          ? 'glassy-sidebar-icon-active'
                          : ownerLocked
                            ? 'opacity-60 hover:opacity-85 active:scale-95'
                            : 'hover:scale-105 active:scale-95'
                      }`}
                      style={
                        {
                          '--item-bg-mono': item.monoBgStyle,
                          '--item-bg-classic': item.bgStyle,
                        } as CSSProperties
                      }
                    >
                      {renderRailIcon(item.route)}
                      <span className="text-[8.5px] md:text-[10px] font-extrabold text-white/95 leading-none text-center line-clamp-1 drop-shadow-sm">
                        {item.shortLabel}
                      </span>
                    </button>

                    {ownerLocked && (
                      <span className="pointer-events-none absolute -top-1 -right-1 w-[18px] h-[18px] rounded-full bg-slate-800 text-amber-200 flex items-center justify-center border border-white shadow-sm">
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}

                    {badge > 0 && (
                      <span className="pointer-events-none absolute -top-1 -right-1 min-w-[18px] h-[18px] md:min-w-[22px] md:h-[22px] px-1 rounded-full bg-red-500 text-white text-[10px] md:text-[11px] font-black leading-[16px] md:leading-[20px] text-center border border-white shadow-sm tabular-nums">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </div>
                );
              })}

              <div className="w-14 md:w-20 h-px bg-[#AE1C3F]/20 shrink-0 my-0.5" />

              {/* Tác vụ nhanh đáy rail */}
              <button
                type="button"
                aria-label="Hỏi AI"
                title="Hỏi AI"
                onClick={onOpenAi}
                className="w-[40px] h-[40px] md:w-[48px] md:h-[48px] shrink-0 rounded-full flex items-center justify-center glass-header-btn-gold"
              >
                <Sparkles className="w-4 h-4 md:w-5 md:h-5" />
              </button>

              <button
                type="button"
                aria-label={privacyMode ? 'Hiện số tiền' : 'Ẩn số tiền'}
                title={privacyMode ? 'Hiện số tiền' : 'Ẩn số tiền'}
                onClick={onTogglePrivacy}
                className={`w-[40px] h-[40px] md:w-[48px] md:h-[48px] shrink-0 rounded-full flex items-center justify-center ${
                  privacyMode ? 'btn-3d-primary' : 'btn-3d-secondary text-[#520A1C]'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="w-4 h-4 md:w-5 md:h-5" />
                ) : (
                  <Eye className="w-4 h-4 md:w-5 md:h-5" />
                )}
              </button>

              <button
                type="button"
                aria-label="Cài đặt"
                title="Cài đặt"
                onClick={onOpenSettings}
                className="w-[40px] h-[40px] md:w-[48px] md:h-[48px] shrink-0 rounded-full flex items-center justify-center text-[#520A1C] btn-3d-secondary"
              >
                <Settings className="w-4 h-4 md:w-5 md:h-5" />
              </button>

              {/* Nút thu gọn vào mép trái chỉ hiện trên Mobile */}
              <button
                type="button"
                aria-label="Thu thanh điều hướng vào mép trái"
                onClick={() => setMobileTucked(true)}
                className="md:hidden w-[52px] h-[28px] shrink-0 rounded-full flex items-center justify-center text-[#520A1C] btn-3d-secondary"
              >
                <ChevronLeft className="w-4 h-4" />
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
                    className="glassy-sidebar-icon-sm w-9 h-9 shrink-0 flex items-center justify-center"
                    style={{ background: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)' }}
                  >
                    <span className="text-[12px] font-black text-white">AHi</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[15px] font-extrabold text-[#520A1C] truncate">
                        AHihi Mobile
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black tracking-wide bg-gradient-to-r from-[#C4254B] to-[#8A1432] text-white shrink-0">
                        {isViewer ? 'VIEWER' : isShared ? 'SHARED' : 'CBTD'}
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#614C52] truncate">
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
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>

              {/* Nút mở tìm kiếm toàn hệ thống */}
              <button
                type="button"
                onClick={openAndFocusSearch}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] font-semibold text-[#614C52] bg-white/90 border-[1.5px] border-[#D8B8C1] shadow-sm hover:bg-white hover:border-[#AE1C3F] hover:text-[#520A1C] transition-colors shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-[#AE1C3F] shrink-0" />
                <span className="flex-1 text-left truncate">Tìm KH, quy chế, gói vay...</span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold text-[#614C52] bg-[#F8EAEE] border border-[#DEC2CA] shrink-0">
                  ⌘K
                </span>
              </button>

              {/* Vùng cuộn menu */}
              <div className="glassy-sidebar-scroll flex-1 overflow-y-auto pr-0.5 space-y-3">
                {normalizedQuery ? (
                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[#614C52]">
                      Kết quả tìm kiếm ({searchResults.length})
                    </div>
                    {searchResults.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-[#614C52]">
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
                            className="glassy-sidebar-icon-sm w-7 h-7 shrink-0 flex items-center justify-center"
                            style={{ background: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)' }}
                          >
                            {res.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[#231418] truncate">
                              {res.label}
                            </div>
                            <div className="text-[10px] text-[#614C52] truncate">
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
                      <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#614C52]">
                        Tác vụ chính
                      </div>
                      {primaryItems.map((item) => {
                        const isActive = activeRoute === item.route;
                        const badge = getBadgeCount(item.route);
                        const ownerLocked = isItemOwnerLocked(item.route);
                        return (
                          <button
                            key={item.route}
                            type="button"
                            onClick={() => handleSelectRoute(item.route)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-left ${
                              isActive ? 'glassy-sidebar-row-active' : 'glassy-sidebar-row'
                            } ${ownerLocked ? 'opacity-65' : ''}`}
                          >
                            <div
                              className="glassy-sidebar-icon-sm nav-item-bg w-7 h-7 shrink-0 flex items-center justify-center"
                              style={
                                {
                                  '--item-bg-mono': item.monoBgStyle,
                                  '--item-bg-classic': item.bgStyle,
                                } as CSSProperties
                              }
                            >
                              {renderSmallIcon(item.route)}
                            </div>
                            <span
                              className={`flex-1 text-[13px] truncate ${
                                isActive
                                  ? 'font-extrabold text-[#AE1C3F]'
                                  : 'font-semibold text-[#231418]'
                              }`}
                            >
                              {item.label}
                            </span>
                            {ownerLocked && (
                              <Lock className="w-3.5 h-3.5 text-[#614C52] shrink-0" />
                            )}
                            {badge > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black leading-none tabular-nums shadow-sm">
                                {badge > 99 ? '99+' : badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Nhóm 2: Tra cứu & Nghiệp vụ */}
                    <div className="space-y-0.5">
                      <div className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#614C52]">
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
                                  className="glassy-sidebar-icon-sm nav-item-bg w-7 h-7 shrink-0 flex items-center justify-center"
                                  style={
                                    {
                                      '--item-bg-mono': item.monoBgStyle,
                                      '--item-bg-classic': item.bgStyle,
                                    } as CSSProperties
                                  }
                                >
                                  {renderSmallIcon(item.route)}
                                </div>
                                <span
                                  className={`flex-1 text-[13px] truncate ${
                                    isActive
                                      ? 'font-extrabold text-[#AE1C3F]'
                                      : 'font-semibold text-[#231418]'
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
                                  className="p-2 text-[#614C52] hover:text-[#AE1C3F] transition-transform"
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
                              <div className="ml-9 pl-2.5 border-l border-[#AE1C3F]/25 space-y-0.5 py-0.5">
                                {subs.map((sub) => (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleSelectSubItem(sub)}
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold text-[#520A1C] hover:bg-white hover:text-[#AE1C3F] transition-colors"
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
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#614C52] truncate">
                      {isShared ? 'Dữ liệu riêng trên máy' : scopeLabel}
                    </div>
                    <div className="text-[14px] font-extrabold text-[#520A1C] tabular-nums truncate">
                      {isShared
                        ? `${sharedNotesCount} note • ${sharedCasesCount} hồ sơ`
                        : hasData
                          ? formatMillionOrBillion(kpi.totalBalance, privacyMode)
                          : 'Chưa nạp dữ liệu'}
                    </div>
                    {!isShared && hasData && (
                      <div className="text-[10px] font-semibold text-[#614C52] tabular-nums">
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
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[11px] font-extrabold glass-header-btn-gold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Hỏi AI
                  </button>
                  {!isShared && hasGasConfigured && (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => {
                        void onSyncDrive();
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[11px] font-bold btn-3d-secondary"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      Đồng bộ
                    </button>
                  )}
                </div>
              </div>

              {/* Dòng công tắc Chế độ riêng tư */}
              <div className="flex items-center justify-between px-1.5 py-0.5 shrink-0">
                <div className="flex items-center gap-2 text-[12px] font-bold text-[#231418]">
                  {privacyMode ? (
                    <EyeOff className="w-3.5 h-3.5 text-[#AE1C3F]" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[#614C52]" />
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
                      ? 'bg-[#AE1C3F] border-[#6E0F27]'
                      : 'bg-[#D8B8C1] border-[#C9A3AE]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white shadow transition-transform duration-200 ${
                      privacyMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {onHideSidebarShowTiles && (
                <button
                  type="button"
                  onClick={() => {
                    closeExpanded();
                    onHideSidebarShowTiles();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-[12px] font-bold btn-3d-secondary shrink-0"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Hiện 8 nút &amp; Ẩn Sidebar</span>
                </button>
              )}

              {/* Footer hồ sơ */}
              <div className="pt-2 border-t border-[#AE1C3F]/20 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#C4254B] to-[#8A1432] border border-white/90 shadow-sm flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12px] font-extrabold text-[#520A1C] truncate">
                      {isShared ? 'Người dùng' : scopeLabel}
                    </div>
                    <div className="text-[10px] text-[#614C52] truncate">
                      {isViewer
                        ? 'Chế độ Chỉ xem'
                        : isShared
                          ? 'Lưu riêng trên thiết bị'
                          : 'Cán bộ tín dụng'}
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
                    className="p-1.5 rounded-xl btn-3d-secondary"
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
                      className="p-1.5 rounded-xl btn-3d-secondary"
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
          className="hidden md:flex fixed left-[116px] z-50 flex-col gap-2 -translate-y-1/2"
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
                <span className="w-1.5 h-1.5 rounded-full bg-[#AE1C3F]" />
                <span>{sub.label}</span>
              </button>
            ))
          ) : (
            <div className="glassy-sidebar-tooltip flex items-center gap-2">
              <span>
                {isItemOwnerLocked(hoveredItem.route)
                  ? `${hoveredItem.label} (Chủ sở hữu)`
                  : hoveredItem.label}
              </span>
              {isItemOwnerLocked(hoveredItem.route) && (
                <Lock className="w-3 h-3 text-[#614C52]" />
              )}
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
