import { getPurposeLabel } from './loanPurpose';
import type { PortfolioBreakdown, PortfolioKpi, Table1Row, Table2Row } from '../types/loan';
import type { FinancialPlanInput, FinancialPlanResult } from '../types/planner';
import type { PostLoanState } from '../types/postLoan';
import type { DepositRateConfig, FtpConfig, FtpPricingScenario } from '../types/rates';
import type { LoanCase, PromoPackage, QuickNote } from '../types/workflow';
import type { CollateralLtvRule, PolicyRuleItem } from '../types/policy';
import { getBenchmark12MDepositRate } from './ratesEngine';
import { POLICY_CATEGORY_LABELS } from './policyEngine';
import { computeCaseProgress, PROMO_GROUP_LABELS } from './workflowEngine';
import type { Check30Item, PostLoanSummary, RevaluationItem } from './postLoanEngine';
import { formatBillionVN, formatDateVN, formatPercentVN, formatVND } from './vn';

export interface AiContextOptions {
  tabName: string;
  kpi: PortfolioKpi;
  table1Rows: Table1Row[];
  table2Rows: Table2Row[];
  breakdown?: PortfolioBreakdown;
  anonymize: boolean;
  todayISO: string;
}

export function buildAiContextSummary(opts: AiContextOptions): string {
  const { tabName, kpi, table1Rows, table2Rows, breakdown, anonymize, todayISO } = opts;

  const cifAlias = new Map<string, string>();
  let seq = 1;
  const labelFor = (cif: string, name: string, type: 'CA_NHAN' | 'TO_CHUC'): string => {
    if (!anonymize) return `${name} (CIF ${cif})`;
    const key = cif || name;
    let alias = cifAlias.get(key);
    if (!alias) {
      alias = `${type === 'CA_NHAN' ? 'KH Cá nhân' : 'KH Tổ chức'} #${seq++}`;
      cifAlias.set(key, alias);
    }
    return alias;
  };

  const topLds = table1Rows.slice(0, 15).map((r, idx) => {
    const who = labelFor(r.cif, r.customerName, r.customerType);
    const st = r.isOverdue ? 'QUÁ HẠN' : r.isDueToday ? 'HÔM NAY' : 'TRONG THÁNG';
    const note = r.mismatchNote ? ` (${r.mismatchNote})` : '';
    return `${idx + 1}. [${st}] ${formatDateVN(r.earliestDate)} (${r.dueLabel}${note}) | ${who} | Dư nợ: ${formatVND(r.balance)} | ${r.debtGroupLabel}`;
  });

  const topLav = table2Rows.slice(0, 15).map((lav, idx) => {
    const who = labelFor(lav.cif, lav.customerName, lav.customerType);
    const st =
      lav.status === 'OVERDUE'
        ? 'ĐỎ-QUÁ HẠN'
        : lav.status === 'THIS_MONTH'
          ? 'CAM-THÁNG NÀY'
          : 'VÀNG-THÁNG SAU';
    return `${idx + 1}. [${st}] Hết hạn: ${formatDateVN(lav.lavMaturityDate)} | ${who} | ${lav.loanType} (${lav.ldsCount} LDS) | Dư nợ: ${formatVND(lav.totalBalance)}`;
  });

  const breakdownLines: string[] = [];
  if (breakdown) {
    breakdownLines.push('');
    breakdownLines.push('CƠ CẤU NHÓM NỢ:');
    if (breakdown.debtGroups.length === 0) {
      breakdownLines.push('- (Chưa có dữ liệu)');
    } else {
      for (const g of breakdown.debtGroups) {
        breakdownLines.push(
          `- ${g.label}: ${formatBillionVN(g.balance)} / tỷ lệ ${formatPercentVN(g.ratio)} (${g.ldsCount} LDS)`
        );
      }
    }

    breakdownLines.push('');
    breakdownLines.push('DƯ NỢ THEO THỜI HẠN:');
    for (const t of breakdown.terms) {
      breakdownLines.push(
        `- ${t.label}: ${formatBillionVN(t.balance)} / tỷ lệ ${formatPercentVN(t.ratio)} (${t.ldsCount} LDS)`
      );
    }

    breakdownLines.push('');
    breakdownLines.push('DƯ NỢ THEO MÃ NGÀNH KINH TẾ (TT 15/2023/TT-NHNN):');
    if (breakdown.totalLdss > 0 && !breakdown.hasSectorData) {
      breakdownLines.push('- (Dữ liệu cache cũ chưa có cột mã ngành; cần nạp lại SK DN hoặc Đồng bộ Drive)');
    } else if (breakdown.sectors.length === 0) {
      breakdownLines.push('- (Chưa có dữ liệu)');
    } else {
      for (const s of breakdown.sectors) {
        breakdownLines.push(
          `- ${s.label}: ${s.customerCount} KH | ${s.ldsCount} LDS | Dư nợ ${formatBillionVN(s.balance)} (${formatPercentVN(s.ratio)}) | N2: ${formatBillionVN(s.group2Balance)} | NX 3-5: ${formatBillionVN(s.badDebtBalance)} | LS BQ: ${formatPercentVN(s.weightedAvgRate)}`
        );
      }
    }
  }

  return [
    `Ngữ cảnh màn hình: ${tabName} | Ngày hôm nay: ${formatDateVN(todayISO)}`,
    `Chế độ ẩn danh PII: ${anonymize ? 'ĐANG BẬT (đã thay tên thật & CIF)' : 'ĐANG TẮT'}`,
    `TỔNG QUAN DANH MỤC:`,
    `- Khách hàng (CIF): ${kpi.totalCustomers} (Cá nhân: ${kpi.individualCustomers}, Tổ chức: ${kpi.orgCustomers})`,
    `- Số LAV: ${kpi.totalLavs} | Số LDS: ${kpi.totalLdss}`,
    `- Tổng dư nợ: ${formatVND(kpi.totalBalance)} | Nợ xấu (Nhóm 3-5): ${kpi.badDebtLdss} LDS (${formatVND(kpi.badDebtBalance)}, tỷ lệ ${kpi.badDebtRatio.toFixed(2)}%)`,
    `- Bảng 1 (LDS đến hạn <= cuối tháng này): ${table1Rows.length} món (Quá hạn: ${kpi.overdueLdss}, Trong tháng: ${kpi.thisMonthLdss})`,
    `- Bảng 2 (LAV quá hạn/sắp hết hạn): ${table2Rows.length} LAV`,
    ...breakdownLines,
    '',
    `TOP LDS CẦN XỬ LÝ (tối đa 15 dòng đầu):`,
    ...(topLds.length ? topLds : ['(Không có)']),
    '',
    `TOP LAV QUÁ HẠN / SẮP HẾT HẠN:`,
    ...(topLav.length ? topLav : ['(Không có)']),
  ].join('\n');
}

