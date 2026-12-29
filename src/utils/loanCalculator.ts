import type {
  ContractClausesSummary,
  DocumentGroup,
  FinancialPlanInput,
  FinancialPlanResult,
  ForwardCalcResult,
  RepaymentFrequency,
  ReverseCalcResult,
  ScheduleRow,
} from '../types/planner';
import { formatRateVi, formatVND } from './vn';
import {
  getPurposeLabel,
  isOverdraftPurpose,
  isShortTermLocked,
  normalizeLoanPurpose,
  PURPOSE_CONFIG,
} from './loanPurpose';

export function roundDown10k(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.floor(val / 10_000) * 10_000;
}

export function roundUp10k(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  // Tránh sai số dấu phẩy động (vd 1_200_000.0000000002 bị làm tròn lên 1_210_000)
  return Math.ceil((val - 1e-6) / 10_000) * 10_000;
}

function calcPmt(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) return principal / months;
  const pow = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * pow) / (pow - 1);
}

interface ResolvedRepaymentConfig {
  term: number;
  effectivePromoMonths: number;
  hasAfterPromo: boolean;
  isOverdraft: boolean;
  principalFrequency: RepaymentFrequency;
  interestFrequency: RepaymentFrequency;
  graceMonths: number;
  customPeriodicPrincipal: number;
  overduePrincipalMultiplier: number;
  lateInterestRate: number;
}

export function resolveRepaymentConfig(input: FinancialPlanInput): ResolvedRepaymentConfig {
  const locked = isShortTermLocked(input.purpose);
  const term = Math.min(locked ? 12 : Infinity, Math.max(1, Math.round(input.termMonths || 1)));
  const rawPromo = input.hasPromo === false ? 0 : Math.max(0, Math.round(input.promoMonths || 0));
  const effectivePromoMonths = Math.min(term, rawPromo);
  const hasAfterPromo = effectivePromoMonths > 0 && effectivePromoMonths < term;
  const isOverdraft = isOverdraftPurpose(input.purpose);

  let principalFrequency: RepaymentFrequency;
  let interestFrequency: RepaymentFrequency;

  if (isOverdraft || locked) {
    principalFrequency = 0;
    interestFrequency = 1;
  } else if (input.repaymentMethod === 'ANNUITY') {
    principalFrequency = 1;
    interestFrequency = 1;
  } else if (input.repaymentMethod === 'INTEREST_ONLY') {
    principalFrequency = input.principalFrequency ?? 0;
    interestFrequency = input.interestFrequency ?? 1;
  } else {
    principalFrequency = input.principalFrequency ?? 1;
    interestFrequency = input.interestFrequency ?? 1;
  }

  const graceMonths =
    principalFrequency === 0 || input.repaymentMethod === 'ANNUITY'
      ? 0
      : Math.max(0, Math.min(term - 1, Math.round(input.graceMonths || 0)));

  const customPeriodicPrincipal =
    input.repaymentMethod === 'REDUCING_AGRI' && principalFrequency > 0
      ? Math.max(0, Math.round(input.customPeriodicPrincipal || 0))
      : 0;

  const overduePrincipalMultiplier = isOverdraft
    ? 150
    : input.overduePrincipalMultiplier !== undefined &&
        Number.isFinite(input.overduePrincipalMultiplier) &&
        input.overduePrincipalMultiplier >= 0
      ? input.overduePrincipalMultiplier
      : 120;

  const lateInterestRate =
    input.lateInterestRate !== undefined &&
    Number.isFinite(input.lateInterestRate) &&
    input.lateInterestRate >= 0
      ? input.lateInterestRate
      : 5;

  return {
    term,
    effectivePromoMonths,
    hasAfterPromo,
    isOverdraft,
    principalFrequency,
    interestFrequency,
    graceMonths,
    customPeriodicPrincipal,
    overduePrincipalMultiplier,
    lateInterestRate,
  };
}

function freqInterestLabel(freq: RepaymentFrequency): string {
  if (freq === 1) return 'lãi hàng tháng';
  if (freq === 3) return 'lãi theo Quý (3T)';
  if (freq === 6) return 'lãi 6 tháng/lần';
  return 'lãi cuối kỳ';
}

