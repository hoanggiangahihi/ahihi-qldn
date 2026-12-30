import type {
  AppSettings,
  DebtGroupStat,
  DueLabel,
  LavStatus,
  LoanRecord,
  LoanTermKey,
  LoanTermStat,
  OfficerSummary,
  PortfolioBreakdown,
  PortfolioKpi,
  ScopeMode,
  SectorDetailStat,
  SectorTT15Stat,
  Table1Row,
  Table2Row,
} from '../types/loan';
import type { CollateralRecord } from '../types/postLoan';
import {
  compareViName,
  formatShortDateVN,
  formatThousandsDot,
  getMonthBounds,
  removeDiacritics,
} from './vn';

/**
 * Chuẩn hóa khóa định danh CBTD để lọc & gom nhóm đồng nhất.
 */
export function normalizeOfficerKey(officerCode?: string, officerName?: string): string {
  const code = (officerCode || '').trim().toUpperCase();
  if (code) return code;
  const nameNorm = removeDiacritics(officerName || '');
  return nameNorm ? `NAME:${nameNorm}` : '';
}

/**
 * Lọc danh sách theo phạm vi: Của tôi (theo mã/tên CBTD cấu hình) hoặc Toàn PGD (có thể lọc theo 1 CBTD).
 */
export function filterByScope(
  loans: LoanRecord[],
  scope: ScopeMode,
  settings: Pick<AppSettings, 'officerCode' | 'officerName'>,
  selectedOfficerCode = ''
): { loans: LoanRecord[]; fallbackUsed: boolean } {
  if (scope === 'ALL') {
    const target = selectedOfficerCode.trim();
    if (!target || loans.length === 0) {
      return { loans, fallbackUsed: false };
    }
    const filtered = loans.filter(
      (item) => normalizeOfficerKey(item.officerCode, item.officerName) === target
    );
    return { loans: filtered, fallbackUsed: false };
  }

  if (loans.length === 0) {
    return { loans, fallbackUsed: false };
  }

  const targetCode = settings.officerCode.trim().toUpperCase();
  const targetName = removeDiacritics(settings.officerName);

  const matched = loans.filter((item) => {
    const code = item.officerCode.trim().toUpperCase();
    const name = removeDiacritics(item.officerName);
    if (targetCode && code && code === targetCode) return true;
    if (targetName && name && name === targetName) return true;
    return false;
  });

  if (matched.length > 0) {
    return { loans: matched, fallbackUsed: false };
  }

  // Nếu file chỉ có duy nhất 1 CBTD và chưa khớp tên cấu hình, vẫn giữ dữ liệu kèm cờ cảnh báo nhẹ
  const uniqueOfficers = new Set(loans.map((l) => l.officerCode || l.officerName).filter(Boolean));
  if (uniqueOfficers.size <= 1) {
    return { loans, fallbackUsed: true };
  }

  return { loans: [], fallbackUsed: false };
}

/**
 * Bảng 1 (Những LDS đến hạn):
 * - Chỉ hiện LDS có ngày đến hạn Gốc (AO) HOẶC Lãi (AP) <= cuối tháng hiện tại.
 * - Nếu Gốc và Lãi lệch ngày: xếp theo ngày gần/sớm hơn, kèm ghi chú ngày còn lại.
 * - Thứ tự: Quá hạn lên đầu -> Ngày đến hạn tăng dần -> Tên KH (tiếng Việt) -> Ngày LDS (J) tăng dần.
 */
