import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  Calculator,
  FileText,
  ListChecks,
  Percent,
  ShieldCheck,
  Wallet,
  Monitor,
  BookOpen,
} from 'lucide-react';
import type { ActiveRoute } from './HomeDashboard';

interface LiquidGlassDockProps {
  isViewer?: boolean;
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  overdueCount: number;
  postLoanUrgentCount: number;
  hidden?: boolean;
}

interface DockItemDef {
  route: ActiveRoute;
  label: string;
  bgStyle: string;
  monoBgStyle: string;
  isHome?: boolean;
}

const DOCK_ITEMS: DockItemDef[] = [
  {
    route: 'HOME',
    label: 'Trang chủ AHihi',
    bgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    monoBgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    isHome: true,
  },
  {
    route: 'BTN1',
    label: '1. Dự kiến vay',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN2',
    label: '2. Note khách hàng',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN3',
    label: '3. Tiến độ 9 bước',
    bgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
    monoBgStyle: 'linear-gradient(155deg, #AE1C3F 0%, #76112A 100%)',
  },
  {
    route: 'BTN4',
    label: '4. Quản lý khoản vay',
    bgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
    monoBgStyle: 'linear-gradient(155deg, #C4254B 0%, #8A1432 100%)',
  },
  {
    route: 'BTN5',
    label: '5. Việc sau cho vay',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
  {
    route: 'BTN6',
    label: '6. Gói vay ưu đãi',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
  {
    route: 'BTN8',
    label: '8. Quy chế & TSBĐ',
    bgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
    monoBgStyle: 'linear-gradient(155deg, #8A1432 0%, #580B1F 100%)',
  },
];

function renderDockIcon(route: ActiveRoute) {
  const cls = 'w-5 h-5 sm:w-[22px] sm:h-[22px] text-white drop-shadow-sm';
  switch (route) {
    case 'HOME':
      return (
        <span className="text-[14px] sm:text-[16px] font-black tracking-tight text-white drop-shadow-sm">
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
  }
}

export function LiquidGlassDock({
  isViewer = false,
  activeRoute,
  onNavigate,
  overdueCount,
  postLoanUrgentCount,
  hidden = false,
}: LiquidGlassDockProps) {
  const visibleItems = isViewer
    ? DOCK_ITEMS.filter(
        (it) =>
          it.route === 'HOME' ||
          it.route === 'BTN1' ||
          it.route === 'BTN4' ||
          it.route === 'BTN6' ||
          it.route === 'BTN8'
      )
    : DOCK_ITEMS;
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseCentersRef = useRef<number[]>([]);
  const lastTouchNavRef = useRef<number>(0);
  const touchClearTimerRef = useRef<number | null>(null);

  const [pointerX, setPointerX] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const captureBaseCenters = () => {
    baseCentersRef.current = itemRefs.current.slice(0, visibleItems.length).map((el) => {
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
  };

  useEffect(() => {
    itemRefs.current = itemRefs.current.slice(0, visibleItems.length);
    baseCentersRef.current = [];
  }, [visibleItems.length]);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 640);
      baseCentersRef.current = [];
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (touchClearTimerRef.current !== null) {
        window.clearTimeout(touchClearTimerRef.current);
      }
    };
  }, []);

  // Tự ẩn thanh Dock khi bàn phím ảo mở trên điện thoại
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
  }, []);

  const findNearestIndex = (x: number): number | null => {
    const centers = baseCentersRef.current;
    if (centers.length === 0) return null;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < centers.length; i += 1) {
      const d = Math.abs(x - centers[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestDist <= 72 ? bestIdx : null;
  };

  const radius = isMobile ? 95 : 115;
  const maxScaleDelta = isMobile ? 0.44 : 0.52;
  const maxLift = isMobile ? 14 : 16;
  const maxMargin = isMobile ? 5 : 8;

  const isHidden = hidden || keyboardOpen;

  return (
    <nav
      aria-label="Thanh điều hướng nhanh kiểu Dock"
      className={`fixed left-1/2 -translate-x-1/2 z-40 transition-all duration-200 ${
        isHidden
          ? 'opacity-0 translate-y-8 pointer-events-none'
          : 'opacity-100 translate-y-0'
      }`}
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
    >
      <div
        className="liquid-dock-shell px-2.5 sm:px-3.5 py-2 flex items-end gap-1.5 sm:gap-2.5 select-none"
        onMouseEnter={() => {
          captureBaseCenters();
        }}
        onMouseMove={(e) => {
          if (baseCentersRef.current.length === 0) {
            captureBaseCenters();
          }
          setPointerX(e.clientX);
          setActiveIndex(findNearestIndex(e.clientX));
        }}
        onMouseLeave={() => {
          setPointerX(null);
          setActiveIndex(null);
        }}
        onTouchStart={(e) => {
          if (touchClearTimerRef.current !== null) {
            window.clearTimeout(touchClearTimerRef.current);
            touchClearTimerRef.current = null;
          }
          captureBaseCenters();
          const x = e.touches[0]?.clientX;
          if (typeof x === 'number') {
            setPointerX(x);
            setActiveIndex(findNearestIndex(x));
          }
        }}
        onTouchMove={(e) => {
          const x = e.touches[0]?.clientX;
          if (typeof x === 'number') {
            setPointerX(x);
            setActiveIndex(findNearestIndex(x));
          }
        }}
        onTouchEnd={() => {
          const targetIdx = activeIndex;
          lastTouchNavRef.current = Date.now();
          if (targetIdx !== null && visibleItems[targetIdx]) {
            onNavigate(visibleItems[targetIdx].route);
          }
          touchClearTimerRef.current = window.setTimeout(() => {
            setPointerX(null);
            setActiveIndex(null);
            touchClearTimerRef.current = null;
          }, 140);
        }}
        onTouchCancel={() => {
          setPointerX(null);
          setActiveIndex(null);
        }}
      >
        {visibleItems.map((item, idx) => {
          const cx = baseCentersRef.current[idx];
          let wave = 0;
          if (pointerX !== null && typeof cx === 'number' && cx > 0) {
            const dist = Math.abs(pointerX - cx);
            if (dist < radius) {
              wave = 0.5 * (1 + Math.cos((Math.PI * dist) / radius));
            }
          }

          const scale = 1 + maxScaleDelta * wave;
          const liftY = -maxLift * wave;
          const extraMargin = maxMargin * wave;
          const isCurrent = activeRoute === item.route;
          const showTooltip = activeIndex === idx && pointerX !== null;

          const badgeCount =
            item.route === 'BTN4'
              ? overdueCount
              : item.route === 'BTN5'
                ? postLoanUrgentCount
                : 0;

          return (
            <Fragment key={item.route}>
              <button
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                aria-label={item.label}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => {
                  if (Date.now() - lastTouchNavRef.current < 400) return;
                  onNavigate(item.route);
                }}
                className="relative flex flex-col items-center focus:outline-none"
                style={{
                  marginLeft: extraMargin > 0.2 ? `${extraMargin}px` : undefined,
                  marginRight: extraMargin > 0.2 ? `${extraMargin}px` : undefined,
                  zIndex: showTooltip ? 30 : Math.round(10 + wave * 10),
                  transition:
                    pointerX === null
                      ? 'margin 220ms cubic-bezier(0.34, 1.56, 0.64, 1)'
                      : 'none',
                }}
              >
                {showTooltip && (
                  <span className="liquid-dock-tooltip">{item.label}</span>
                )}

                <span
                  className="liquid-dock-icon nav-item-bg w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center"
                  style={
                    {
                      '--item-bg-mono': item.monoBgStyle,
                      '--item-bg-classic': item.bgStyle,
                      transform: `translate3d(0, ${liftY}px, 0) scale(${scale})`,
                      transformOrigin: 'bottom center',
                      transition:
                        pointerX === null
                          ? 'transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1)'
                          : 'transform 60ms linear',
                    } as CSSProperties
                  }
                >
                  {renderDockIcon(item.route)}
                </span>

                {badgeCount > 0 && (
                  <span
                    className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center border border-white/80 shadow-md pointer-events-none tabular-nums"
                    style={{
                      transform: `translate3d(0, ${liftY}px, 0) scale(${Math.min(1.18, 1 + 0.16 * wave)})`,
                    }}
                  >
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}

                <span
                  className={`mt-1 liquid-dock-dot transition-opacity duration-200 ${
                    isCurrent ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>

              {item.isHome && (
                <div
                  aria-hidden="true"
                  className="w-px h-8 bg-white/25 mx-0.5 self-center rounded-full"
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
