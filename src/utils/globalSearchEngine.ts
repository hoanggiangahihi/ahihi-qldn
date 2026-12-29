import type { LoanRecord } from '../types/loan';
import type { CollateralLtvRule, PolicyCategory, PolicyRuleItem } from '../types/policy';
import type { BankScreenItem, LoanCase, PromoPackage, QuickNote } from '../types/workflow';
import type { ActiveRoute } from '../components/HomeDashboard';
import { POLICY_CATEGORY_LABELS } from './policyEngine';
import { PROMO_GROUP_LABELS, formatRateVN } from './workflowEngine';
import { removeDiacritics } from './vn';

export type GlobalSearchResultKind =
  | 'CUSTOMER'
  | 'POLICY'
  | 'PROMO'
  | 'CASE'
  | 'NOTE'
  | 'SCREEN'
  | 'ACTION';

export interface GlobalSearchInput {
  query: string;
  isViewer: boolean;
  isShared?: boolean;
  loans: LoanRecord[];
  overdueLdsSet: Set<string>;
  policyRules: PolicyRuleItem[];
  ltvRules: CollateralLtvRule[];
  promoPackages: PromoPackage[];
  quickNotes: QuickNote[];
  loanCases: LoanCase[];
  bankScreens: BankScreenItem[];
  hasGasConfigured: boolean;
}

export interface GlobalSearchResultItem {
  id: string;
  kind: GlobalSearchResultKind;
  title: string;
  subtitle: string;
  snippet?: string;
  badge?: string;
  badgeTone?: 'red' | 'amber' | 'violet' | 'cyan' | 'teal' | 'emerald' | 'slate';
  // Metadata điều hướng
  cif?: string;
  customerName?: string;
  totalBalance?: number;
  ldsCount?: number;
  maxDebtGroup?: number;
  overdueCount?: number;
  address?: string;
  udpCodes?: string[];
  purposes?: string[];
  policyCategory?: PolicyCategory | 'ALL';
  searchTerm?: string;
  caseId?: string;
  route?: ActiveRoute;
  quickAction?: 'AI' | 'SYNC' | 'PRIVACY' | 'SETTINGS';
}

export interface GlobalSearchResultGroup {
  kind: GlobalSearchResultKind;
  label: string;
  items: GlobalSearchResultItem[];
}

export const SUGGESTED_SEARCH_CHIPS: string[] = [
  'quá hạn',
  'thấu chi',
  'NOXH',
  'LTV',
  'trả nợ TCTD',
  'ưu đãi',
  'DPCB20',
  'phí trả nợ trước hạn',
];

const VIEWER_ROUTES: ActiveRoute[] = ['HOME', 'BTN1', 'BTN4', 'BTN6', 'BTN7', 'BTN8'];
const SHARED_ROUTES: ActiveRoute[] = ['HOME', 'BTN1', 'BTN2', 'BTN3', 'BTN6', 'BTN7', 'BTN8'];

/**
 * Tìm trường chứa từ khóa khớp đầu tiên và cắt gọn (~110 ký tự) quanh vị trí khớp.
 */