export function computeTable1(loans: LoanRecord[], todayISO: string): Table1Row[] {
  const { endOfThisMonthISO } = getMonthBounds(todayISO);
  const rows: Table1Row[] = [];

  for (const loan of loans) {
    const ao = loan.nextPrincipalDate;
    const ap = loan.nextInterestDate;
    if (!ao && !ap) continue; // Thấu chi trống cả 2 cột tự động bỏ qua

    let earliestDate = '';
    let dueLabel: DueLabel = 'Gốc';
    let mismatchNote = '';

    if (ao && ap) {
      if (ao === ap) {
        earliestDate = ao;
        dueLabel = 'Gốc & Lãi';
      } else if (ao < ap) {
        earliestDate = ao;
        dueLabel = 'Gốc';
        mismatchNote = `Lãi: ${formatShortDateVN(ap, todayISO)}`;
      } else {
        earliestDate = ap;
        dueLabel = 'Lãi';
        mismatchNote = `Gốc: ${formatShortDateVN(ao, todayISO)}`;
      }
    } else if (ao) {
      earliestDate = ao;
      dueLabel = 'Gốc';
    } else {
      earliestDate = ap;
      dueLabel = 'Lãi';
    }

    if (earliestDate > endOfThisMonthISO) continue;

    const isPrincipalDueThisMonth = Boolean(ao && ao <= endOfThisMonthISO);
    const isInterestDueThisMonth = Boolean(ap && ap <= endOfThisMonthISO);
    const displayPrincipalAmt =
      isPrincipalDueThisMonth && (loan.duePrincipalAmt ?? 0) > 0
        ? loan.duePrincipalAmt
        : undefined;
    const displayInterestAmt =
      isInterestDueThisMonth && (loan.dueInterestAmt ?? 0) > 0
        ? loan.dueInterestAmt
        : undefined;
    const displayTotalDueAmt =
      isPrincipalDueThisMonth &&
      isInterestDueThisMonth &&
      displayPrincipalAmt !== undefined &&
      displayInterestAmt !== undefined
        ? displayPrincipalAmt + displayInterestAmt
        : undefined;

    rows.push({
      ...loan,
      earliestDate,
      dueLabel,
      mismatchNote,
      isOverdue: earliestDate < todayISO,
      isDueToday: earliestDate === todayISO,
      isPrincipalDueThisMonth,
      isInterestDueThisMonth,
      displayPrincipalAmt,
      displayInterestAmt,
      displayTotalDueAmt,
    });
  }

  return rows.slice().sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.earliestDate !== b.earliestDate) {
      return a.earliestDate < b.earliestDate ? -1 : 1;
    }
    const nameCmp = compareViName(a.customerName, b.customerName);
    if (nameCmp !== 0) return nameCmp;
    if (a.ldsDate !== b.ldsDate) {
      return a.ldsDate < b.ldsDate ? -1 : 1;
    }
    return a.ldsNo < b.ldsNo ? -1 : a.ldsNo > b.ldsNo ? 1 : 0;
  });
}

/**
 * Bảng 2 (Các LAV quá hạn, hết hạn tháng này, hết hạn tháng sau):
 * - Mỗi LAV chỉ hiện đúng 1 dòng dù có nhiều LDS.
 * - Dư nợ = tổng cột R (dsbsbal) của tất cả LDS thuộc LAV đó.
 */
export function computeTable2(loans: LoanRecord[], todayISO: string): Table2Row[] {
  const { endOfThisMonthISO, startOfNextMonthISO, endOfNextMonthISO } = getMonthBounds(todayISO);

  const grouped = new Map<string, LoanRecord[]>();
  for (const loan of loans) {
    if (!loan.lavNo) continue;
    const list = grouped.get(loan.lavNo);
    if (list) {
      list.push(loan);
    } else {
      grouped.set(loan.lavNo, [loan]);
    }
  }

  const statusPriority: Record<LavStatus, number> = {
    OVERDUE: 0,
    THIS_MONTH: 1,
    NEXT_MONTH: 2,
  };

  const result: Table2Row[] = [];

  grouped.forEach((ldsItems, lavNo) => {
    const head = ldsItems[0];
    const matDate = head.lavMaturityDate;
    if (!matDate) return;

    let status: LavStatus | null = null;
    if (matDate < todayISO) {
      status = 'OVERDUE';
    } else if (matDate >= todayISO && matDate <= endOfThisMonthISO) {
      status = 'THIS_MONTH';
    } else if (matDate >= startOfNextMonthISO && matDate <= endOfNextMonthISO) {
      status = 'NEXT_MONTH';
    }

    if (!status) return;

    let totalBalance = 0;
    let maxDebtGroup = 1;
    for (const item of ldsItems) {
      totalBalance += item.balance || 0;
      if (item.debtGroup > maxDebtGroup) maxDebtGroup = item.debtGroup;
    }

    result.push({
      lavNo,
      cif: head.cif,
      customerName: head.customerName,
      customerType: head.customerType,
      customerTypeName: head.customerTypeName,
      lavDate: head.lavDate,
      lavMaturityDate: matDate,
      loanType: head.loanType,
      totalBalance,
      ldsCount: ldsItems.length,
      maxDebtGroup,
      isBadDebt: maxDebtGroup >= 3,
      status,
      officerCode: head.officerCode,
      officerName: head.officerName,
      ldsItems,
    });
  });

  return result.slice().sort((a, b) => {
    const pDiff = statusPriority[a.status] - statusPriority[b.status];
    if (pDiff !== 0) return pDiff;
    if (a.lavMaturityDate !== b.lavMaturityDate) {
      return a.lavMaturityDate < b.lavMaturityDate ? -1 : 1;
    }
    return compareViName(a.customerName, b.customerName);
  });
}

