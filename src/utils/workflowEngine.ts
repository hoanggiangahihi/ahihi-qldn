import type { FinancialPlanInput } from '../types/planner';
import type {
  LoanCase,
  PipelineStep,
  PromoGroup,
  PromoPackage,
  QuickNote,
} from '../types/workflow';
import { addDaysISO } from './postLoanEngine';
import { formatDateVN, formatVND } from './vn';

export const PROMO_GROUP_LABELS: Record<PromoGroup, string> = {
  NGAN_HAN_SXKD: 'Ngắn hạn SXKD',
  TRUNG_DAI_HAN_BDS: 'Trung dài hạn BĐS',
  TIEU_DUNG: 'Tiêu dùng / CBCNV',
  ND55_NONG_NGHIEP: 'Nông nghiệp NĐ55',
  DOANH_NGHIEP: 'Doanh nghiệp',
};

export function createDefaultPromoPackages(todayISO = '2026-12-19'): PromoPackage[] {
  const validToDefault = `${todayISO.slice(0, 4)}-12-31`;
  const nextYearEnd = `${Number(todayISO.slice(0, 4)) + 1}-06-30`;
  return [
    {
      id: 'promo_tdh_bds',
      name: 'Ưu đãi Trung dài hạn Mua nhà / BĐS',
      group: 'TRUNG_DAI_HAN_BDS',
      docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      tiers: [
        { id: 't1', months: 12, rate: 6.5, note: 'Cố định 12 tháng đầu' },
        { id: 't2', months: 18, rate: 7.5, note: 'Cố định 18 tháng đầu' },
        { id: 't3', months: 24, rate: 8.0, note: 'Cố định 24 tháng đầu' },
      ],
      regularRate: 9.5,
      floatFormula: 'LS tiết kiệm 12T + biên độ 3.5% - 4.0%',
      prepaymentFee: 'Năm 1-2: 1.5% • Năm 3-4: 1.0% • Từ năm 5: Miễn phí',
      conditions: 'Khách hàng cá nhân giải ngân mới, có TSBD là BĐS.',
      validFrom: `${todayISO.slice(0, 4)}-01-01`,
      validTo: nextYearEnd,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'promo_nh_sxkd',
      name: 'Ưu đãi Ngắn hạn Phục vụ SXKD',
      group: 'NGAN_HAN_SXKD',
      docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      tiers: [
        { id: 't1', months: 6, rate: 5.5, note: 'Kỳ hạn vay <= 6 tháng' },
        { id: 't2', months: 12, rate: 6.2, note: 'Kỳ hạn vay 7-12 tháng' },
      ],
      regularRate: 8.0,
      floatFormula: 'Áp dụng cho từng khế ước nhận nợ mới',
      prepaymentFee: 'Miễn phí hoặc theo thỏa thuận trên HĐTD',
      conditions: 'Hộ kinh doanh / Cá nhân có GPKD hoặc phương án SXKD rõ ràng.',
      validFrom: `${todayISO.slice(0, 4)}-01-01`,
      validTo: nextYearEnd,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'promo_tieudung',
      name: 'Ưu đãi Tiêu dùng / Cán bộ công chức',
      group: 'TIEU_DUNG',
      docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      tiers: [
        { id: 't1', months: 12, rate: 7.0, note: '12 tháng đầu' },
        { id: 't2', months: 24, rate: 7.8, note: '24 tháng đầu' },
      ],
      regularRate: 9.8,
      floatFormula: 'LS huy động 12T + biên độ',
      prepaymentFee: 'Năm 1: 1.5% • Năm 2-3: 1.0% • Sau năm 3: 0%',
      conditions: 'Nhận lương qua tài khoản hoặc công tác tại đơn vị liên kết.',
      validFrom: `${todayISO.slice(0, 4)}-01-01`,
      validTo: validToDefault,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'promo_dn',
      name: 'Gói tín dụng Doanh nghiệp SME',
      group: 'DOANH_NGHIEP',
      docRef: 'Mẫu tham khảo (sửa theo CV hiện hành)',
      tiers: [
        { id: 't1', months: 6, rate: 5.2, note: 'Ngắn hạn bổ sung vốn lưu động' },
        { id: 't2', months: 12, rate: 6.0, note: 'Trung dài hạn đầu tư TSCĐ' },
      ],
      regularRate: 8.5,
      floatFormula: 'Theo thông báo lãi suất KHDN từng thời kỳ',
      prepaymentFee: 'Theo quy định trên từng HĐTD doanh nghiệp',
      conditions: 'Doanh nghiệp hoạt động tối thiểu 12 tháng, xếp hạng từ A trở lên.',
      validFrom: `${todayISO.slice(0, 4)}-01-01`,
      validTo: nextYearEnd,
      updatedAt: new Date().toISOString(),
    },
  ];
}

/**
 * 9 bước tiến độ cho vay theo đúng thứ tự: 5 -> 2 -> 1 -> 3 -> 4 -> 6 -> 7 -> 8 -> 9
 */