export function describeRepaymentSchedule(
  input: FinancialPlanInput,
  cfg: ResolvedRepaymentConfig
): string {
  if (cfg.isOverdraft) {
    return 'Thấu chi hạn mức — Lãi hàng tháng (tối đa 100% HM), gốc cuối kỳ';
  }
  if (input.repaymentMethod === 'ANNUITY') {
    return 'Trả góp đều hàng tháng (Niên kim)';
  }
  if (cfg.principalFrequency === 0) {
    if (cfg.interestFrequency === 1) return 'Lãi hàng tháng, gốc cuối kỳ';
    if (cfg.interestFrequency === 3) return 'Lãi theo Quý (3T), gốc cuối kỳ';
    if (cfg.interestFrequency === 6) return 'Lãi 6 tháng/lần, gốc cuối kỳ';
    return 'Gốc & lãi trả một lần cuối kỳ';
  }

  let base =
    cfg.principalFrequency === 1
      ? `Gốc chia đều hàng tháng, ${freqInterestLabel(cfg.interestFrequency)}`
      : cfg.principalFrequency === 3
        ? `Gốc trả 3 tháng/lần (Quý), ${freqInterestLabel(cfg.interestFrequency)}`
        : `Gốc trả 6 tháng/lần, ${freqInterestLabel(cfg.interestFrequency)}`;

  if (cfg.graceMonths > 0) {
    base += `, ân hạn gốc ${cfg.graceMonths}T`;
  }
  if (cfg.customPeriodicPrincipal > 0) {
    base += `, gốc định kỳ ${formatVND(cfg.customPeriodicPrincipal)} + phần còn lại cuối kỳ`;
  }
  return base;
}

function getPrincipalScheduleParams(
  loan: number,
  cfg: ResolvedRepaymentConfig
): { principalMonths: number[]; periodicPrincipal: number } {
  if (cfg.principalFrequency === 0) {
    return { principalMonths: [cfg.term], periodicPrincipal: 0 };
  }
  const principalMonths: number[] = [];
  for (let m = cfg.graceMonths + 1; m <= cfg.term; m++) {
    if ((m - cfg.graceMonths) % cfg.principalFrequency === 0 || m === cfg.term) {
      principalMonths.push(m);
    }
  }
  if (principalMonths.length === 0) {
    principalMonths.push(cfg.term);
  }
  const standard = roundDown10k(loan / principalMonths.length);
  const periodicPrincipal =
    cfg.customPeriodicPrincipal > 0 && cfg.customPeriodicPrincipal < standard
      ? roundDown10k(cfg.customPeriodicPrincipal)
      : standard;

  return { principalMonths, periodicPrincipal };
}

export function buildRepaymentSchedule(input: FinancialPlanInput): ScheduleRow[] {
  const loan = Math.max(0, input.loanAmount || 0);
  const cfg = resolveRepaymentConfig(input);
  const { term, effectivePromoMonths, principalFrequency, interestFrequency, graceMonths } = cfg;
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;

  const rows: ScheduleRow[] = [];
  let bal = loan;

  if (input.repaymentMethod === 'ANNUITY' && !cfg.isOverdraft) {
    const pmtPromo =
      effectivePromoMonths > 0 ? Math.round(calcPmt(loan, rPromo, term)) : Math.round(calcPmt(loan, rReg, term));
    let pmtAfter = pmtPromo;
    for (let m = 1; m <= term; m++) {
      const isPromo = effectivePromoMonths > 0 && m <= effectivePromoMonths;
      if (effectivePromoMonths > 0 && m === effectivePromoMonths + 1) {
        pmtAfter = Math.round(calcPmt(bal, rReg, Math.max(1, term - effectivePromoMonths)));
      }
      const rate = isPromo ? rPromo : rReg;
      const interest = roundUp10k(bal * rate);
      const targetPmt = isPromo ? pmtPromo : pmtAfter;
      const principal = m === term ? bal : Math.min(bal, Math.max(0, targetPmt - interest));
      const closing = Math.max(0, bal - principal);
      rows.push({
        month: m,
        openingBalance: bal,
        principal,
        interest,
        totalPayment: principal + interest,
        closingBalance: closing,
        isPromo,
      });
      bal = closing;
    }
    return rows;
  }

  // Trường hợp chuẩn REDUCING_AGRI hàng tháng không ân hạn, không custom (khớp 100% mẫu Quế.xlsx)
  if (
    !cfg.isOverdraft &&
    input.repaymentMethod === 'REDUCING_AGRI' &&
    principalFrequency === 1 &&
    interestFrequency === 1 &&
    graceMonths === 0 &&
    cfg.customPeriodicPrincipal === 0
  ) {
    const fixedPrin = roundDown10k(loan / term);
    for (let m = 1; m <= term; m++) {
      const isPromo = effectivePromoMonths > 0 && m <= effectivePromoMonths;
      const rate = isPromo ? rPromo : rReg;
      const interest = roundUp10k(bal * rate);
      const principal = m === term ? bal : Math.min(bal, fixedPrin);
      const closing = Math.max(0, bal - principal);
      rows.push({
        month: m,
        openingBalance: bal,
        principal,
        interest,
        totalPayment: principal + interest,
        closingBalance: closing,
        isPromo,
      });
      bal = closing;
    }
    return rows;
  }

  // Trường hợp tổng quát: trả cuối kỳ / thấu chi / theo Quý / 6T / ân hạn gốc / gốc cố định + dồn cuối kỳ
  const { periodicPrincipal } = getPrincipalScheduleParams(loan, cfg);
  let accruedInterest = 0;

  for (let m = 1; m <= term; m++) {
    const isPromo = effectivePromoMonths > 0 && m <= effectivePromoMonths;
    const rate = isPromo ? rPromo : rReg;
    accruedInterest += bal * rate;

    const isInterestDue =
      interestFrequency === 0 ? m === term : m % interestFrequency === 0 || m === term;
    const interest = isInterestDue ? roundUp10k(accruedInterest) : 0;
    if (isInterestDue) {
      accruedInterest = 0;
    }

    let principal = 0;
    if (m === term) {
      principal = bal;
    } else if (
      principalFrequency > 0 &&
      m > graceMonths &&
      (m - graceMonths) % principalFrequency === 0
    ) {
      principal = Math.min(bal, periodicPrincipal);
    }

    const closing = Math.max(0, bal - principal);
    rows.push({
      month: m,
      openingBalance: bal,
      principal,
      interest,
      totalPayment: principal + interest,
      closingBalance: closing,
      isPromo,
    });
    bal = closing;
  }

  return rows;
}