/**
 * Tính các chỉ số KPI tổng hợp theo đúng 5 quy ước nghiệp vụ.
 */
export function computeKpi(
  loans: LoanRecord[],
  table1Rows: Table1Row[],
  table2Rows: Table2Row[]
): PortfolioKpi {
  const customerTypeByCif = new Map<string, 'CA_NHAN' | 'TO_CHUC'>();
  const lavSet = new Set<string>();
  const ldsSet = new Set<string>();

  let totalBalance = 0;
  let badDebtBalance = 0;
  let badDebtLdss = 0;
  let group2Balance = 0;
  let group2Ldss = 0;

  for (const item of loans) {
    if (item.cif && !customerTypeByCif.has(item.cif)) {
      customerTypeByCif.set(item.cif, item.customerType);
    }
    if (item.lavNo) lavSet.add(item.lavNo);
    if (item.ldsNo) ldsSet.add(item.ldsNo);

    totalBalance += item.balance || 0;
    if (item.isBadDebt) {
      badDebtBalance += item.balance || 0;
      badDebtLdss++;
    } else if (item.debtGroup === 2) {
      group2Balance += item.balance || 0;
      group2Ldss++;
    }
  }

  let individualCustomers = 0;
  let orgCustomers = 0;
  customerTypeByCif.forEach((t) => {
    if (t === 'CA_NHAN') individualCustomers++;
    else orgCustomers++;
  });

  const overdueLdss = table1Rows.filter((r) => r.isOverdue).length;
  const thisMonthLdss = table1Rows.length - overdueLdss;

  return {
    totalCustomers: customerTypeByCif.size,
    individualCustomers,
    orgCustomers,
    totalLavs: lavSet.size,
    totalLdss: ldsSet.size || loans.length,
    totalBalance,
    badDebtBalance,
    badDebtLdss,
    badDebtRatio: totalBalance > 0 ? (badDebtBalance / totalBalance) * 100 : 0,
    group2Balance,
    group2Ldss,
    overdueLdss,
    thisMonthLdss,
    expiringLavs: table2Rows.length,
  };
}

/**
 * Phân nhóm thời hạn vay: Thấu chi, Ngắn hạn, Trung và dài hạn (gộp Trung hạn TK 212 + Dài hạn TK 213).
 */
export function getLoanTermKey(loanType: string): LoanTermKey {
  const s = removeDiacritics(loanType || '');
  if (s.includes('thau chi')) return 'THAU_CHI';
  if (s.includes('ngan han') || s.includes('211')) return 'NGAN_HAN';
  return 'TRUNG_DAI_HAN';
}

const HOUSE_SECTOR_CODES = new Set([
  '240101',
  '240106',
  '240108',
  '240112',
  '240117',
  '240118',
]);

/**
 * Phân loại mã ngành kinh tế theo Thông tư 15/2023/TT-NHNN (đồng bộ với Bảng 4 AGRIBANK_WORKBENCH).
 */