export function extractMatchSnippet(fields: string[], normalizedQuery: string): string {
  if (!normalizedQuery) return '';
  for (const raw of fields) {
    const text = (raw || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const norm = removeDiacritics(text);
    const idx = norm.indexOf(normalizedQuery);
    if (idx < 0) continue;

    if (text.length <= 115) return text;
    const start = Math.max(0, idx - 36);
    const end = Math.min(text.length, idx + normalizedQuery.length + 74);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < text.length ? '…' : '';
    return `${prefix}${text.slice(start, end).trim()}${suffix}`;
  }
  return '';
}

function getActionDefinitions(isViewer: boolean, isShared: boolean, hasGasConfigured: boolean) {
  const allNavItems: Array<{
    id: string;
    title: string;
    subtitle: string;
    route: ActiveRoute;
    keywords: string;
  }> = [
    { id: 'act-home', title: 'Trang chủ AHihi', subtitle: 'Điều hướng', route: 'HOME', keywords: 'trang chu home' },
    { id: 'act-btn1', title: '1. Dự kiến vay & Trả nợ', subtitle: 'Công cụ tính vay', route: 'BTN1', keywords: 'du kien vay tra no dsr lich tra no' },
    { id: 'act-btn2', title: '2. Note đã chốt với KH', subtitle: 'Ghi chú khách hàng', route: 'BTN2', keywords: 'note ghi chu khach hang dieu khoan' },
    { id: 'act-btn3', title: '3. Tiến độ cho vay (9 bước)', subtitle: 'Quản lý hồ sơ', route: 'BTN3', keywords: 'tien do 9 buoc ho so checklist' },
    { id: 'act-btn4', title: '4. Quản lý toàn bộ khoản vay', subtitle: 'Dư nợ & LDS', route: 'BTN4', keywords: 'quan ly khoan vay du no lds lav qua han' },
    { id: 'act-btn5', title: '5. Việc sau cho vay', subtitle: 'KT 30 ngày & ĐGL', route: 'BTN5', keywords: 'sau cho vay kt 30 ngay dgl bao hiem' },
    { id: 'act-btn6', title: '6. Gói vay ưu đãi & Lãi suất', subtitle: 'Tra cứu lãi suất', route: 'BTN6', keywords: 'goi vay uu dai lai suat huy dong ftp nim bieu phi' },
    { id: 'act-btn7', title: '7. Các màn hình ít dùng', subtitle: 'Mã màn hình IPCAS', route: 'BTN7', keywords: 'man hinh it dung dpcb20 dptp06 ipcas' },
    { id: 'act-btn8', title: '8. Quy chế - Quy định & TSBĐ', subtitle: 'Văn bản & LTV', route: 'BTN8', keywords: 'quy che quy dinh tsbd ltv noxh thau chi' },
  ];
  const navItems = allNavItems.filter((x) => {
    if (isViewer) return VIEWER_ROUTES.includes(x.route);
    if (isShared) return SHARED_ROUTES.includes(x.route);
    return true;
  });

  const quickItems: Array<{
    id: string;
    title: string;
    subtitle: string;
    quickAction: 'AI' | 'SYNC' | 'PRIVACY' | 'SETTINGS';
    keywords: string;
  }> = [
    { id: 'qa-ai', title: 'Hỏi AI trợ lý nghiệp vụ', subtitle: 'Tác vụ nhanh', quickAction: 'AI', keywords: 'hoi ai tro ly gemini tu van' },
    { id: 'qa-privacy', title: 'Chế độ riêng tư (Ẩn/Hiện số tiền)', subtitle: 'Tác vụ nhanh', quickAction: 'PRIVACY', keywords: 'an so tien rieng tu privacy bao mat' },
    { id: 'qa-settings', title: isShared ? 'Cài đặt & Sao lưu dữ liệu' : 'Cài đặt & Nạp file .XLS', subtitle: 'Hệ thống', quickAction: 'SETTINGS', keywords: 'cai dat nap file xls drive pin cau hinh sao luu' },
  ];

  if (hasGasConfigured && !isShared) {
    quickItems.push({
      id: 'qa-sync',
      title: 'Đồng bộ dữ liệu Google Drive',
      subtitle: 'Tác vụ nhanh',
      quickAction: 'SYNC',
      keywords: 'dong bo drive cap nhat du lieu sync',
    });
  }

  return { navItems, quickItems };
}

export function runGlobalSearch(input: GlobalSearchInput): GlobalSearchResultGroup[] {
  const rawQuery = input.query.trim();
  const qNorm = removeDiacritics(rawQuery);
  if (!qNorm) return [];

  const groups: GlobalSearchResultGroup[] = [];
  const wantsOverdue =
    qNorm === 'qua han' || qNorm === 'no qua han' || qNorm === 'lds qua han' || qNorm === 'qh';

  // 1. KHÁCH HÀNG & KHOẢN VAY (gộp theo CIF / tên KH) — Ẩn hoàn toàn khi chế độ SHARED
  if (!input.isShared) {
    const customerMap = new Map<
    string,
    {
      cif: string;
      customerName: string;
      totalBalance: number;
      ldsCount: number;
      maxDebtGroup: number;
      overdueCount: number;
      address: string;
      udpSet: Set<string>;
      purposeSet: Set<string>;
      loans: LoanRecord[];
    }
  >();

  for (const l of input.loans) {
    const key = l.cif || l.customerName;
    let g = customerMap.get(key);
    if (!g) {
      g = {
        cif: l.cif,
        customerName: l.customerName,
        totalBalance: 0,
        ldsCount: 0,
        maxDebtGroup: 1,
        overdueCount: 0,
        address: l.customerAddress || '',
        udpSet: new Set<string>(),
        purposeSet: new Set<string>(),
        loans: [],
      };
      customerMap.set(key, g);
    }
    g.totalBalance += l.balance || 0;
    g.ldsCount += 1;
    if (l.debtGroup > g.maxDebtGroup) g.maxDebtGroup = l.debtGroup;
    if (input.overdueLdsSet.has(l.ldsNo)) g.overdueCount += 1;
    if (!g.address && l.customerAddress) g.address = l.customerAddress;
    if (l.udpCode1) g.udpSet.add(l.udpCode1);
    if (l.udpCode2) g.udpSet.add(l.udpCode2);
    if (l.loanPurpose) g.purposeSet.add(l.loanPurpose);
    g.loans.push(l);
  }

  const matchedCustomers: Array<{ score: number; item: GlobalSearchResultItem }> = [];
  for (const g of customerMap.values()) {
    const nameNorm = removeDiacritics(g.customerName);
    const cifNorm = removeDiacritics(g.cif);
    const udpCodes = Array.from(g.udpSet);
    const purposes = Array.from(g.purposeSet);
    const extraFields = [
      ...g.loans.map((l) => l.ldsNo),
      ...g.loans.map((l) => l.lavNo),
      ...udpCodes,
      g.address,
      ...purposes,
      ...g.loans.map((l) => l.phone || ''),
    ];
    const hayNorm = removeDiacritics(`${nameNorm} ${cifNorm} ${extraFields.join(' ')}`);

    let score = 0;
    let matchSnippet = '';

    if (wantsOverdue && g.overdueCount > 0) {
      score = 60 + g.overdueCount * 10;
      matchSnippet = `Có ${g.overdueCount} LDS quá hạn`;
    } else if (nameNorm.startsWith(qNorm)) {
      score = 120;
    } else if (nameNorm.includes(qNorm)) {
      score = 100;
    } else if (cifNorm.includes(qNorm)) {
      score = 90;
      matchSnippet = `CIF: ${g.cif}`;
    } else if (hayNorm.includes(qNorm)) {
      score = 70;
      matchSnippet = extractMatchSnippet(extraFields, qNorm);
    }

    if (score > 0) {
      matchedCustomers.push({
        score,
        item: {
          id: `cust-${g.cif || g.customerName}`,
          kind: 'CUSTOMER',
          title: g.customerName,
          subtitle: `${g.ldsCount} LDS • Nhóm ${g.maxDebtGroup}${g.cif ? ` • CIF ${g.cif.slice(-9)}` : ''}`,
          snippet: matchSnippet || g.address || purposes[0] || undefined,
          badge: g.overdueCount > 0 ? `QH ${g.overdueCount}` : undefined,
          badgeTone: g.overdueCount > 0 ? 'red' : undefined,
          cif: g.cif,
          customerName: g.customerName,
          totalBalance: g.totalBalance,
          ldsCount: g.ldsCount,
          maxDebtGroup: g.maxDebtGroup,
          overdueCount: g.overdueCount,
          address: g.address,
          udpCodes,
          purposes,
          searchTerm: g.customerName,
        },
      });
    }
  }

  matchedCustomers.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.item.totalBalance || 0) - (a.item.totalBalance || 0);
  });

    if (matchedCustomers.length > 0) {
      groups.push({
        kind: 'CUSTOMER',
        label: 'Khách hàng & Khoản vay',
        items: matchedCustomers.slice(0, 8).map((x) => x.item),
      });
    }
  }

  // 2. QUY CHẾ - QUY ĐỊNH & TSBĐ (Mục 8)
  const policyItems: GlobalSearchResultItem[] = [];
  for (const r of input.policyRules) {
    const catLabel = POLICY_CATEGORY_LABELS[r.category] || '';
    const searchable = [
      r.title,
      r.docRef,
      r.replacesDocRef || '',
      catLabel,
      r.keyNumbers,
      r.conditions,
      r.summary,
      r.exclusions,
      input.isViewer ? '' : r.internalNote,
    ];
    const hay = removeDiacritics(searchable.join(' '));
    if (hay.includes(qNorm)) {
      const snippet = extractMatchSnippet(
        [r.keyNumbers, r.conditions, r.summary, r.exclusions, input.isViewer ? '' : r.internalNote],
        qNorm
      );
      policyItems.push({
        id: `pol-${r.id}`,
        kind: 'POLICY',
        title: r.title,
        subtitle: `${catLabel}${r.docRef ? ` • ${r.docRef}` : ''}`,
        snippet: snippet || r.summary || undefined,
        badge: r.docRef || undefined,
        badgeTone: 'cyan',
        policyCategory: r.category,
        searchTerm: rawQuery,
      });
    }
  }

  for (const ltv of input.ltvRules) {
    const searchable = [ltv.label, `${ltv.maxLtvPercent}%`, ltv.docRef, ltv.note, 'LTV', 'TSBD'];
    if (removeDiacritics(searchable.join(' ')).includes(qNorm)) {
      policyItems.push({
        id: `ltv-${ltv.id}`,
        kind: 'POLICY',
        title: `LTV TSBĐ: ${ltv.label}`,
        subtitle: `Tối đa ${ltv.maxLtvPercent}%${ltv.docRef ? ` • ${ltv.docRef}` : ''}`,
        snippet: ltv.note || undefined,
        badge: `≤ ${ltv.maxLtvPercent}%`,
        badgeTone: 'cyan',
        policyCategory: 'TSBD',
        searchTerm: '',
      });
    }
  }

  if (policyItems.length > 0) {
    groups.push({
      kind: 'POLICY',
      label: 'Quy chế – Quy định & TSBĐ',
      items: policyItems.slice(0, 6),
    });
  }

  // 3. GÓI VAY ƯU ĐÃI & LÃI SUẤT (Mục 6)
  const promoItems: GlobalSearchResultItem[] = [];
  for (const p of input.promoPackages) {
    const groupLabel = PROMO_GROUP_LABELS[p.group] || '';
    const minRate = p.tiers.length > 0 ? Math.min(...p.tiers.map((t) => t.rate)) : 0;
    const minTierMonths = p.tiers.length > 0 ? p.tiers[0].months : 0;
    const searchable = [
      p.name,
      p.docRef,
      groupLabel,
      p.conditions,
      p.prepaymentFee,
      p.floatFormula,
      input.isViewer ? '' : p.internalNote || '',
      ...p.tiers.map((t) => `${t.months} thang ${formatRateVN(t.rate)}`),
    ];
    if (removeDiacritics(searchable.join(' ')).includes(qNorm)) {
      const snippet = extractMatchSnippet(
        [p.conditions, p.prepaymentFee, p.floatFormula, input.isViewer ? '' : p.internalNote || ''],
        qNorm
      );
      promoItems.push({
        id: `promo-${p.id}`,
        kind: 'PROMO',
        title: p.name,
        subtitle: `${groupLabel}${p.docRef ? ` • ${p.docRef}` : ''}`,
        snippet: snippet || undefined,
        badge: minRate > 0 ? `Từ ${formatRateVN(minRate)} (${minTierMonths}T)` : undefined,
        badgeTone: 'violet',
        searchTerm: rawQuery,
      });
    }
  }

  if (promoItems.length > 0) {
    groups.push({
      kind: 'PROMO',
      label: 'Gói vay ưu đãi & Lãi suất',
      items: promoItems.slice(0, 6),
    });
  }

  // 4. HỒ SƠ 9 BƯỚC & NOTE KH (chỉ khi !isViewer)
  if (!input.isViewer) {
    const caseItems: GlobalSearchResultItem[] = [];
    for (const c of input.loanCases) {
      const searchable = [
        c.customerName,
        c.phone || '',
        c.agreedTerms.collateralDesc || '',
        c.agreedTerms.missingDocsNote || '',
        c.agreedTerms.extraNote || '',
      ];
      if (removeDiacritics(searchable.join(' ')).includes(qNorm)) {
        caseItems.push({
          id: `case-${c.id}`,
          kind: 'CASE',
          title: c.customerName,
          subtitle: `Hồ sơ 9 bước • ${c.termMonths} tháng`,
          snippet: extractMatchSnippet(searchable.slice(2), qNorm) || undefined,
          badge: c.status === 'ACTIVE' ? 'Đang chạy' : 'Hoàn tất',
          badgeTone: c.status === 'ACTIVE' ? 'emerald' : 'slate',
          caseId: c.id,
        });
      }
    }

    const noteItems: GlobalSearchResultItem[] = [];
    for (const n of input.quickNotes) {
      const searchable = [n.customerName, n.phone || '', n.content];
      if (removeDiacritics(searchable.join(' ')).includes(qNorm)) {
        noteItems.push({
          id: `note-${n.id}`,
          kind: 'NOTE',
          title: n.customerName,
          subtitle: 'Ghi chú nhanh khách hàng',
          snippet: extractMatchSnippet([n.content], qNorm) || n.content.slice(0, 100),
          badge: n.pinned ? 'Ghim' : undefined,
          badgeTone: 'amber',
        });
      }
    }

    if (caseItems.length > 0) {
      groups.push({
        kind: 'CASE',
        label: 'Hồ sơ 9 bước',
        items: caseItems.slice(0, 5),
      });
    }
    if (noteItems.length > 0) {
      groups.push({
        kind: 'NOTE',
        label: 'Ghi chú khách hàng',
        items: noteItems.slice(0, 5),
      });
    }
  }

  // 5. MÀN HÌNH ÍT DÙNG (Mục 7)
  const screenItems: GlobalSearchResultItem[] = [];
  for (const s of input.bankScreens) {
    const searchable = [s.code, s.title, s.category, s.note];
    if (removeDiacritics(searchable.join(' ')).includes(qNorm)) {
      screenItems.push({
        id: `scr-${s.id}`,
        kind: 'SCREEN',
        title: `${s.code} — ${s.title}`,
        subtitle: s.category || 'Màn hình ngân hàng',
        snippet: extractMatchSnippet([s.note], qNorm) || s.note || undefined,
        badge: s.code,
        badgeTone: 'teal',
        searchTerm: s.code || rawQuery,
      });
    }
  }

  if (screenItems.length > 0) {
    groups.push({
      kind: 'SCREEN',
      label: 'Màn hình ít dùng (IPCAS)',
      items: screenItems.slice(0, 5),
    });
  }

  // 6. ĐIỀU HƯỚNG & TÁC VỤ NHANH
  const { navItems, quickItems } = getActionDefinitions(
    input.isViewer,
    Boolean(input.isShared),
    input.hasGasConfigured
  );
  const actionItems: GlobalSearchResultItem[] = [];

  for (const nav of navItems) {
    if (removeDiacritics(`${nav.title} ${nav.subtitle} ${nav.keywords}`).includes(qNorm)) {
      actionItems.push({
        id: nav.id,
        kind: 'ACTION',
        title: nav.title,
        subtitle: nav.subtitle,
        route: nav.route,
      });
    }
  }

  for (const qa of quickItems) {
    if (removeDiacritics(`${qa.title} ${qa.subtitle} ${qa.keywords}`).includes(qNorm)) {
      actionItems.push({
        id: qa.id,
        kind: 'ACTION',
        title: qa.title,
        subtitle: qa.subtitle,
        quickAction: qa.quickAction,
      });
    }
  }

  if (actionItems.length > 0) {
    groups.push({
      kind: 'ACTION',
      label: 'Điều hướng & Tác vụ nhanh',
      items: actionItems.slice(0, 6),
    });
  }

  return groups;
}