function computeForward(input: FinancialPlanInput): ForwardCalcResult {
  const loan = Math.max(0, input.loanAmount || 0);
  const cfg = resolveRepaymentConfig(input);
  const {
    term,
    effectivePromoMonths,
    hasAfterPromo,
    isOverdraft,
    principalFrequency,
    interestFrequency,
    graceMonths,
  } = cfg;
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;
  const rFirst = effectivePromoMonths > 0 ? rPromo : rReg;
  const scheduleSummaryLabel = describeRepaymentSchedule(input, cfg);

  // Giữ nguyên công thức chính xác từng đồng cho trường hợp chuẩn REDUCING_AGRI hàng tháng (mẫu Quế.xlsx)
  if (
    !isOverdraft &&
    input.repaymentMethod === 'REDUCING_AGRI' &&
    principalFrequency === 1 &&
    interestFrequency === 1 &&
    graceMonths === 0 &&
    cfg.customPeriodicPrincipal === 0
  ) {
    const monthlyPrincipalPromo = roundDown10k(loan / term);
    const lastMonthPrincipal = Math.max(0, loan - monthlyPrincipalPromo * (term - 1));
    const monthlyInterestPromo = roundUp10k(loan * rFirst);
    const totalPaymentPromo = monthlyPrincipalPromo + monthlyInterestPromo;
    const remainingAfterPromo = hasAfterPromo
      ? Math.max(0, loan - monthlyPrincipalPromo * effectivePromoMonths)
      : effectivePromoMonths === 0
        ? loan
        : 0;
    const monthlyPrincipalAfter = monthlyPrincipalPromo;
    const monthlyInterestAfter = hasAfterPromo
      ? roundUp10k(remainingAfterPromo * rReg)
      : monthlyInterestPromo;
    const totalPaymentAfter = hasAfterPromo
      ? monthlyPrincipalAfter + monthlyInterestAfter
      : totalPaymentPromo;
    const hasBalloonPrincipal =
      loan > 0 && monthlyPrincipalPromo > 0 && lastMonthPrincipal > monthlyPrincipalPromo * 1.25;

    return {
      monthlyPrincipalPromo,
      lastMonthPrincipal,
      monthlyInterestPromo,
      totalPaymentPromo,
      remainingAfterPromo,
      monthlyPrincipalAfter,
      monthlyInterestAfter,
      totalPaymentAfter,
      effectivePromoMonths,
      hasAfterPromo,
      principalFrequency,
      interestFrequency,
      graceMonths,
      periodicPrincipalPromo: monthlyPrincipalPromo,
      periodicPrincipalAfter: monthlyPrincipalAfter,
      averageMonthlyPaymentPromo: totalPaymentPromo,
      averageMonthlyPaymentAfter: totalPaymentAfter,
      balloonPrincipal: lastMonthPrincipal,
      hasBalloonPrincipal,
      scheduleSummaryLabel,
    };
  }

  if (input.repaymentMethod === 'ANNUITY' && !isOverdraft) {
    const pmtPromo = Math.round(calcPmt(loan, rFirst, term));
    const intPromo = roundUp10k(loan * rFirst);
    const prinPromo = Math.max(0, pmtPromo - intPromo);

    let bal = loan;
    for (let m = 1; m <= effectivePromoMonths; m++) {
      const i = bal * rPromo;
      const p = Math.min(bal, Math.max(0, pmtPromo - i));
      bal = Math.max(0, bal - p);
    }
    const remainingAfterPromo = hasAfterPromo ? Math.round(bal) : effectivePromoMonths === 0 ? loan : 0;
    const remainingMonths = Math.max(1, term - effectivePromoMonths);
    const pmtAfter = hasAfterPromo ? Math.round(calcPmt(bal, rReg, remainingMonths)) : pmtPromo;
    const intAfter = hasAfterPromo ? roundUp10k(bal * rReg) : intPromo;
    const prinAfter = hasAfterPromo ? Math.max(0, pmtAfter - intAfter) : prinPromo;

    return {
      monthlyPrincipalPromo: prinPromo,
      lastMonthPrincipal: prinAfter,
      monthlyInterestPromo: intPromo,
      totalPaymentPromo: pmtPromo,
      remainingAfterPromo,
      monthlyPrincipalAfter: prinAfter,
      monthlyInterestAfter: intAfter,
      totalPaymentAfter: pmtAfter,
      effectivePromoMonths,
      hasAfterPromo,
      principalFrequency: 1,
      interestFrequency: 1,
      graceMonths: 0,
      periodicPrincipalPromo: prinPromo,
      periodicPrincipalAfter: prinAfter,
      averageMonthlyPaymentPromo: pmtPromo,
      averageMonthlyPaymentAfter: pmtAfter,
      balloonPrincipal: prinAfter,
      hasBalloonPrincipal: false,
      scheduleSummaryLabel,
    };
  }

  // Trường hợp tổng quát: trả cuối kỳ / thấu chi / Quý / 6T / ân hạn gốc / gốc cố định
  const schedule = buildRepaymentSchedule(input);
  const { periodicPrincipal } = getPrincipalScheduleParams(loan, cfg);
  const lastMonthPrincipal = schedule[schedule.length - 1]?.principal ?? loan;

  const monthlyInterestPromo = roundUp10k(loan * rFirst);
  const monthlyPrincipalPromo =
    principalFrequency === 0
      ? 0
      : graceMonths > 0
        ? 0
        : principalFrequency === 1
          ? periodicPrincipal
          : roundDown10k(periodicPrincipal / principalFrequency);

  const periodicPaymentPromo =
    (principalFrequency > 0 && graceMonths === 0 ? periodicPrincipal : 0) +
    roundUp10k(loan * rFirst * (interestFrequency === 0 ? term : interestFrequency));

  const averageMonthlyPaymentPromo =
    principalFrequency === 0
      ? monthlyInterestPromo
      : (graceMonths === 0 || effectivePromoMonths > graceMonths
          ? roundUp10k(periodicPrincipal / principalFrequency)
          : 0) + monthlyInterestPromo;

  const totalPaymentPromo =
    principalFrequency === 1 && interestFrequency === 1
      ? monthlyPrincipalPromo + monthlyInterestPromo
      : periodicPaymentPromo;

  const remainingAfterPromo = hasAfterPromo
    ? schedule[effectivePromoMonths - 1]?.closingBalance ?? loan
    : effectivePromoMonths === 0
      ? loan
      : 0;

  const monthlyInterestAfter = hasAfterPromo
    ? roundUp10k(remainingAfterPromo * rReg)
    : monthlyInterestPromo;

  const monthlyPrincipalAfter =
    principalFrequency === 0
      ? 0
      : principalFrequency === 1
        ? periodicPrincipal
        : roundDown10k(periodicPrincipal / principalFrequency);

  const averageMonthlyPaymentAfter = hasAfterPromo
    ? (principalFrequency > 0 ? roundUp10k(periodicPrincipal / principalFrequency) : 0) +
      monthlyInterestAfter
    : averageMonthlyPaymentPromo;

  const totalPaymentAfter = hasAfterPromo
    ? (principalFrequency === 1 && interestFrequency === 1
        ? monthlyPrincipalAfter + monthlyInterestAfter
        : (principalFrequency > 0 ? periodicPrincipal : 0) +
          roundUp10k(remainingAfterPromo * rReg * (interestFrequency === 0 ? term - effectivePromoMonths : interestFrequency)))
    : totalPaymentPromo;

  const hasBalloonPrincipal =
    loan > 0 &&
    (principalFrequency === 0 ||
      (periodicPrincipal > 0 && lastMonthPrincipal > periodicPrincipal * 1.25));

  return {
    monthlyPrincipalPromo,
    lastMonthPrincipal,
    monthlyInterestPromo,
    totalPaymentPromo,
    remainingAfterPromo,
    monthlyPrincipalAfter,
    monthlyInterestAfter,
    totalPaymentAfter,
    effectivePromoMonths,
    hasAfterPromo,
    principalFrequency,
    interestFrequency,
    graceMonths,
    periodicPrincipalPromo: principalFrequency > 0 ? periodicPrincipal : 0,
    periodicPrincipalAfter: principalFrequency > 0 ? periodicPrincipal : 0,
    averageMonthlyPaymentPromo,
    averageMonthlyPaymentAfter,
    balloonPrincipal: lastMonthPrincipal,
    hasBalloonPrincipal,
    scheduleSummaryLabel,
  };
}