export function buildPlannerAiContext(
  input: FinancialPlanInput,
  result: FinancialPlanResult,
  anonymize: boolean
): string {
  const who = anonymize ? 'KH dự kiến (đã ẩn danh)' : input.customerName || 'KH dự kiến';
  return [
    `Ngữ cảnh màn hình: 1. Dự kiến khoản vay & Tài chính trả nợ`,
    `Khách hàng: ${who} | Mục đích: ${getPurposeLabel(input.purpose)} | Lịch trả nợ: ${result.forward.scheduleSummaryLabel}`,
    `PHƯƠNG ÁN VAY:`,
    `- Tổng nhu cầu vốn: ${formatVND(input.totalCapitalNeed)} | Số tiền vay: ${formatVND(input.loanAmount)} (${(result.loanRatio * 100).toFixed(1)}%)`,
    `- Vốn đối ứng: ${formatVND(result.equityAmount)} (${(result.equityRatio * 100).toFixed(1)}%)${result.equityWarning ? ' [CẢNH BÁO < 25%]' : ''}`,
    result.ltvRatio !== null ? `- Tỷ lệ vay / TSBD (LTV): ${(result.ltvRatio * 100).toFixed(1)}%` : '- LTV: Chưa nhập giá trị TSBD',
    `- Kỳ hạn: ${input.termMonths} tháng | Ưu đãi: ${input.promoRate}%/năm (${result.forward.effectivePromoMonths}T) | LS thường: ${input.regularRate}%/năm`,
    `- Trả hàng tháng quy đổi trong ƯĐ: ${formatVND(result.forward.averageMonthlyPaymentPromo)} (Gốc/tháng ${formatVND(result.forward.monthlyPrincipalPromo)} + Lãi ${formatVND(result.forward.monthlyInterestPromo)})`,
    result.forward.hasAfterPromo
      ? `- Sau ƯĐ: ${formatVND(result.forward.averageMonthlyPaymentAfter)}/tháng (Gốc còn lại ${formatVND(result.forward.remainingAfterPromo)})`
      : '- Không có giai đoạn sau ƯĐ trong hạn',
    result.forward.hasBalloonPrincipal
      ? `- Gốc tất toán kỳ cuối (T${input.termMonths}): ${formatVND(result.forward.balloonPrincipal)}`
      : '- Không dồn gốc cuối kỳ',
    `- Lưu ý HĐTD: LS thường ${result.contractClauses.regularRate}%/năm | LS quá hạn gốc ${result.contractClauses.overduePrincipalRate}%/năm (${result.contractClauses.overduePrincipalMultiplier}%) | LS chậm trả lãi ${result.contractClauses.lateInterestRate}%/năm`,
    `NGUỒN THU & KHẢ NĂNG TRẢ NỢ:`,
    `- Tổng thu nhập: ${formatVND(result.totalIncome)} | Nợ hiện có (CIC): ${formatVND(input.existingDebtPayment)}`,
    `- Hệ số trả nợ: ${result.coverageRatioPromo.toFixed(2)}x | DTI trong ƯĐ: ${result.dtiPromo.toFixed(1)}% | DTI sau ƯĐ: ${result.dtiAfter.toFixed(1)}%`,
    `- Còn lại cho sinh hoạt gia đình: Trong ƯĐ ${formatVND(result.remainingLivingPromo)} | Sau ƯĐ ${formatVND(result.remainingLivingAfter)}`,
    `- Đánh giá hệ thống: ${result.assessment} (${result.assessmentReasons.join('; ')})`,
  ].join('\n');
}