export function classifySectorTT15(sectorCode?: string, loanPurpose?: string): string {
  const code = String(sectorCode || '').trim();
  const md = removeDiacritics(loanPurpose || '');

  if (/^24/.test(code)) {
    if (HOUSE_SECTOR_CODES.has(code) || md.includes('nha o') || md.includes('dat o')) {
      return 'T1. Phục vụ đời sống — Mua, xây dựng, sửa chữa Nhà ở & Đất ở';
    }
    return 'T2. Phục vụ đời sống — Tiêu dùng khác & Thẻ';
  }
  if (/^(01|1\d{4}$)/.test(code)) return 'A. Nông nghiệp, lâm nghiệp và thủy sản';
  if (/^(05|5\d{4}$)/.test(code)) return 'C. Công nghiệp chế biến, chế tạo';
  if (/^(07|7\d{4}$)/.test(code)) return 'F. Xây dựng';
  if (/^(09|9\d{4}$|10)/.test(code)) return 'G. Bán buôn và bán lẻ; sửa chữa ô tô, mô tô';
  if (/^12/.test(code)) return 'H. Vận tải, kho bãi';
  if (/^13/.test(code)) return 'I. Dịch vụ lưu trú và ăn uống';
  if (/^14/.test(code)) return 'R. Nghệ thuật, vui chơi và giải trí';
  if (/^20/.test(code)) return 'S. Hoạt động dịch vụ khác';

  if (md.includes('nha o') || md.includes('dat o')) {
    return 'T1. Phục vụ đời sống — Mua, xây dựng, sửa chữa Nhà ở & Đất ở';
  }
  if (md.includes('tieu dung') || md.includes('sinh hoat')) {
    return 'T2. Phục vụ đời sống — Tiêu dùng khác & Thẻ';
  }
  if (md.includes('ban buon') || md.includes('ban le') || md.includes('ban o to')) {
    return 'G. Bán buôn và bán lẻ; sửa chữa ô tô, mô tô';
  }
  if (md.includes('van tai')) {
    return 'H. Vận tải, kho bãi';
  }
  return 'Z. Ngành kinh tế / Mục đích khác';
}

/**
 * Tính cơ cấu danh mục theo Nhóm nợ, Thời hạn vay và Mã ngành kinh tế (TT 15/2023/TT-NHNN).
 */