function buildContractClauses(
  input: FinancialPlanInput,
  forward: ForwardCalcResult,
  cfg: ResolvedRepaymentConfig
): ContractClausesSummary {
  const loan = Math.max(0, input.loanAmount || 0);
  const regularRate = Math.max(0, input.regularRate || 0);
  const overdueBaseRate =
    cfg.isOverdraft && cfg.effectivePromoMonths > 0
      ? Math.max(0, input.promoRate || regularRate)
      : regularRate;
  const overduePrincipalRate = Number(
    ((overdueBaseRate * cfg.overduePrincipalMultiplier) / 100).toFixed(2)
  );
  const overdueBase = forward.hasBalloonPrincipal ? forward.balloonPrincipal : loan;
  const estimatedMonthlyOverdueInterest = roundUp10k(
    overdueBase * (overduePrincipalRate / 100 / 12)
  );

  const mustStateInContract: string[] = [];
  if (!forward.hasAfterPromo && cfg.effectivePromoMonths > 0) {
    mustStateInContract.push(
      `Gói ưu đãi toàn kỳ (${cfg.effectivePromoMonths}/${cfg.term} tháng) ở mức ${formatRateVi(input.promoRate)} %/năm; cần ghi rõ trong HĐTD: hết thời hạn vay nếu phát sinh quá hạn sẽ chuyển sang LS cho vay thông thường (${formatRateVi(regularRate)} %/năm) và áp dụng lãi quá hạn.`
    );
  } else if (forward.hasAfterPromo) {
    mustStateInContract.push(
      `Hết thời gian ưu đãi (${cfg.effectivePromoMonths}T đầu), điều chỉnh sang LS cho vay thông thường dự kiến ${formatRateVi(regularRate)} %/năm theo thông báo của Agribank từng thời kỳ.`
    );
  } else {
    mustStateInContract.push(
      `Áp dụng LS cho vay thông thường ${formatRateVi(regularRate)} %/năm (điều chỉnh định kỳ theo quy định Agribank).`
    );
  }

  mustStateInContract.push(
    cfg.isOverdraft
      ? `Lãi suất quá hạn thấu chi = ${cfg.overduePrincipalMultiplier}% lãi suất thấu chi trong hạn (${formatRateVi(overdueBaseRate)} %/năm) = ${overduePrincipalRate}%/năm (ước tính ${formatVND(estimatedMonthlyOverdueInterest)}/tháng nếu quá hạn số gốc ${formatVND(overdueBase)}).`
      : `Lãi suất nợ gốc quá hạn = ${cfg.overduePrincipalMultiplier}% LS cho vay thông thường = ${overduePrincipalRate}%/năm (ước tính ${formatVND(estimatedMonthlyOverdueInterest)}/tháng nếu quá hạn số gốc ${formatVND(overdueBase)}).`
  );

  mustStateInContract.push(
    `Lãi suất chậm trả lãi = ${cfg.lateInterestRate}%/năm tính trên số dư lãi chậm trả tương ứng thời gian chậm trả.`
  );

  if (cfg.isOverdraft) {
    mustStateInContract.push(
      `Thấu chi hạn mức: Lãi thu hàng tháng theo dư nợ thực tế từng ngày; lãi suất quá hạn = ${cfg.overduePrincipalMultiplier}% lãi suất thấu chi trong hạn.`
    );
  }

  return {
    regularRate,
    overduePrincipalMultiplier: cfg.overduePrincipalMultiplier,
    overduePrincipalRate,
    lateInterestRate: cfg.lateInterestRate,
    estimatedMonthlyOverdueInterest,
    mustStateInContract,
  };
}