export function createDefault9Steps(): PipelineStep[] {
  const mk = (prefix: string, texts: string[]) =>
    texts.map((text, idx) => ({ id: `${prefix}_${idx + 1}`, text, done: false }));

  return [
    {
      stepNumber: 1,
      title: 'Thu thập hồ sơ pháp lý & hồ sơ tài sản',
      items: mk('s1', [
        'CCCD / VNeID khách hàng & vợ/chồng',
        'Đăng ký kết hôn / Giấy xác nhận tình trạng hôn nhân',
        'Sổ đỏ / Giấy chứng nhận quyền sở hữu tài sản',
        'Giấy tờ pháp lý chủ tài sản bảo đảm (nếu bên thứ 3)',
        'Hồ sơ chứng minh thu nhập (HĐLĐ, sao kê lương / GPKD)',
        'Hồ sơ mục đích sử dụng vốn (HĐ mua bán, thi công, hóa đơn...)',
      ]),
    },
    {
      stepNumber: 2,
      title: 'Thu thập thông tin & Tra cứu CIC',
      items: mk('s2', [
        'Khai thác thông tin nhân thân, nghề nghiệp, nơi cư trú',
        'Tra cứu CIC khách hàng & người đồng trả nợ',
        'Kiểm tra dư nợ hiện tại & lịch sử nợ xấu',
      ]),
    },
    {
      stepNumber: 3,
      title: 'Tiếp cận & Tư vấn gói vay / Chốt phương án',
      items: mk('s3', [
        'Tư vấn gói vay & lãi suất ưu đãi',
        'Tính kế hoạch tài chính & khả năng trả nợ (Nút 1)',
        'Chốt số tiền, kỳ hạn, lãi suất & điều kiện giải ngân (Nút 2)',
      ]),
    },
    {
      stepNumber: 4,
      title: 'Thẩm định TSBD & Tính khả năng trả nợ',
      items: mk('s4', [
        'Khảo sát thực tế tài sản bảo đảm & chụp ảnh hiện trạng',
        'Kiểm tra thông tin quy hoạch, tranh chấp tài sản',
        'Lập Biên bản định giá TSBD',
        'Thẩm định nguồn thu & dòng tiền trả nợ thực tế',
      ]),
    },
    {
      stepNumber: 5,
      title: 'Chấm điểm xếp hạng KH & Chấm điểm AML',
      items: mk('s5', [
        'Thu thập chỉ tiêu chấm điểm xếp hạng nội bộ',
        'Chấm điểm xếp hạng tín dụng khách hàng',
        'Đánh giá & chấm điểm rủi ro phòng chống rửa tiền (AML)',
      ]),
    },
    {
      stepNumber: 6,
      title: 'Lập hồ sơ & Trình phê duyệt',
      items: mk('s6', [
        'Soạn Báo cáo đề xuất / Tờ trình thẩm định cho vay',
        'Kiểm tra đầy đủ chữ ký trên hồ sơ',
        'Trình Lãnh đạo PGD / Chi nhánh phê duyệt',
        'Nhận thông báo / Quyết định phê duyệt cho vay',
      ]),
    },
    {
      stepNumber: 7,
      title: 'Ký Hợp đồng thế chấp (công chứng)',
      items: mk('s7', [
        'Soạn Hợp đồng thế chấp (HĐTC)',
        'Hẹn khách hàng & chủ tài sản ra phòng công chứng',
        'Ký công chứng HĐTC',
        'Thu bản gốc GCN & HĐTC đã công chứng',
      ]),
    },
    {
      stepNumber: 8,
      title: 'Đăng ký giao dịch bảo đảm (ĐKGDBĐ)',
      items: mk('s8', [
        'Chuẩn bị đơn & hồ sơ ĐKGDBĐ',
        'Nộp Văn phòng ĐKĐĐ / Trung tâm ĐKGD',
        'Nhận kết quả chứng nhận ĐKGDBĐ',
        'Nhập kho lưu trữ TSBD tại ngân hàng',
      ]),
    },
    {
      stepNumber: 9,
      title: 'Ký HĐTD & Giải ngân',
      items: mk('s9', [
        'Soạn & ký Hợp đồng tín dụng, Khế ước nhận nợ',
        'Mua bảo hiểm tài sản bảo đảm (nếu có)',
        'Kiểm tra điều kiện giải ngân & chứng từ chuyển khoản',
        'Hoàn tất giải ngân (chuyển sang Nút 5 theo dõi sau vay)',
      ]),
    },
  ];
}

export function computeStepStatus(step: PipelineStep): {
  doneCount: number;
  totalCount: number;
  state: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
} {
  const totalCount = step.items.length;
  const doneCount = step.items.filter((i) => i.done).length;
  if (totalCount === 0 || doneCount === 0) {
    return { doneCount, totalCount, state: 'NOT_STARTED' };
  }
  if (doneCount >= totalCount) {
    return { doneCount, totalCount, state: 'DONE' };
  }
  return { doneCount, totalCount, state: 'IN_PROGRESS' };
}

