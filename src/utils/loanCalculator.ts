import type {
  DocumentGroup,
  FinancialPlanInput,
  FinancialPlanResult,
  ForwardCalcResult,
  ReverseCalcResult,
  ScheduleRow,
} from '../types/planner';
import { formatVND } from './vn';

export function roundDown10k(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.floor(val / 10_000) * 10_000;
}

export function roundUp10k(val: number): number {
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.ceil(val / 10_000) * 10_000;
}

function calcPmt(principal: number, monthlyRate: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (monthlyRate <= 0) return principal / months;
  const pow = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * pow) / (pow - 1);
}

function computeForward(input: FinancialPlanInput): ForwardCalcResult {
  const loan = Math.max(0, input.loanAmount || 0);
  const term = Math.max(1, Math.round(input.termMonths || 1));
  const promoMonths = Math.max(0, Math.min(term, Math.round(input.promoMonths || 0)));
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;

  if (input.repaymentMethod === 'INTEREST_ONLY') {
    const intPromo = roundUp10k(loan * rPromo);
    const intAfter = roundUp10k(loan * rReg);
    return {
      monthlyPrincipalPromo: 0,
      lastMonthPrincipal: loan,
      monthlyInterestPromo: intPromo,
      totalPaymentPromo: intPromo,
      remainingAfterPromo: loan,
      monthlyPrincipalAfter: 0,
      monthlyInterestAfter: intAfter,
      totalPaymentAfter: intAfter,
    };
  }

  if (input.repaymentMethod === 'ANNUITY') {
    const pmtPromo = Math.round(calcPmt(loan, rPromo, term));
    const intPromo = roundUp10k(loan * rPromo);
    const prinPromo = Math.max(0, pmtPromo - intPromo);

    let bal = loan;
    for (let m = 1; m <= promoMonths; m++) {
      const i = bal * rPromo;
      const p = Math.min(bal, Math.max(0, pmtPromo - i));
      bal = Math.max(0, bal - p);
    }
    const remainingMonths = Math.max(1, term - promoMonths);
    const pmtAfter = Math.round(calcPmt(bal, rReg, remainingMonths));
    const intAfter = roundUp10k(bal * rReg);
    const prinAfter = Math.max(0, pmtAfter - intAfter);

    return {
      monthlyPrincipalPromo: prinPromo,
      lastMonthPrincipal: prinAfter,
      monthlyInterestPromo: intPromo,
      totalPaymentPromo: pmtPromo,
      remainingAfterPromo: Math.round(bal),
      monthlyPrincipalAfter: prinAfter,
      monthlyInterestAfter: intAfter,
      totalPaymentAfter: pmtAfter,
    };
  }

  // Mặc định: REDUCING_AGRI (khớp 100% file Ke_hoach_tai_chinh - Quế.xlsx)
  const monthlyPrincipalPromo = roundDown10k(loan / term);
  const lastMonthPrincipal = Math.max(0, loan - monthlyPrincipalPromo * (term - 1));
  const monthlyInterestPromo = roundUp10k(loan * rPromo);
  const totalPaymentPromo = monthlyPrincipalPromo + monthlyInterestPromo;
  const remainingAfterPromo = Math.max(0, loan - monthlyPrincipalPromo * promoMonths);
  const monthlyPrincipalAfter = monthlyPrincipalPromo;
  const monthlyInterestAfter = roundUp10k(remainingAfterPromo * rReg);
  const totalPaymentAfter = monthlyPrincipalAfter + monthlyInterestAfter;

  return {
    monthlyPrincipalPromo,
    lastMonthPrincipal,
    monthlyInterestPromo,
    totalPaymentPromo,
    remainingAfterPromo,
    monthlyPrincipalAfter,
    monthlyInterestAfter,
    totalPaymentAfter,
  };
}