function computeReverse(input: FinancialPlanInput): ReverseCalcResult {
  const loan = Math.max(0, input.loanAmount || 0);
  const cfg = resolveRepaymentConfig(input);
  const { term, effectivePromoMonths, principalFrequency } = cfg;
  const target = Math.max(0, input.targetMonthlyPayment || 0);
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;
  const rFirst = effectivePromoMonths > 0 ? rPromo : rReg;

  const monthlyInterestPromo = roundUp10k(loan * rFirst);

  if (principalFrequency === 0) {
    const feasible = loan > 0 && target >= monthlyInterestPromo;
    const shortfall = feasible ? 0 : Math.max(0, monthlyInterestPromo - target);
    const suggestedMaxLoan = rFirst > 0 ? roundDown10k(target / rFirst) : loan;

    return {
      feasible,
      monthlyInterestPromo,
      shortfall,
      suggestedMaxLoan,
      monthlyPrincipal: 0,
      estimatedMonths: feasible ? term : 0,
      estimatedYears: feasible ? Math.ceil((term / 12) * 10) / 10 : 0,
      remainingAfterPromo: loan,
      monthlyInterestAfter: roundUp10k(loan * rReg),
      totalPaymentAfter: roundUp10k(loan * rReg),
    };
  }

  const rawPrincipal = roundDown10k(target - monthlyInterestPromo);

  if (loan === 0 || target <= monthlyInterestPromo || rawPrincipal <= 0) {
    const shortfall = Math.max(0, monthlyInterestPromo - target);
    const denom = 1 / term + rFirst;
    const suggestedMaxLoan = denom > 0 ? roundDown10k(target / denom) : 0;

    return {
      feasible: false,
      monthlyInterestPromo,
      shortfall,
      suggestedMaxLoan,
      monthlyPrincipal: 0,
      estimatedMonths: 0,
      estimatedYears: 0,
      remainingAfterPromo: loan,
      monthlyInterestAfter: roundUp10k(loan * rReg),
      totalPaymentAfter: roundUp10k(loan * rReg),
    };
  }

  const estimatedMonths = Math.ceil(loan / rawPrincipal);
  const estimatedYears = Math.ceil((estimatedMonths / 12) * 10) / 10;
  const promoApplied = Math.min(effectivePromoMonths, estimatedMonths);
  const remainingAfterPromo = Math.max(0, loan - rawPrincipal * promoApplied);
  const monthlyInterestAfter = roundUp10k(remainingAfterPromo * rReg);
  const totalPaymentAfter = rawPrincipal + monthlyInterestAfter;

  return {
    feasible: true,
    monthlyInterestPromo,
    shortfall: 0,
    suggestedMaxLoan: loan,
    monthlyPrincipal: rawPrincipal,
    estimatedMonths,
    estimatedYears,
    remainingAfterPromo,
    monthlyInterestAfter,
    totalPaymentAfter,
  };
}