export function buildPostLoanAiContext(
  summary: PostLoanSummary,
  check30: Check30Item[],
  revals: RevaluationItem[],
  state: PostLoanState,
  anonymize: boolean,
  todayISO: string
): string {
  let seq = 1;
  const aliasMap = new Map<string, string>();
  const who = (cif: string, name: string) => {
    if (!anonymize) return `${name} (${cif})`;
    const key = cif || name;
    if (!aliasMap.has(key)) aliasMap.set(key, `KH #${seq++}`);
    return aliasMap.get(key) || 'KH';
  };

  const topCheck30 = check30
    .filter((x) => !x.done)
    .slice(0, 10)
    .map(
      (x, i) =>
        `${i + 1}. [${x.status}] Hạn ${formatDateVN(x.dueDate)} | ${who(x.cif, x.customerName)} | Dư nợ ${formatVND(x.balance)}`
    );

  const topReval = revals
    .filter((x) => x.status === 'OVERDUE' || x.status === 'SOON')
    .slice(0, 10)
    .map(
      (x, i) =>
        `${i + 1}. [${x.status}] Hạn ĐGL ${formatDateVN(x.nextRevalDate)} | ${who(x.borrowerCif, x.borrowerName)} | ${x.collateralType}`
    );

  return [
    `Ngữ cảnh màn hình: 5. Theo dõi công việc sau cho vay | Ngày hôm nay: ${formatDateVN(todayISO)}`,
    `Chế độ ẩn danh PII: ${anonymize ? 'ĐANG BẬT' : 'ĐANG TẮT'}`,
    `TỔNG QUAN 5 NHÓM VIỆC CẦN XỬ LÝ:`,
    `- Kiểm tra sử dụng vốn 30 ngày (quá hạn/sắp hạn): ${summary.check30Urgent} món`,
    `- Định giá lại TSBD 12 tháng (quá hạn/sắp hạn): ${summary.revalUrgent} tài sản`,
    `- Gia hạn Bảo hiểm TSBD: ${summary.insuranceUrgent} cần xử lý (tổng ${state.insuranceTasks.length} theo dõi)`,
    `- Kiểm tra định kỳ 6T/12T: ${summary.periodicUrgent} cần xử lý (tổng ${state.periodicTasks.length} theo dõi)`,
    `- Hồ sơ nợ sau giải ngân: ${summary.pendingDocsUrgent} cần xử lý (tổng ${state.pendingDocs.length} theo dõi)`,
    '',
    'TOP KIỂM TRA 30 NGÀY CHƯA XONG:',
    ...(topCheck30.length ? topCheck30 : ['(Không có)']),
    '',
    'TOP TSBD QUÁ HẠN / SẮP HẠN ĐỊNH GIÁ LẠI:',
    ...(topReval.length ? topReval : ['(Không có)']),
  ].join('\n');
}