export function computePortfolioBreakdown(loans: LoanRecord[]): PortfolioBreakdown {
  const allCifs = new Set<string>();
  const allLds = new Set<string>();
  let totalBalance = 0;
  let totalGroup2Balance = 0;
  let totalBadDebtBalance = 0;
  let weightedRateSum = 0;

  interface GroupAcc {
    cifs: Set<string>;
    ldsCount: number;
    balance: number;
  }
  const groupMap = new Map<number, GroupAcc>();
  for (let g = 1; g <= 5; g++) {
    groupMap.set(g, { cifs: new Set<string>(), ldsCount: 0, balance: 0 });
  }

  const termLabels: Record<LoanTermKey, string> = {
    THAU_CHI: 'Dư nợ Thấu chi',
    NGAN_HAN: 'Dư nợ ngắn hạn',
    TRUNG_DAI_HAN: 'Dư nợ trung và dài hạn',
  };
  const termMap = new Map<LoanTermKey, GroupAcc>([
    ['THAU_CHI', { cifs: new Set<string>(), ldsCount: 0, balance: 0 }],
    ['NGAN_HAN', { cifs: new Set<string>(), ldsCount: 0, balance: 0 }],
    ['TRUNG_DAI_HAN', { cifs: new Set<string>(), ldsCount: 0, balance: 0 }],
  ]);

  interface DetailAcc {
    sectorCode: string;
    loanPurpose: string;
    cifs: Set<string>;
    ldsCount: number;
    balance: number;
    group2Balance: number;
    badDebtBalance: number;
    weightedRateSum: number;
  }
  interface SectorAcc {
    label: string;
    cifs: Set<string>;
    ldsCount: number;
    balance: number;
    group2Balance: number;
    badDebtBalance: number;
    weightedRateSum: number;
    details: Map<string, DetailAcc>;
  }
  const sectorMap = new Map<string, SectorAcc>();

  let hasAnySectorField = false;

  for (const loan of loans) {
    const bal = loan.balance || 0;
    const rate = loan.interestRate || 0;
    const dg = loan.debtGroup >= 1 && loan.debtGroup <= 5 ? loan.debtGroup : 1;

    if (loan.cif) allCifs.add(loan.cif);
    if (loan.ldsNo) allLds.add(loan.ldsNo);
    totalBalance += bal;
    weightedRateSum += bal * rate;
    if (dg === 2) totalGroup2Balance += bal;
    if (dg >= 3) totalBadDebtBalance += bal;

    const gAcc = groupMap.get(dg)!;
    if (loan.cif) gAcc.cifs.add(loan.cif);
    gAcc.ldsCount += 1;
    gAcc.balance += bal;

    const tKey = getLoanTermKey(loan.loanType);
    const tAcc = termMap.get(tKey)!;
    if (loan.cif) tAcc.cifs.add(loan.cif);
    tAcc.ldsCount += 1;
    tAcc.balance += bal;

    const sCode = (loan.sectorCode || '').trim();
    const sPurpose = (loan.loanPurpose || '').trim();
    if (sCode || sPurpose) hasAnySectorField = true;

    const secLabel = classifySectorTT15(sCode, sPurpose);
    let secAcc = sectorMap.get(secLabel);
    if (!secAcc) {
      secAcc = {
        label: secLabel,
        cifs: new Set<string>(),
        ldsCount: 0,
        balance: 0,
        group2Balance: 0,
        badDebtBalance: 0,
        weightedRateSum: 0,
        details: new Map<string, DetailAcc>(),
      };
      sectorMap.set(secLabel, secAcc);
    }
    if (loan.cif) secAcc.cifs.add(loan.cif);
    secAcc.ldsCount += 1;
    secAcc.balance += bal;
    if (dg === 2) secAcc.group2Balance += bal;
    if (dg >= 3) secAcc.badDebtBalance += bal;
    secAcc.weightedRateSum += bal * rate;

    const detPurpose = sPurpose || '(Chưa gắn mục đích)';
    const detKey = `${sCode}||${detPurpose}`;
    let detAcc = secAcc.details.get(detKey);
    if (!detAcc) {
      detAcc = {
        sectorCode: sCode,
        loanPurpose: detPurpose,
        cifs: new Set<string>(),
        ldsCount: 0,
        balance: 0,
        group2Balance: 0,
        badDebtBalance: 0,
        weightedRateSum: 0,
      };
      secAcc.details.set(detKey, detAcc);
    }
    if (loan.cif) detAcc.cifs.add(loan.cif);
    detAcc.ldsCount += 1;
    detAcc.balance += bal;
    if (dg === 2) detAcc.group2Balance += bal;
    if (dg >= 3) detAcc.badDebtBalance += bal;
    detAcc.weightedRateSum += bal * rate;
  }

  const pct = (val: number) => (totalBalance > 0 ? (val * 100) / totalBalance : 0);

  // Nhóm nợ: duyệt 1..5, ẩn hoàn toàn nhóm không có dữ liệu
  const debtGroups: DebtGroupStat[] = [];
  for (let g = 1; g <= 5; g++) {
    const acc = groupMap.get(g)!;
    if (acc.ldsCount === 0 && acc.balance === 0) continue;
    debtGroups.push({
      group: g,
      label: `Nhóm ${g}`,
      customerCount: acc.cifs.size,
      ldsCount: acc.ldsCount,
      balance: acc.balance,
      ratio: pct(acc.balance),
    });
  }

  // Thời hạn vay: luôn giữ đủ 3 dòng cố định
  const terms: LoanTermStat[] = (['THAU_CHI', 'NGAN_HAN', 'TRUNG_DAI_HAN'] as LoanTermKey[]).map(
    (key) => {
      const acc = termMap.get(key)!;
      return {
        key,
        label: termLabels[key],
        customerCount: acc.cifs.size,
        ldsCount: acc.ldsCount,
        balance: acc.balance,
        ratio: pct(acc.balance),
      };
    }
  );

  // Ngành kinh tế TT 15/2023: sắp xếp giảm dần theo dư nợ
  const sectors: SectorTT15Stat[] = Array.from(sectorMap.values())
    .map((sec) => {
      const details: SectorDetailStat[] = Array.from(sec.details.values())
        .map((det) => ({
          sectorCode: det.sectorCode,
          loanPurpose: det.loanPurpose,
          customerCount: det.cifs.size,
          ldsCount: det.ldsCount,
          balance: det.balance,
          ratio: pct(det.balance),
          group2Balance: det.group2Balance,
          badDebtBalance: det.badDebtBalance,
          weightedAvgRate: det.balance > 0 ? det.weightedRateSum / det.balance : 0,
        }))
        .sort((a, b) => {
          if (b.balance !== a.balance) return b.balance - a.balance;
          return compareViName(a.loanPurpose, b.loanPurpose);
        });

      return {
        label: sec.label,
        customerCount: sec.cifs.size,
        ldsCount: sec.ldsCount,
        balance: sec.balance,
        ratio: pct(sec.balance),
        group2Balance: sec.group2Balance,
        badDebtBalance: sec.badDebtBalance,
        weightedAvgRate: sec.balance > 0 ? sec.weightedRateSum / sec.balance : 0,
        details,
      };
    })
    .sort((a, b) => {
      if (b.balance !== a.balance) return b.balance - a.balance;
      return compareViName(a.label, b.label);
    });

  return {
    totalBalance,
    totalCustomers: allCifs.size,
    totalLdss: allLds.size || loans.length,
    totalGroup2Balance,
    totalBadDebtBalance,
    weightedAvgRate: totalBalance > 0 ? weightedRateSum / totalBalance : 0,
    debtGroups,
    terms,
    sectors,
    hasSectorData: loans.length === 0 || hasAnySectorField,
  };
}