export function generateDocumentChecklist(input: FinancialPlanInput): DocumentGroup[] {
  const tsbdSecured: string[] = [
    'Giấy CN QSD đất / Tài sản bảo đảm (Sổ đỏ)',
    'Giấy tờ pháp lý chủ sở hữu tài sản (CCCD/VNeID, Đăng ký kết hôn / Xác nhận độc thân)',
    'Giấy tờ pháp lý bên vay & người đồng trả nợ',
  ];
  const tsbd: string[] = PURPOSE_CONFIG[normalizeLoanPurpose(input.purpose, input.termMonths)].unsecured
    ? [
        'Không yêu cầu TSBĐ (cho vay tín chấp) — kiểm tra điều kiện đối tượng theo quy định',
        'Giấy tờ pháp lý bên vay (CCCD/VNeID, đăng ký kết hôn / xác nhận độc thân)',
      ]
    : tsbdSecured;

  const purposeDocs = PURPOSE_CONFIG[normalizeLoanPurpose(input.purpose, input.termMonths)].docs;

  const incomeDocs: string[] = [];
  const seen = new Set<string>();
  for (const src of input.incomeSources) {
    if ((src.monthlyAmount || 0) <= 0) continue;
    const prefix = src.label ? `${src.label}: ` : '';
    const docsList = src.docs.length ? src.docs.join(', ') : 'Chứng từ chứng minh thu nhập';
    const line = `${prefix}${docsList}`;
    if (!seen.has(line)) {
      seen.add(line);
      incomeDocs.push(line);
    }
  }
  if (incomeDocs.length === 0) {
    incomeDocs.push('Hồ sơ chứng minh nguồn thu trả nợ (HĐLĐ, sao kê lương / GPKD, sổ sách...)');
  }

  return [
    { title: '1. Tài sản bảo đảm', items: tsbd },
    { title: '2. Hồ sơ sử dụng vốn', items: purposeDocs },
    { title: '3. Hồ sơ chứng minh thu nhập', items: incomeDocs },
  ];
}