export function buildPromoAiContext(
  packages: PromoPackage[],
  todayISO: string,
  depositRates?: DepositRateConfig,
  ftpConfig?: FtpConfig,
  ftpScenarios?: FtpPricingScenario[]
): string {
  const lines = packages.map((p, idx) => {
    const groupLabel = PROMO_GROUP_LABELS[p.group] || p.group;
    const tiersText = p.tiers
      .map(
        (t) =>
          `${t.months}T:${t.rate}%${t.minTermMonths ? `(vay>=${t.minTermMonths}T)` : ''}`
      )
      .join(', ');
    const internalPart = p.internalNote?.trim()
      ? ` | [Nội bộ CBTD]: ${p.internalNote.replace(/\s+/g, ' ').trim()}`
      : '';
    return `${idx + 1}. ${p.name} (${groupLabel}${p.docRef ? ` | CV: ${p.docRef}` : ''}) | Các mức ƯĐ: ${tiersText} | Sau ƯĐ: ${p.regularRate}% | Phí tất toán: ${p.prepaymentFee} | Điều kiện: ${p.conditions} | Hạn: ${p.validTo || 'Không giới hạn'}${internalPart}`;
  });

  const extraLines: string[] = [];
  if (depositRates) {
    extraLines.push(
      `LS huy động niêm yết (mốc TK 12T CN: ${getBenchmark12MDepositRate(depositRates)}%/năm, hiệu lực ${depositRates.effectiveDate})`
    );
  }
  if (ftpConfig) {
    const sellSummary = ftpConfig.sellRows
      .slice(0, 12)
      .map((r) => `${r.code}(${r.termLabel}):${r.rate}%`)
      .join(', ');
    extraLines.push(
      `[Nội bộ CBTD - FTP bán VND (${ftpConfig.docRef}, hiệu lực ${ftpConfig.effectiveDate})]: ${sellSummary}`
    );
  }
  if (ftpScenarios && ftpScenarios.length > 0) {
    const scSummary = ftpScenarios
      .slice(0, 6)
      .map(
        (s) =>
          `${s.name}(${(s.input.loanAmount / 1_000_000).toFixed(0)}trđ, ${s.input.termMonths}T, LS ${s.input.promoRate}%, FTP ${s.input.ftpBaseRate}%)`
      )
      .join('; ');
    extraLines.push(`[Nội bộ CBTD - Kịch bản định giá FTP đã lưu]: ${scSummary}`);
  }
  extraLines.push(
    'Biểu phí dịch vụ cho vay KHCN (QĐ 2929/QĐ-NHNo-TCKT, cập nhật QĐ 2803 ngày 25/09/2026): ngắn hạn >70% thời gian vay miễn phí, ≤70% thu 0,5%–1% (tối thiểu 500.000đ); trung dài hạn khi tất toán năm 1: 2%–4%, năm 2: 1,5%–3%, từ năm 3: 1%–2% (tối thiểu 1.000.000đ); không chịu thuế GTGT.'
  );
  extraLines.push(
    '[Nội bộ CBTD]: Gói ưu đãi LS KHCN trả nợ trước hạn TCTD khác (11459/11460/7399/920) đã dừng triển khai từ 10/10/2025 theo VB 15024/NHNo-KHCN.'
  );

  return [
    `Ngữ cảnh màn hình: 6. Thư viện gói vay ưu đãi & Lãi suất | Ngày hôm nay: ${formatDateVN(todayISO)}`,
    'Lưu ý cho AI: Mục [Nội bộ CBTD] (FTP, NIM, mã SP IPCAS, xếp hạng nội bộ, trần VIP) chỉ phục vụ CBTD tra cứu, tuyệt đối không đưa vào mẫu tin nhắn Zalo gửi khách hàng.',
    `Tổng số gói đang lưu: ${packages.length}`,
    ...lines,
    ...extraLines,
  ].join('\n');
}