/**
 * Tổng hợp chỉ số dư nợ, nợ xấu & quá hạn theo từng Cán bộ tín dụng (dành cho Trưởng/Phó phòng).
 */
export function computeOfficerSummaries(loans: LoanRecord[], todayISO: string): OfficerSummary[] {
  interface OfficerAcc {
    officerCode: string;
    officerName: string;
    cifs: Set<string>;
    ldsCount: number;
    totalBalance: number;
    badDebtBalance: number;
    group2Balance: number;
    overdueLdss: number;
  }

  const map = new Map<string, OfficerAcc>();

  for (const loan of loans) {
    const key = normalizeOfficerKey(loan.officerCode, loan.officerName);
    if (!key) continue;

    let acc = map.get(key);
    if (!acc) {
      const displayName = (loan.officerName || '').trim() || (loan.officerCode || '').trim();
      acc = {
        officerCode: key,
        officerName: displayName,
        cifs: new Set<string>(),
        ldsCount: 0,
        totalBalance: 0,
        badDebtBalance: 0,
        group2Balance: 0,
        overdueLdss: 0,
      };
      map.set(key, acc);
    }

    const cifKey = (loan.cif || loan.customerName || '').trim();
    if (cifKey) acc.cifs.add(cifKey);
    acc.ldsCount += 1;
    const bal = loan.balance || 0;
    acc.totalBalance += bal;
    if (loan.debtGroup === 2) acc.group2Balance += bal;
    if (loan.isBadDebt) acc.badDebtBalance += bal;

    const ao = loan.nextPrincipalDate;
    const ap = loan.nextInterestDate;
    if (ao || ap) {
      const earliest = ao && ap ? (ao < ap ? ao : ap) : ao || ap;
      if (earliest && earliest < todayISO) {
        acc.overdueLdss += 1;
      }
    }
  }

  return Array.from(map.values())
    .map((acc) => ({
      officerCode: acc.officerCode,
      officerName: acc.officerName,
      customerCount: acc.cifs.size,
      ldsCount: acc.ldsCount,
      totalBalance: acc.totalBalance,
      badDebtBalance: acc.badDebtBalance,
      badDebtRatio: acc.totalBalance > 0 ? (acc.badDebtBalance / acc.totalBalance) * 100 : 0,
      group2Balance: acc.group2Balance,
      overdueLdss: acc.overdueLdss,
    }))
    .sort((a, b) => {
      if (b.totalBalance !== a.totalBalance) return b.totalBalance - a.totalBalance;
      return compareViName(a.officerName, b.officerName);
    });
}

