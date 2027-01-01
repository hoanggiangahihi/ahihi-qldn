import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  FileText,
  ListChecks,
  Monitor,
  Percent,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { LoanRecord } from '../types/loan';
import type { CollateralLtvRule, PolicyCategory, PolicyRuleItem } from '../types/policy';
import type { BankScreenItem, LoanCase, PromoPackage, QuickNote } from '../types/workflow';
import {
  SUGGESTED_SEARCH_CHIPS,
  runGlobalSearch,
  type GlobalSearchResultItem,
  type GlobalSearchResultKind,
} from '../utils/globalSearchEngine';
import { formatMillionOrBillion, maskCustomerName } from '../utils/vn';
import type { ActiveRoute } from './HomeDashboard';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  isViewer: boolean;
  isShared?: boolean;
  privacyMode: boolean;
  loans: LoanRecord[];
  overdueLdsSet: Set<string>;
  policyRules: PolicyRuleItem[];
  ltvRules: CollateralLtvRule[];
  promoPackages: PromoPackage[];
  quickNotes: QuickNote[];
  loanCases: LoanCase[];
  bankScreens: BankScreenItem[];
  hasGasConfigured: boolean;
  onSelectCustomer: (payload: { cif: string; customerName: string }) => void;
  onSelectPolicy: (payload: { category: PolicyCategory | 'ALL'; searchTerm: string }) => void;
  onSelectPromo: (payload: { searchTerm: string }) => void;
  onSelectCase: (caseId: string) => void;
  onSelectNote: () => void;
  onSelectScreen: (code: string) => void;
  onSelectRoute: (route: ActiveRoute) => void;
  onQuickAction: (action: 'AI' | 'SYNC' | 'PRIVACY' | 'SETTINGS') => void;
}

const BADGE_TONE_CLASSES: Record<NonNullable<GlobalSearchResultItem['badgeTone']>, string> = {
  red: 'bg-red-100 text-red-700 border-red-200',
  amber: 'bg-amber-100 text-amber-800 border-amber-200',
  violet: 'bg-violet-100 text-violet-800 border-violet-200',
  cyan: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  teal: 'bg-teal-100 text-teal-800 border-teal-200',
  emerald: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

function renderKindIcon(kind: GlobalSearchResultKind) {
  switch (kind) {
    case 'CUSTOMER':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #A8244A 0%, #661029 100%)' }}
        >
          <User className="w-4 h-4" />
        </div>
      );
    case 'POLICY':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #06B6D4 0%, #0E7490 100%)' }}
        >
          <BookOpen className="w-4 h-4" />
        </div>
      );
    case 'PROMO':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #A855F7 0%, #7E22CE 100%)' }}
        >
          <Percent className="w-4 h-4" />
        </div>
      );
    case 'CASE':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #6366F1 0%, #1E40AF 100%)' }}
        >
          <ListChecks className="w-4 h-4" />
        </div>
      );
    case 'NOTE':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #F59E0B 0%, #C2410C 100%)' }}
        >
          <FileText className="w-4 h-4" />
        </div>
      );
    case 'SCREEN':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #14B8A6 0%, #0E7490 100%)' }}
        >
          <Monitor className="w-4 h-4" />
        </div>
      );
    case 'ACTION':
      return (
        <div
          className="glassy-sidebar-icon-sm w-8 h-8 shrink-0 flex items-center justify-center text-white"
          style={{ background: 'linear-gradient(155deg, #78716C 0%, #44403C 100%)' }}
        >
          <Compass className="w-4 h-4" />
        </div>
      );
  }
}