function computeReverse(input: FinancialPlanInput): ReverseCalcResult {
  const loan = Math.max(0, input.loanAmount || 0);
  const term = Math.max(1, Math.round(input.termMonths || 1));
  const promoMonths = Math.max(0, Math.round(input.promoMonths || 0));
  const target = Math.max(0, input.targetMonthlyPayment || 0);
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;

  const monthlyInterestPromo = roundUp10k(loan * rPromo);
  const rawPrincipal = roundDown10k(target - monthlyInterestPromo);

  if (loan === 0 || target <= monthlyInterestPromo || rawPrincipal <= 0) {
    const shortfall = Math.max(0, monthlyInterestPromo - target);
    // Tính gợi ý số tiền vay tối đa theo kỳ hạn hiện tại với mức trả target
    const denom = 1 / term + rPromo;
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
  const promoApplied = Math.min(promoMonths, estimatedMonths);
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
  const tsbd: string[] = [
    'Giấy CN QSD đất / Tài sản bảo đảm (Sổ đỏ)',
    'Giấy tờ pháp lý chủ sở hữu tài sản (CCCD/VNeID, Đăng ký kết hôn / Xác nhận độc thân)',
    'Giấy tờ pháp lý bên vay & người đồng trả nợ',
  ];

  const purposeDocsMap: Record<FinancialPlanInput['purpose'], string[]> = {
    MUA_BDS: [
      'Hợp đồng đặt cọc / Hợp đồng mua bán công chứng',
      'Hóa đơn, chứng từ chuyển tiền thanh toán vốn tự có',
    ],
    XAY_SUA_NHA: [
      'Giấy phép xây dựng (nếu thuộc diện phải xin phép) / Dự toán chi phí',
      'Hợp đồng thi công, biên nhận đặt cọc, biên bản nghiệm thu, hóa đơn VLXD',
    ],
    SXKD: [
      'Giấy chứng nhận ĐKKD / Hộ kinh doanh',
      'Phương án sản xuất kinh doanh, hợp đồng đầu vào/đầu ra, hóa đơn chứng từ',
    ],
    TIEU_DUNG_OTO: [
      'Hợp đồng mua bán / Báo giá / Hóa đơn mua sắm tài sản hoặc xe ô tô',
      'Chứng từ thanh toán phần vốn đối ứng',
    ],
  };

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
    { title: '2. Hồ sơ sử dụng vốn', items: purposeDocsMap[input.purpose] },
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
  const equityWarning = totalCapital > 0 && equityRatio < 0.25;
  const ltvRatio = collateral > 0 ? loan / collateral : null;

  const forward = computeForward(input);
  const reverse = computeReverse(input);

  let totalIncome = 0;
  for (const src of input.incomeSources) {
    totalIncome += Math.max(0, src.monthlyAmount || 0);
  }
  const existingDebt = Math.max(0, input.existingDebtPayment || 0);
  const netIncomeAfterExistingDebt = totalIncome - existingDebt;

  const coverageRatioPromo =
    forward.totalPaymentPromo > 0 ? totalIncome / forward.totalPaymentPromo : 0;
  const dtiPromo =
    totalIncome > 0 ? ((existingDebt + forward.totalPaymentPromo) / totalIncome) * 100 : 0;
  const dtiAfter =
    totalIncome > 0 ? ((existingDebt + forward.totalPaymentAfter) / totalIncome) * 100 : 0;

  const remainingLivingPromo = netIncomeAfterExistingDebt - forward.totalPaymentPromo;
  const remainingLivingAfter = netIncomeAfterExistingDebt - forward.totalPaymentAfter;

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
  };
}

export function buildRepaymentSchedule(input: FinancialPlanInput): ScheduleRow[] {
  const loan = Math.max(0, input.loanAmount || 0);
  const term = Math.max(1, Math.round(input.termMonths || 1));
  const promoMonths = Math.max(0, Math.min(term, Math.round(input.promoMonths || 0)));
  const rPromo = Math.max(0, input.promoRate || 0) / 100 / 12;
  const rReg = Math.max(0, input.regularRate || 0) / 100 / 12;

  const rows: ScheduleRow[] = [];
  let bal = loan;

  if (input.repaymentMethod === 'INTEREST_ONLY') {
    for (let m = 1; m <= term; m++) {
      const isPromo = m <= promoMonths;
      const interest = roundUp10k(bal * (isPromo ? rPromo : rReg));
      const principal = m === term ? bal : 0;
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

  if (input.repaymentMethod === 'ANNUITY') {
    const pmtPromo = Math.round(calcPmt(loan, rPromo, term));
    let pmtAfter = pmtPromo;
    for (let m = 1; m <= term; m++) {
      const isPromo = m <= promoMonths;
      if (m === promoMonths + 1) {
        pmtAfter = Math.round(calcPmt(bal, rReg, Math.max(1, term - promoMonths)));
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

  const fixedPrin = roundDown10k(loan / term);
  for (let m = 1; m <= term; m++) {
    const isPromo = m <= promoMonths;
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

export function buildPlannerZaloText(
  input: FinancialPlanInput,
  result: FinancialPlanResult
): string {
  const nameLine = input.customerName ? `Anh/Chị ${input.customerName}` : 'Anh/Chị';
  const lines = [
    `Em chào ${nameLine}, em gửi mình dự kiến phương án vay vốn tại Agribank để mình tham khảo nhé:`,
    `- Tổng nhu cầu vốn: ${formatVND(input.totalCapitalNeed)}`,
    `- Số tiền dự kiến vay: ${formatVND(input.loanAmount)} (${(result.loanRatio * 100).toFixed(0)}%)`,
    `- Vốn đối ứng: ${formatVND(result.equityAmount)} (${(result.equityRatio * 100).toFixed(0)}%)`,
    `- Thời gian vay: ${input.termMonths} tháng (${(input.termMonths / 12).toFixed(1)} năm)`,
    `- Lãi suất ưu đãi: ${input.promoRate}%/năm trong ${input.promoMonths} tháng đầu`,
    `  + Gốc trả hàng tháng: ${formatVND(result.forward.monthlyPrincipalPromo)}`,
    `  + Lãi tháng đầu (ƯĐ): ${formatVND(result.forward.monthlyInterestPromo)}`,
    `  + Tổng gốc + lãi tháng đầu: ${formatVND(result.forward.totalPaymentPromo)}`,
    `- Sau ưu đãi (dự kiến ${input.regularRate}%/năm):`,
    `  + Tổng gốc + lãi tháng đầu sau ƯĐ: ${formatVND(result.forward.totalPaymentAfter)}`,
    '',
    'HỒ SƠ DỰ KIẾN CẦN CHUẨN BỊ:',
    ...result.documents.map((g) => `${g.title}:\n${g.items.map((x) => `  • ${x}`).join('\n')}`),
  ];
  return lines.join('\n');
}