export function calculateFinancialPlan(input: FinancialPlanInput): FinancialPlanResult {
  const totalCapital = Math.max(0, input.totalCapitalNeed || 0);
  const loan = Math.max(0, input.loanAmount || 0);
  const collateral = Math.max(0, input.collateralValue || 0);

  const loanRatio = totalCapital > 0 ? loan / totalCapital : 0;
  const equityAmount = Math.max(0, totalCapital - loan);
  const equityRatio = totalCapital > 0 ? equityAmount / totalCapital : 0;
  const equityWarning =
    !isOverdraftPurpose(input.purpose) && totalCapital > 0 && equityRatio < 0.25;
  const ltvRatio = collateral > 0 ? loan / collateral : null;

  const cfg = resolveRepaymentConfig(input);
  const forward = computeForward(input);
  const reverse = computeReverse(input);
  const contractClauses = buildContractClauses(input, forward, cfg);

  let totalIncome = 0;
  for (const src of input.incomeSources) {
    totalIncome += Math.max(0, src.monthlyAmount || 0);
  }
  const existingDebt = Math.max(0, input.existingDebtPayment || 0);
  const netIncomeAfterExistingDebt = totalIncome - existingDebt;

  const payPromo = forward.averageMonthlyPaymentPromo;
  const payAfter = forward.hasAfterPromo ? forward.averageMonthlyPaymentAfter : payPromo;

  const coverageRatioPromo = payPromo > 0 ? totalIncome / payPromo : 0;
  const dtiPromo = totalIncome > 0 ? ((existingDebt + payPromo) / totalIncome) * 100 : 0;
  const dtiAfter = totalIncome > 0 ? ((existingDebt + payAfter) / totalIncome) * 100 : 0;

  const remainingLivingPromo = netIncomeAfterExistingDebt - payPromo;
  const remainingLivingAfter = netIncomeAfterExistingDebt - payAfter;

  const estimatedSavingsOverTerm =
    Math.max(0, remainingLivingPromo - input.minLivingReserve) * cfg.term;

  const reasons: string[] = [];
  let assessment: 'GOOD' | 'WARNING' | 'RISK' = 'GOOD';

  if (equityWarning) {
    reasons.push(`Vốn đối ứng ${(equityRatio * 100).toFixed(1)}% (< 25% nhu cầu vốn).`);
    assessment = 'WARNING';
  }
  if (ltvRatio !== null && ltvRatio > 0.8) {
    reasons.push(`Tỷ lệ vay/TSBD (LTV) cao: ${(ltvRatio * 100).toFixed(1)}%.`);
    assessment = 'WARNING';
  }
  if (totalIncome <= 0) {
    reasons.push('Chưa nhập nguồn thu nhập hàng tháng.');
    assessment = 'RISK';
  } else {
    if (remainingLivingPromo < 0 || remainingLivingAfter < 0) {
      reasons.push('Thu nhập sau trả nợ không đủ trang trải gốc + lãi dự kiến.');
      assessment = 'RISK';
    } else if (
      remainingLivingPromo < input.minLivingReserve ||
      remainingLivingAfter < input.minLivingReserve
    ) {
      reasons.push(
        `Phần còn lại cho sinh hoạt gia đình thấp hơn ngưỡng ${formatVND(input.minLivingReserve)}.`
      );
      assessment = 'WARNING';
    }
    if (dtiAfter > 75) {
      reasons.push(`Áp lực trả nợ (DTI sau ưu đãi) cao: ${dtiAfter.toFixed(1)}%.`);
      assessment = 'WARNING';
    }
    if (forward.hasBalloonPrincipal && estimatedSavingsOverTerm < forward.balloonPrincipal) {
      reasons.push(
        `Có gốc tất toán cuối kỳ ${formatVND(forward.balloonPrincipal)} (tích lũy ước tính trong kỳ ~ ${formatVND(estimatedSavingsOverTerm)}): cần xác minh rõ nguồn trả gốc cuối kỳ.`
      );
      if (assessment === 'GOOD') assessment = 'WARNING';
    }
  }

  if (reasons.length === 0) {
    reasons.push('Nguồn thu đảm bảo tốt nghĩa vụ trả nợ cả trong và sau thời gian ưu đãi.');
  }

  return {
    loanRatio,
    equityAmount,
    equityRatio,
    equityWarning,
    ltvRatio,
    forward,
    reverse,
    totalIncome,
    netIncomeAfterExistingDebt,
    coverageRatioPromo,
    dtiPromo,
    dtiAfter,
    remainingLivingPromo,
    remainingLivingAfter,
    assessment,
    assessmentReasons: reasons,
    documents: generateDocumentChecklist(input),
    contractClauses,
    estimatedSavingsOverTerm,
  };
}