export function buildNotesAiContext(
  notes: QuickNote[],
  cases: LoanCase[],
  anonymize: boolean
): string {
  const activeCases = cases.filter((c) => c.status === 'ACTIVE');
  return [
    `Ngữ cảnh màn hình: 2. Note những việc đã chốt với khách hàng | Ẩn danh PII: ${
      anonymize ? 'BẬT' : 'TẮT'
    }`,
    `Số hồ sơ đang chốt điều khoản: ${activeCases.length} | Số ghi chú nhanh: ${notes.length}`,
    ...activeCases.slice(0, 8).map((c, i) => {
      const who = anonymize ? `KH #${i + 1}` : c.customerName;
      return `• ${who}: Vay ${formatVND(c.loanAmount)} (${c.termMonths}T, LS ${c.promoRate}%/${c.promoMonths}T) | Nợ giấy tờ: ${c.agreedTerms.missingDocsNote || 'Chưa ghi'}`;
    }),
    ...notes.slice(0, 6).map((n, i) => {
      const who = anonymize ? `Note #${i + 1}` : n.customerName || 'Ghi chú';
      return `• [Note] ${who}: ${anonymize ? '(Nội dung đã ẩn bớt PII)' : n.content}`;
    }),
  ].join('\n');
}

export function buildPipelineAiContext(cases: LoanCase[], anonymize: boolean): string {
  const active = cases.filter((c) => c.status === 'ACTIVE');
  return [
    `Ngữ cảnh màn hình: 3. Tiến độ thực hiện cho vay (9 bước) | Ẩn danh PII: ${
      anonymize ? 'BẬT' : 'TẮT'
    }`,
    `Hồ sơ đang làm: ${active.length} | Tổng hồ sơ: ${cases.length}`,
    ...active.slice(0, 10).map((c, i) => {
      const prog = computeCaseProgress(c);
      const who = anonymize ? `Hồ sơ KH #${i + 1}` : c.customerName;
      return `${i + 1}. ${who} | Vay ${formatVND(c.loanAmount)} | Tiến độ: ${prog.percent}% (${prog.completedSteps}/9 bước xong) | Còn thiếu: ${prog.missingItems.slice(0, 3).join(', ') || 'Đủ bước 1'}`;
    }),
  ].join('\n');
}

export async function askGemini(
  apiKey: string,
  model: string,
  contextText: string,
  userQuestion: string
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Chưa nhập Gemini API Key trong Cài đặt.');
  }
  const chosenModel = model.trim() || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    chosenModel
  )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const prompt = [
    'Bạn là trợ lý nghiệp vụ tín dụng Ngân hàng Agribank. Hãy trả lời bằng tiếng Việt ngắn gọn, rõ ràng, thực tế, gạch đầu dòng dễ đọc trên điện thoại.',
    '--- DỮ LIỆU NGỮ CẢNH ---',
    contextText,
    '--- CÂU HỎI CỦA CÁN BỘ TÍN DỤNG ---',
    userQuestion,
  ].join('\n\n');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API lỗi (${res.status}): ${errText.slice(0, 160)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answer = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!answer.trim()) {
    throw new Error('Gemini không trả về nội dung.');
  }
  return answer.trim();
}

export function buildPolicyAiContext(
  rules: PolicyRuleItem[],
  ltvRules: CollateralLtvRule[],
  todayISO: string
): string {
  const activeCount = rules.filter((r) => r.status === 'ACTIVE').length;
  const lines = rules.map((r, i) => {
    const statusLabel = r.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Khung mẫu';
    return `${i + 1}. [${POLICY_CATEGORY_LABELS[r.category]} | ${statusLabel}] ${r.title} (${r.docRef})\n   - Tóm tắt: ${r.summary}\n   - Thông số: ${r.keyNumbers.replace(/\n/g, ' | ')}\n   - Nội bộ CBTD: ${r.internalNote || '(Không)'}`;
  });
  const ltvLines = ltvRules
    .filter((x) => x.maxLtvPercent > 0)
    .map((x) => `- ${x.label}: tối đa ${x.maxLtvPercent}% (${x.docRef})`);

  return [
    `Ngữ cảnh màn hình: 8. Quy chế - Quy định & Tài sản bảo đảm | Ngày hôm nay: ${formatDateVN(todayISO)}`,
    `Tổng số mục quy định: ${rules.length} (${activeCount} đang hiệu lực).`,
    'LƯU Ý BẢO MẬT: Không đưa thông tin ghi chú nội bộ CBTD (internalNote) hoặc cảnh báo phạt FTP nội bộ vào tin nhắn tư vấn gửi khách hàng.',
    '',
    'TRẦN CẤP TÍN DỤNG TỐI ĐA TRÊN TSBĐ (LTV):',
    ...ltvLines,
    '',
    'CHI TIẾT QUY ĐỊNH:',
    ...(lines.length ? lines : ['(Chưa có quy định)']),
  ].join('\n');
}