export function GlobalSearchModal({
  open,
  onClose,
  isViewer,
  isShared = false,
  privacyMode,
  loans,
  overdueLdsSet,
  policyRules,
  ltvRules,
  promoPackages,
  quickNotes,
  loanCases,
  bankScreens,
  hasGasConfigured,
  onSelectCustomer,
  onSelectPolicy,
  onSelectPromo,
  onSelectCase,
  onSelectNote,
  onSelectScreen,
  onSelectRoute,
  onQuickAction,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setActiveIdx(0);
    const t = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const groups = useMemo(() => {
    if (!query.trim()) return [];
    return runGlobalSearch({
      query,
      isViewer,
      isShared,
      loans,
      overdueLdsSet,
      policyRules,
      ltvRules,
      promoPackages,
      quickNotes,
      loanCases,
      bankScreens,
      hasGasConfigured,
    });
  }, [
    query,
    isViewer,
    isShared,
    loans,
    overdueLdsSet,
    policyRules,
    ltvRules,
    promoPackages,
    quickNotes,
    loanCases,
    bankScreens,
    hasGasConfigured,
  ]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  // Top khách hàng cần chú ý khi ô tìm kiếm trống (ẩn ở chế độ SHARED)
  const priorityCustomers = useMemo(() => {
    if (isShared || loans.length === 0) return [];
    const map = new Map<
      string,
      {
        cif: string;
        customerName: string;
        totalBalance: number;
        ldsCount: number;
        overdueCount: number;
        address: string;
      }
    >();
    for (const l of loans) {
      const key = l.cif || l.customerName;
      let g = map.get(key);
      if (!g) {
        g = {
          cif: l.cif,
          customerName: l.customerName,
          totalBalance: 0,
          ldsCount: 0,
          overdueCount: 0,
          address: l.customerAddress || '',
        };
        map.set(key, g);
      }
      g.totalBalance += l.balance || 0;
      g.ldsCount += 1;
      if (overdueLdsSet.has(l.ldsNo)) g.overdueCount += 1;
      if (!g.address && l.customerAddress) g.address = l.customerAddress;
    }
    return Array.from(map.values())
      .sort((a, b) => {
        if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
        return b.totalBalance - a.totalBalance;
      })
      .slice(0, 4);
  }, [isShared, loans, overdueLdsSet]);

  if (!open) return null;

  const activateItem = (item: GlobalSearchResultItem) => {
    onClose();
    switch (item.kind) {
      case 'CUSTOMER':
        onSelectCustomer({
          cif: item.cif || '',
          customerName: item.customerName || item.title,
        });
        break;
      case 'POLICY':
        onSelectPolicy({
          category: item.policyCategory || 'ALL',
          searchTerm: item.searchTerm ?? query.trim(),
        });
        break;
      case 'PROMO':
        onSelectPromo({
          searchTerm: item.searchTerm ?? query.trim(),
        });
        break;
      case 'CASE':
        if (item.caseId) onSelectCase(item.caseId);
        break;
      case 'NOTE':
        onSelectNote();
        break;
      case 'SCREEN':
        onSelectScreen(item.searchTerm || '');
        break;
      case 'ACTION':
        if (item.route) onSelectRoute(item.route);
        else if (item.quickAction) onQuickAction(item.quickAction);
        break;
    }
  };

  let runningIndex = -1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm toàn hệ thống AHihi Mobile"
      className="fixed inset-0 z-[60] flex items-start justify-center bg-[#23160c]/40 backdrop-blur-[4px] p-3 pt-10 sm:pt-16"
      onClick={onClose}
    >
      <div
        className="glassy-sidebar-shell w-full max-w-2xl rounded-[28px] overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ô nhập tìm kiếm lớn */}
        <div className="p-3.5 sm:p-4 border-b border-[#8f6d52]/20 flex items-center gap-2.5 bg-white/40">
          <Search className="w-5 h-5 text-[#AE1C3F] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => (flatItems.length ? (i + 1) % flatItems.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) =>
                  flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0
                );
              } else if (e.key === 'Enter' && flatItems[activeIdx]) {
                e.preventDefault();
                activateItem(flatItems[activeIdx]);
              }
            }}
            placeholder={
              isShared
                ? 'Tìm note KH, hồ sơ 9 bước, quy chế, LTV, gói ưu đãi, mã màn hình...'
                : 'Tìm tên KH, CIF, LDS, mã UDP, địa chỉ, quy chế, LTV, gói ưu đãi...'
            }
            className="flex-1 min-w-0 bg-transparent text-base sm:text-[15px] font-semibold text-[#362417] placeholder:text-[#86674e] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              aria-label="Xóa từ khóa"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1.5 rounded-full text-[#6f523a] hover:bg-white/70"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-[#5b3f28] bg-white/70 border border-white/90 hover:bg-white"
          >
            ESC
          </button>
        </div>

        {/* Vùng kết quả */}
        <div className="glassy-sidebar-scroll flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {!query.trim() ? (
            <>
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7a5b42] px-1">
                  Gợi ý tìm nhanh
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setQuery(chip);
                        inputRef.current?.focus();
                      }}
                      className="px-3 py-1.5 rounded-full text-xs font-bold text-[#4b3524] bg-white/75 border border-white/95 shadow-sm hover:bg-white hover:text-[#AE1C3F] active:scale-95 transition-all"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              {priorityCustomers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7a5b42] px-1">
                    Khách hàng cần chú ý
                  </div>
                  <div className="space-y-1.5">
                    {priorityCustomers.map((c) => (
                      <button
                        key={c.cif || c.customerName}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectCustomer({ cif: c.cif, customerName: c.customerName });
                        }}
                        className="glassy-sidebar-row w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left bg-white/50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderKindIcon('CUSTOMER')}
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#362417] truncate">
                              {maskCustomerName(c.customerName, privacyMode)}
                            </div>
                            <div className="text-[11px] text-[#6f523a] truncate">
                              {c.ldsCount} LDS
                              {c.address ? ` • ${privacyMode ? '***' : c.address}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-extrabold text-[#AE1C3F] tabular-nums">
                            {formatMillionOrBillion(c.totalBalance, privacyMode)}
                          </div>
                          {c.overdueCount > 0 && (
                            <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black leading-none tabular-nums">
                              QH {c.overdueCount}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-white/45 border border-white/80 p-3 text-xs text-[#5b3f28]">
                💡 Mẹo: Gõ <b>tên KH</b> (có hoặc không dấu), <b>số LDS</b>, <b>mã UDP</b>,{' '}
                <b>địa chỉ</b>, hoặc điều kiện quy chế như <b>150%</b>, <b>LTV</b>, <b>NOXH</b>,{' '}
                <b>thấu chi</b>. Nhấn <b>⌘K / Ctrl+K</b> bất cứ lúc nào để mở.
              </div>
            </>
          ) : groups.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <div className="text-sm font-bold text-[#4b3524]">
                Không tìm thấy kết quả khớp với «{query.trim()}»
              </div>
              <p className="text-xs text-[#7a5b42]">
                Thử gõ từ khóa ngắn hơn (không dấu), mã số văn bản, hoặc hỏi trực tiếp trợ lý AI.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={group.kind} className="space-y-1.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7a5b42] px-1">
                    {group.label} ({group.items.length})
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      runningIndex += 1;
                      const currentIndex = runningIndex;
                      const isActive = currentIndex === activeIdx;
                      const displayTitle =
                        item.kind === 'CUSTOMER'
                          ? maskCustomerName(item.title, privacyMode)
                          : item.title;
                      const displaySnippet =
                        item.kind === 'CUSTOMER' && privacyMode && item.address && item.snippet === item.address
                          ? '***'
                          : item.snippet;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIdx(currentIndex)}
                          onClick={() => activateItem(item)}
                          className={`w-full flex items-start gap-2.5 px-3 py-2.5 text-left ${
                            isActive ? 'glassy-sidebar-row-active' : 'glassy-sidebar-row bg-white/40'
                          }`}
                        >
                          {renderKindIcon(item.kind)}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-extrabold text-[#362417] truncate">
                                {displayTitle}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {item.kind === 'CUSTOMER' &&
                                  typeof item.totalBalance === 'number' && (
                                    <span className="text-xs font-extrabold text-[#AE1C3F] tabular-nums">
                                      {formatMillionOrBillion(item.totalBalance, privacyMode)}
                                    </span>
                                  )}
                                {item.badge && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold leading-none whitespace-nowrap ${
                                      BADGE_TONE_CLASSES[item.badgeTone || 'slate']
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-[11px] font-semibold text-[#6f523a] truncate mt-0.5">
                              {item.subtitle}
                            </div>
                            {displaySnippet && (
                              <div className="text-[11px] text-[#5b3f28]/90 mt-1 line-clamp-2">
                                {displaySnippet}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Nút hỏi AI mở rộng ở đáy */}
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickAction('AI');
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs sm:text-sm font-extrabold text-[#3b2100] bg-gradient-to-br from-amber-300 to-amber-400 border border-white/90 shadow-sm hover:brightness-105 active:scale-[0.99] transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>Hỏi AI về «{query.trim()}»</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