/**
 * Phân giải Giá trị tài sản, Phạm vi BĐ và Chủ TS cho một khách hàng vay cụ thể.
 * Khi 1 clno dùng chung cho nhiều HĐTC/khách hàng, ưu tiên cộng dồn các dòng `pledgeDetails`
 * khớp CIF có số tiền > 0; nếu dòng phụ để trống P/AJ thì fallback về giá trị chung của clno.
 */
export function resolveCollateralForCustomer(
  col: CollateralRecord,
  cif: string
): { displayValue: number; guaranteeScope?: number; ownerName: string } {
  const target = (cif || '').trim();
  const details = col.pledgeDetails || [];

  let pledgeAmount: number | undefined;
  let guaranteeScope: number | undefined;

  if (target && details.length > 0) {
    const matched = details.filter(
      (d) =>
        (d.borrowerCif || '').trim() === target ||
        (d.loanBorrowerCif || '').trim() === target
    );
    const withMoney = matched.filter(
      (d) => (d.pledgeAmount ?? 0) > 0 || (d.guaranteeScope ?? 0) > 0
    );
    if (withMoney.length > 0) {
      const sumPlg = withMoney.reduce((s, d) => s + (d.pledgeAmount || 0), 0);
      const sumScope = withMoney.reduce((s, d) => s + (d.guaranteeScope || 0), 0);
      pledgeAmount = sumPlg > 0 ? sumPlg : undefined;
      guaranteeScope = sumScope > 0 ? sumScope : undefined;
    }
  }

  if (pledgeAmount === undefined && (col.pledgeAmount ?? 0) > 0) {
    pledgeAmount = col.pledgeAmount;
  }
  if (guaranteeScope === undefined && (col.guaranteeScope ?? 0) > 0) {
    guaranteeScope = col.guaranteeScope;
  }

  return {
    displayValue: pledgeAmount ?? (col.appraisedValue || 0),
    guaranteeScope,
    ownerName: (col.ownerName || col.borrowerName || '').trim(),
  };
}

/**
 * Lấy danh sách TSBĐ gắn với một khách hàng vay (CIF):
 * Khớp theo `borrowerCif` và `extraBorrowerCifs`; chỉ fallback sang `ownerCif` khi `borrowerCif` rỗng.
 */
export function getCustomerCollaterals(
  collaterals: CollateralRecord[],
  cif: string
): CollateralRecord[] {
  const target = (cif || '').trim();
  if (!target || collaterals.length === 0) return [];
  return collaterals
    .filter((col) => {
      const borrower = (col.borrowerCif || '').trim();
      const owner = (col.ownerCif || '').trim();
      if (borrower === target) return true;
      if ((col.extraBorrowerCifs || []).some((x) => (x || '').trim() === target)) return true;
      if (!borrower && owner === target) return true;
      return false;
    })
    .slice()
    .sort((a, b) => {
      const valDiff =
        resolveCollateralForCustomer(b, target).displayValue -
        resolveCollateralForCustomer(a, target).displayValue;
      if (valDiff !== 0) return valDiff;
      return a.clno.localeCompare(b.clno);
    });
}

/**
 * Định dạng diện tích TSBĐ kèm đơn vị "m2" (tương thích Safari iOS 15.4.1).
 */
export function formatCollateralAreaM2(area?: number): string {
  if (area === undefined || !Number.isFinite(area) || area <= 0) return '';
  if (Math.abs(area - Math.round(area)) < 1e-6) {
    return `${formatThousandsDot(Math.round(area))} m2`;
  }
  const fixed = area.toFixed(2).replace(/\.?0+$/, '');
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = formatThousandsDot(Number(intPart));
  return decPart ? `${formattedInt},${decPart} m2` : `${formattedInt} m2`;
}