export function buildPlannerZaloText(
  input: FinancialPlanInput,
  result: FinancialPlanResult,
  options?: { includeContractClause?: boolean }
): string {
  const includeContractClause = options?.includeContractClause ?? true;
  const nameLine = input.customerName ? `Anh/Chị ${input.customerName}` : 'Anh/Chị';
  const f = result.forward;

  const lines: string[] = [
    `Em chào ${nameLine}, em gửi mình dự kiến phương án vay vốn tại Agribank để mình tham khảo nhé:`,
    `- Mục đích sử dụng vốn: ${getPurposeLabel(input.purpose)}`,
    ...(isOverdraftPurpose(input.purpose)
      ? [`- Hạn mức thấu chi đề nghị: ${formatVND(input.loanAmount)}`]
      : [
          `- Tổng nhu cầu vốn: ${formatVND(input.totalCapitalNeed)}`,
          `- Số tiền dự kiến vay: ${formatVND(input.loanAmount)} (${(result.loanRatio * 100).toFixed(0)}%)`,
          `- Vốn đối ứng: ${formatVND(result.equityAmount)} (${(result.equityRatio * 100).toFixed(0)}%)`,
        ]),
    `- Thời gian vay: ${input.termMonths} tháng (${(input.termMonths / 12).toFixed(1)} năm)`,
    `- Hình thức trả nợ: ${f.scheduleSummaryLabel}`,
  ];

  if (isOverdraftPurpose(input.purpose)) {
    lines.push(
      `  (Lưu ý: Lãi thấu chi thực tế tính theo số dư sử dụng từng ngày; bảng dưới tính theo tối đa 100% hạn mức)`
    );
  }

  if (f.effectivePromoMonths > 0) {
    const promoScope = f.hasAfterPromo
      ? `trong ${f.effectivePromoMonths} tháng đầu`
      : `suốt ${input.termMonths} tháng`;
    lines.push(`- Lãi suất ưu đãi: ${formatRateVi(input.promoRate)} %/năm (${promoScope}):`);
  } else {
    lines.push(`- Lãi suất áp dụng: ${formatRateVi(input.regularRate)} %/năm:`);
  }

  if (f.principalFrequency === 0) {
    lines.push(`  + Lãi dự kiến/tháng: ${formatVND(f.monthlyInterestPromo)}`);
    lines.push(`  + Gốc tất toán cuối kỳ (tháng ${input.termMonths}): ${formatVND(f.balloonPrincipal)}`);
  } else if (f.principalFrequency > 1) {
    lines.push(
      `  + Gốc mỗi kỳ (${f.principalFrequency}T/lần): ${formatVND(f.periodicPrincipalPromo)} (~${formatVND(f.monthlyPrincipalPromo)}/tháng)`
    );
    lines.push(`  + Lãi tháng đầu: ${formatVND(f.monthlyInterestPromo)}`);
    lines.push(`  + Quy đổi bình quân/tháng: ${formatVND(f.averageMonthlyPaymentPromo)}`);
  } else {
    lines.push(`  + Gốc trả hàng tháng: ${formatVND(f.monthlyPrincipalPromo)}`);
    lines.push(`  + Lãi tháng đầu: ${formatVND(f.monthlyInterestPromo)}`);
    lines.push(`  + Tổng gốc + lãi tháng đầu: ${formatVND(f.totalPaymentPromo)}`);
  }

  if (f.hasBalloonPrincipal && f.principalFrequency !== 0) {
    lines.push(`  + Gốc tất toán kỳ cuối (tháng ${input.termMonths}): ${formatVND(f.balloonPrincipal)}`);
  }

  if (f.hasAfterPromo) {
    lines.push(`- Sau ưu đãi (dự kiến ${formatRateVi(input.regularRate)} %/năm):`);
    lines.push(`  + Gốc còn lại sau ƯĐ: ${formatVND(f.remainingAfterPromo)}`);
    if (f.principalFrequency === 0) {
      lines.push(`  + Lãi dự kiến/tháng sau ƯĐ: ${formatVND(f.monthlyInterestAfter)}`);
    } else if (f.principalFrequency > 1) {
      lines.push(`  + Quy đổi bình quân/tháng sau ƯĐ: ${formatVND(f.averageMonthlyPaymentAfter)}`);
    } else {
      lines.push(`  + Tổng gốc + lãi tháng đầu sau ƯĐ: ${formatVND(f.totalPaymentAfter)}`);
    }
  }

  if (includeContractClause) {
    const cc = result.contractClauses;
    if (isOverdraftPurpose(input.purpose)) {
      lines.push(
        `- Lưu ý theo HĐ thấu chi: Lãi suất quá hạn = ${cc.overduePrincipalMultiplier}% lãi suất thấu chi trong hạn (${formatRateVi(cc.overduePrincipalRate)} %/năm) và LS chậm trả lãi ${cc.lateInterestRate}%/năm.`
      );
    } else {
      lines.push(
        `- Lưu ý theo HĐTD: Sau thời hạn ưu đãi/khi đến hạn nếu phát sinh quá hạn sẽ áp dụng LS thông thường (${formatRateVi(cc.regularRate)} %/năm), LS nợ gốc quá hạn ${cc.overduePrincipalMultiplier}% (${formatRateVi(cc.overduePrincipalRate)} %/năm) và LS chậm trả lãi ${cc.lateInterestRate}%/năm.`
      );
    }
  }

  lines.push(
    '',
    'HỒ SƠ DỰ KIẾN CẦN CHUẨN BỊ:',
    ...result.documents.map((g) => `${g.title}:\n${g.items.map((x) => `  • ${x}`).join('\n')}`)
  );

  return lines.join('\n');
}