export function computeCaseProgress(loanCase: LoanCase): {
  doneItems: number;
  totalItems: number;
  percent: number;
  completedSteps: number;
  inProgressSteps: number;
  missingItems: string[];
} {
  let doneItems = 0;
  let totalItems = 0;
  let completedSteps = 0;
  let inProgressSteps = 0;

  for (const step of loanCase.steps) {
    const st = computeStepStatus(step);
    doneItems += st.doneCount;
    totalItems += st.totalCount;
    if (st.state === 'DONE') completedSteps++;
    else if (st.state === 'IN_PROGRESS') inProgressSteps++;
  }

  const step1 = loanCase.steps[0];
  const missingItems = step1 ? step1.items.filter((i) => !i.done).map((i) => i.text) : [];

  return {
    doneItems,
    totalItems,
    percent: totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0,
    completedSteps,
    inProgressSteps,
    missingItems,
  };
}

export type PromoValidityStatus = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';

export function classifyPackageStatus(pkg: PromoPackage, todayISO: string): PromoValidityStatus {
  if (!pkg.validTo) return 'ACTIVE';
  if (pkg.validTo < todayISO) return 'EXPIRED';
  const warnLimit = addDaysISO(todayISO, 15);
  if (pkg.validTo <= warnLimit) return 'EXPIRING_SOON';
  return 'ACTIVE';
}

export function buildPromoZaloText(pkg: PromoPackage): string {
  const tierLines = pkg.tiers.map(
    (t) => `  • Ưu đãi ${t.months} tháng đầu: ${t.rate}%/năm${t.note ? ` (${t.note})` : ''}`
  );
  return [
    `Em gửi mình thông tin gói lãi suất ưu đãi tại Agribank để tham khảo nhé:`,
    `⭐ *${pkg.name}*`,
    ...tierLines,
    `- Sau thời gian ưu đãi (dự kiến): ${pkg.regularRate}%/năm (${pkg.floatFormula})`,
    `- Phí trả nợ trước hạn: ${pkg.prepaymentFee}`,
    `- Điều kiện áp dụng: ${pkg.conditions}`,
    pkg.validTo ? `- Chương trình áp dụng đến: ${formatDateVN(pkg.validTo)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildMissingDocsZaloText(loanCase: LoanCase): string {
  const step1 = loanCase.steps[0];
  const missing = step1 ? step1.items.filter((i) => !i.done).map((i) => `• ${i.text}`) : [];
  const extra = loanCase.agreedTerms.missingDocsNote.trim();
  const who = loanCase.customerName ? `Anh/Chị ${loanCase.customerName}` : 'Anh/Chị';

  return [
    `Em chào ${who}, để hoàn thiện hồ sơ vay vốn ${formatVND(loanCase.loanAmount)} tại Agribank, mình bổ sung giúp em các giấy tờ sau nhé:`,
    ...(missing.length > 0 ? missing : ['• Các giấy tờ theo trao đổi']),
    extra ? `• Lưu ý thêm: ${extra}` : '',
    loanCase.agreedTerms.appointmentDate
      ? `Lịch hẹn dự kiến: ${formatDateVN(loanCase.agreedTerms.appointmentDate)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function createCaseFromPlan(plan: FinancialPlanInput): LoanCase {
  const steps = createDefault9Steps();
  // Đánh dấu sẵn mục "Tính kế hoạch tài chính" ở Bước 3
  if (steps[2] && steps[2].items[1]) {
    steps[2].items[1].done = true;
  }

  return {
    id: `case_${Date.now()}`,
    customerName: plan.customerName || 'Khách hàng mới',
    phone: plan.phone || '',
    loanAmount: plan.loanAmount,
    termMonths: plan.termMonths,
    promoRate: plan.promoRate,
    promoMonths: plan.promoMonths,
    regularRate: plan.regularRate,
    purpose: plan.purpose,
    agreedTerms: {
      collateralDesc: '',
      packageName: `Ưu đãi ${plan.promoRate}% (${plan.promoMonths}T)`,
      feeAndInsurance: '',
      appointmentDate: '',
      missingDocsNote: '',
      extraNote: plan.note || '',
    },
    steps,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function createCaseFromQuickNote(note: QuickNote): LoanCase {
  const steps = createDefault9Steps();
  return {
    id: `case_${Date.now()}`,
    customerName: note.customerName || 'Khách hàng mới',
    phone: note.phone || '',
    loanAmount: 1_000_000_000,
    termMonths: 120,
    promoRate: 7.0,
    promoMonths: 12,
    regularRate: 9.5,
    purpose: 'MUA_BDS',
    agreedTerms: {
      collateralDesc: '',
      packageName: '',
      feeAndInsurance: '',
      appointmentDate: '',
      missingDocsNote: '',
      extraNote: note.content,
    },
    steps,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
