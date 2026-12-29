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
import type { BankScreenItem } from '../types/workflow';

export const PROMO_GROUP_LABELS: Record<PromoGroup, string> = {
  TRUNG_DAI_HAN_SXKD_DS: 'Trung dài hạn SXKD & Đời sống',
  TRA_NO_TCTD_KHAC: 'Trả nợ TCTD khác',
  NGAN_HAN_SXKD: 'Ngắn hạn SXKD',
  TRUNG_DAI_HAN_BDS: 'Trung dài hạn BĐS',
  TIEU_DUNG: 'Tiêu dùng / CBCNV',
  ND55_NONG_NGHIEP: 'Nông nghiệp NĐ55',
  DOANH_NGHIEP: 'Doanh nghiệp',
  LS_THONG_THUONG: 'LSCV thông thường',
};

export const HNI_938_PROMO_ID = 'promo_hni_938_2026';
export const HNI_REFINANCE_TCTD_PROMO_ID = 'promo_hni_tctd_khac_920';
export const HNI_REGULAR_RATES_2026_ID = 'promo_hni_lscv_thong_thuong_2026';
export const HNI_NLD_AGRIBANK_18416_ID = 'promo_nld_agribank_18416';
export const TCTD_KHAC_STOPPED_DATE = '2025-10-10';

const LEGACY_SAMPLE_IDS = new Set([
  'promo_tdh_bds',
  'promo_nh_sxkd',
  'promo_tieudung',
  'promo_dn',
]);

export function formatRateVN(rate: number): string {
  return String(rate).replace('.', ',');
}

export function formatMinTermLabel(minTermMonths?: number, compact = false): string {
  if (!minTermMonths || minTermMonths <= 0) return '';
  if (minTermMonths >= 24 && minTermMonths % 12 === 0) {
    const years = minTermMonths / 12;
    return compact
      ? `Vay ≥ ${years} năm (${minTermMonths}T)`
      : `kỳ hạn vay tối thiểu ${years} năm (${minTermMonths} tháng)`;
  }
  return compact
    ? `Vay ≥ ${minTermMonths} tháng`
    : `kỳ hạn vay tối thiểu ${minTermMonths} tháng`;
}

export function createHni938PromoPackage(): PromoPackage {
  return {
    id: HNI_938_PROMO_ID,
    name: 'Chính sách LS Trung dài hạn SXKD & Đời sống (CN Hà Nội I)',
    group: 'TRUNG_DAI_HAN_SXKD_DS',
    docRef: '938/NHNo-ALCO • 151, 210, 1115, 1869/NHNo.HNI-KH&QLRR',
    tiers: [
      { id: 't_938_6t', months: 6, rate: 7.8, minTermMonths: 18, note: 'Cố định 06 tháng đầu' },
      { id: 't_938_12t', months: 12, rate: 8.3, minTermMonths: 36, note: 'Cố định 12 tháng đầu' },
      { id: 't_938_18t', months: 18, rate: 8.5, minTermMonths: 60, note: 'Cố định 18 tháng đầu' },
    ],
    regularRate: 9.3,
    floatFormula:
      'Điều chỉnh sau ưu đãi, không thấp hơn sàn LS trung dài hạn VND thông thường (9,3%/năm)',
    prepaymentFee:
      'Năm thứ 1: 2% • Năm thứ 2: 1,5% • Từ năm thứ 3 trở đi: 1% (trên số tiền trả nợ trước hạn)',
    conditions:
      'Áp dụng cho khoản giải ngân mới trung, dài hạn VND của KH Cá nhân & Doanh nghiệp phục vụ SXKD thông thường, nhu cầu đời sống, Nhà ở xã hội, Khu công nghiệp/Khu chế xuất. Không áp dụng cho vay kinh doanh BĐS thương mại, vay mua/xây dựng/sửa chữa nhà ở thương mại và nhận chuyển nhượng đất ở. Khách hàng không có nợ xấu tại các TCTD, không có nợ cơ cấu tại Agribank; không áp dụng đồng thời với các chương trình ưu đãi tín dụng khác.',
    internalNote: [
      '• Mức LS trên là mức TỐI THIỂU (sàn) áp dụng từ 03/02/2026 (VB 1804/NHNo-ALCO & 210/NHNo.HNI-KH&QLRR).',
      '• Mã SP IPCAS: ALCO-CSTDH-6T (6T) | ALCO-CSTDH-12T (12T) | ALCO-CSTDH-18T (18T).',
      '• Hỗ trợ FTP đặc thù từ TSC: NIM.DN tối thiểu 1,25%/năm (6T) | 1,50%/năm (12T, 18T).',
      '• Xếp hạng tín dụng nội bộ: A1 – A12. Phát sinh nợ xấu hoặc cơ cấu lại thời hạn trả nợ (trừ cơ cấu giữ nguyên nhóm nợ theo NHNN) → chuyển về LS thông thường.',
      '• Mở rộng từ 19/06/2026 (VB 1115): áp dụng cho NOXH, KCN/KCX; vẫn loại trừ 24 mã ngành BĐS & nhà ở thương mại (80101, 80103–80109, 80114, 80119–80124, 240101, 240106, 240111–240112, 240115–240118, 240121).',
      '• Chuỗi văn bản: 938 (20/01) → 151 (26/01) → 1804 & 210 (02/02) → 5201 (31/03) → 1115 (19/06) → 1869 (08/10/2026, gia hạn đến 31/12/2026).',
      '• Cập nhật 12/2026 (VB 22289/NHNo-ALCO ngày 15/12/2026): 3 mức 7,8% / 8,3% / 8,5% vẫn giữ nguyên; LS tham chiếu cho vay VND trung dài hạn trên website Agribank từ 18/12/2026 là 6,3%/năm. Chương trình hết hạn 31/12/2026 — cần theo dõi văn bản gia hạn.',
    ].join('\n'),
    validFrom: '2026-01-30',
    validTo: '2026-12-31',
    updatedAt: new Date().toISOString(),
  };
}

export function createHniRegularRatesPromoPackage(): PromoPackage {
  return {
    id: HNI_REGULAR_RATES_2026_ID,
    name: 'LSCV VND thông thường — Mức sàn tối thiểu (từ 20/10/2026)',
    group: 'LS_THONG_THUONG',
    docRef: '22289, 18246, 11640, 10370, 7159, 5198, 1801/NHNo-ALCO',
    tiers: [
      { id: 't_reg_nh3', months: 3, rate: 6.1, label: 'Ngắn hạn SXKD đến 3 tháng (tối thiểu)' },
      { id: 't_reg_nh6', months: 6, rate: 6.3, label: 'Ngắn hạn SXKD trên 3 – 6 tháng (tối thiểu)' },
      { id: 't_reg_nh12', months: 12, rate: 7.3, label: 'Ngắn hạn SXKD trên 6 – 12 tháng (tối thiểu)' },
      { id: 't_reg_tdh_sxkd', months: 12, rate: 8.5, label: 'Trung dài hạn SXKD thông thường (tối thiểu)' },
      { id: 't_reg_tdh_ds', months: 12, rate: 8.8, label: 'Trung dài hạn phục vụ đời sống (tối thiểu)' },
    ],
    regularRate: 8.8,
    floatFormula:
      'Mức sàn tối thiểu theo thời hạn vay và mục đích vay; thực tế áp dụng theo kỳ điều chỉnh lãi suất trong hợp đồng tín dụng',
    prepaymentFee:
      'Vay ngắn hạn: miễn phí nếu thời gian vay thực tế trên 70% thời gian vay; 0,5% – 1% (tối thiểu 500.000đ) nếu dưới 70%. Vay trung dài hạn (khi tất toán): năm 1: 2% – 4% • năm 2: 1,5% – 3% • từ năm 3: 1% – 2% (tối thiểu 1.000.000đ)',
    conditions:
      'Mức lãi suất cho vay VND tối thiểu (sàn) áp dụng từ 20/10/2026. Cho vay đời sống ngắn hạn: đến 3 tháng 6,8% • trên 3 – 6 tháng 7,8% • trên 6 – 12 tháng 8,3%. Cho vay kinh doanh BĐS: ngắn hạn 7,3% – 7,8% – 8,3% theo kỳ hạn; trung dài hạn 9,8%. Cho vay nhà ở xã hội, khu công nghiệp/khu chế xuất: 8,5%. Cho vay có bảo đảm đầy đủ bằng giấy tờ có giá/sổ tiết kiệm Agribank: lãi suất huy động tương ứng cộng biên độ tối thiểu 1%/năm. Lãi suất thực tế có thể cao hơn tùy hồ sơ và thỏa thuận.',
    internalNote: [
      '• Chuỗi văn bản (InstantKB 52337): 1801 (02/02) → 5198 (31/03) → 7159 (24/04) → 10370 (18/06) → 11640 (08/07) → 18246 (19/10/2026, hiệu lực 20/10) → 22289/NHNo-ALCO (15/12/2026).',
      '• LS tham chiếu cho vay VND trung dài hạn công bố trên website Agribank từ 18/12/2026: 6,3%/năm (KHCN tham chiếu LS TK 24T; KHDN tham chiếu LS TK 12T/24T hoặc mức công bố).',
      '• Trần LS: ngắn hạn SXKD tối đa 9%; trung dài hạn SXKD tối đa 11%. Lĩnh vực ưu tiên (TT 39/2016/TT-NHNN, đạt tiêu chí PL 02/TCMB-QĐ kèm QĐ 2268): 4,0%/năm cố định. Thẻ tín dụng nội địa/quốc tế: 15,0%/năm.',
      '• Cho vay USD: ngắn hạn đến 3T 3,8% • trên 3–6T 4,0% • trên 6–12T 4,2% • trung dài hạn 6,5% (tối thiểu).',
      '• Cầm cố GTCG/TTK/TTTG VND Agribank: LS huy động + biên độ tối thiểu 1%/năm. Riêng trái phiếu Agribank (từ 5 năm) của KH Platinum/Gold (QĐ 2345): GĐ CN loại I quyết định mức tối thiểu bằng LS trái phiếu. Cầm cố bằng USD (0%): tối thiểu bằng LS TK VND thông thường cùng thời hạn vay; vay ngắn hạn không thấp hơn LS TK VND kỳ hạn 6 – dưới 12 tháng (điều chỉnh bởi VB 7159).',
      '• Giảm LS dư nợ hiện hữu (VB 18246, thực hiện 20 – 25/10/2026): giảm về tối đa 11%/năm (trung dài hạn), 10%/năm (ngắn hạn); không áp dụng cho khoản đang hưởng chương trình ưu đãi khác, cầm cố GTCG/sổ tiết kiệm đầy đủ, thẻ tín dụng; không thoái thu lãi đã thu.',
      '• Lãi quá hạn nợ gốc: GĐ chi nhánh quyết định, tối đa 150% LS trong hạn. Lãi chậm trả: tối đa 10%/năm. Cơ sở tính lãi 365 ngày.',
      '• Định kỳ điều chỉnh LS: ngắn hạn 01 / 02 / 03 tháng một lần; trung dài hạn 03 hoặc 06 tháng một lần; ngày điều chỉnh trong khoảng từ ngày 01 đến ngày 05 đầu kỳ tiếp theo.',
      '• Sau ưu đãi cố định (gói 938 và các gói tương tự): chuyển sang LS điều chỉnh không thấp hơn sàn LSCV VND tại thời điểm điều chỉnh.',
    ].join('\n'),
    validFrom: '2026-10-20',
    validTo: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createNldAgribank18416PromoPackage(): PromoPackage {
  return {
    id: HNI_NLD_AGRIBANK_18416_ID,
    name: 'Cho vay đối với Người lao động Agribank',
    group: 'TIEU_DUNG',
    docRef: '18416/NHNo-KHCN • 359/QĐ-NHNo-KHCN',
    tiers: [
      { id: 't_nld_nh_sxkd', months: 12, rate: 7.3, label: 'Ngắn hạn / thấu chi trên 6 – 12 tháng, mục đích SXKD (tối thiểu)' },
      { id: 't_nld_nh_ds', months: 12, rate: 8.3, label: 'Ngắn hạn / thấu chi trên 6 – 12 tháng, mục đích đời sống (tối thiểu)' },
      { id: 't_nld_tdh_sxkd', months: 12, rate: 8.5, label: 'Trung dài hạn SXKD (tối thiểu)' },
      { id: 't_nld_tdh_ds', months: 12, rate: 8.8, label: 'Trung dài hạn đời sống (tối thiểu)' },
    ],
    regularRate: 8.8,
    floatFormula: 'Tối thiểu bằng sàn LSCV thông thường ứng với thời hạn vay tại thời điểm giải ngân hoặc điều chỉnh',
    prepaymentFee: 'Theo Biểu phí dịch vụ cho vay KHCN hiện hành (xem tab Biểu phí cho vay)',
    conditions:
      'Áp dụng cho người lao động Agribank. Lãi suất cho vay ngắn hạn, trung dài hạn tối thiểu bằng sàn LSCV thông thường ứng với thời hạn vay; hạn mức thấu chi tối thiểu bằng sàn LSCV thông thường kỳ hạn trên 6 – 12 tháng. Không cho vay người lao động để đầu cơ bất động sản hoặc vay vốn để gửi tiền tại tổ chức tín dụng khác.',
    internalNote: [
      '• Văn bản: 18416/NHNo-KHCN ngày 21/10/2026 (InstantKB 54140), có hiệu lực kể từ ngày ký 21/10/2026.',
      '• Các mức LS ở các bậc trên là mức SÀN THAM CHIẾU lấy từ gói "LSCV VND thông thường" (VB 18246 từ 20/10/2026, tối thiểu bằng sàn theo thời hạn và mục đích); văn bản 18416 không ghi số cụ thể — CBTD đối chiếu lại mức thực tế tại thời điểm giải ngân.',
      '• Người lao động dùng tài sản bảo đảm theo khoản 3 Điều 10 QĐ 359/QĐ-NHNo-KHCN: tiếp tục áp dụng LSCV theo điểm c khoản 1 của văn bản này.',
      '• Giám đốc CN loại I: kiểm tra, giám sát sử dụng vốn và nguồn trả nợ; tuân thủ Điều 134, 135 Luật các TCTD và VB 17516/NHNo-TD ngày 08/10/2026.',
      '• Dư nợ hiện hữu: rà soát, điều chỉnh LS phù hợp thỏa thuận trong HĐTD đã ký. Khoản giải ngân mới kể từ ngày văn bản có hiệu lực xác định LSCV theo văn bản này.',
    ].join('\n'),
    validFrom: '2026-10-21',
    validTo: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createHniRefinanceTctdPromoPackage(): PromoPackage {
  return {
    id: HNI_REFINANCE_TCTD_PROMO_ID,
    name: '[ĐÃ DỪNG] Cho vay KHCN Trả nợ trước hạn tại TCTD khác (CN Hà Nội I)',
    group: 'TRA_NO_TCTD_KHAC',
    docRef: 'DỪNG theo 15024/NHNo-KHCN (10/10/2025) • Gốc: 11459, 11460, 1229, 6189, 7399/NHNo-KHCN • 1571B, 920/NHNo.HNI-KH&QLRR',
    tiers: [
      {
        id: 't_tctd_24t',
        months: 24,
        rate: 6.0,
        note: 'Cho vay trung, dài hạn',
      },
    ],
    regularRate: 9.5,
    floatFormula:
      'Năm thứ 3: LS TK 12T trả lãi cuối kỳ + 3,0%/năm (không thấp hơn sàn); Từ năm thứ 4 trở đi: LSCV thông thường (dự kiến 9,5%/năm)',
    prepaymentFee:
      'Năm thứ 1: 2% • Năm thứ 2: 1,5% • Từ năm thứ 3 trở đi: 1% (trên số tiền trả nợ trước hạn)',
    conditions:
      'CHƯƠNG TRÌNH ĐÃ DỪNG TRIỂN KHAI TỪ 10/10/2025 — không còn áp dụng cho khoản vay mới. Nội dung dưới đây chỉ để đối chiếu các khoản vay đã giải ngân trước đó. Áp dụng cho KH Cá nhân vay VND trả nợ trước hạn khoản vay phục vụ kinh doanh hoặc đời sống tại TCTD khác (không áp dụng đầu tư kinh doanh chứng khoán). Vay ngắn hạn: giảm tối đa 2,0%/năm so với sàn LSCV từng kỳ hạn; Vay trung dài hạn: ưu đãi 24 tháng đầu. Mức vay tối đa 100% dư nợ gốc và số tiền cam kết còn lại chưa giải ngân; thời hạn vay tối đa bằng thời hạn còn lại của khoản vay cũ (không quá 30 năm). Bảo đảm 100% bằng BĐS có GCN, nhà ở dự án HTTTL hoặc sổ tiết kiệm/GTCG. Không có nợ nhóm 2 tại thời điểm thẩm định; không có nợ xấu/XLRR/bán VAMC-DATC trong 01 năm gần nhất; khoản vay cũ chưa từng cơ cấu lại thời hạn trả nợ.',
    internalNote: [
      '• ⚫ ĐÃ DỪNG TRIỂN KHAI: Văn bản 15024/NHNo-KHCN ngày 10/10/2025 của Tổng Giám đốc về việc dừng triển khai các Chương trình, Chính sách cho vay ưu đãi lãi suất đối với khách hàng cá nhân (theo InstantKB 53253). Không tư vấn/giải ngân mới theo gói này; các ghi chú dưới đây chỉ phục vụ rà soát dư nợ hiện hữu.',
      '• Mức LS trung dài hạn 6,0%/năm (24T đầu) là mức TỐI THIỂU (sàn) áp dụng từ 10/06/2024 (VB 7399/NHNo-KHCN & 920/NHNo.HNI-KH&QLRR); vay ngắn hạn giảm tối đa 2,0%/năm so với sàn từng kỳ hạn.',
      '• Khai báo IPCAS (TB 1928/TB-CNTT-HTCN): chọn "Gói UDP" = "VB 11459/HD-NHNo-KHCN" từ Lnog01 → Lnbs07; loại trừ mã mục đích 180303.',
      '• Mã ưu đãi phí giảm giá bán vốn từ TSC (VB 7399 & 920): Ngắn hạn CN-7399-2024-TH1 (giảm 1,0%/năm khi chênh lệch LS - GBV ≤ 2,0%/năm) | Trung dài hạn CN-7399-2024-TH2 (giảm 1,5%/năm khi chênh lệch LS - GBV ≤ 1,5%/năm).',
      '• Xếp hạng tín dụng nội bộ (RMS): A1 – A12 (nếu chưa có kỳ 31/12 năm nay thì kỳ 31/12 năm trước đạt A, AA, AAA). Chuyển về LS thông thường và dừng hỗ trợ phí nếu phát sinh nợ từ nhóm 2+, cơ cấu nợ, sai mục đích hoặc vi phạm HĐTD.',
      '• Lưu ý quy trình (VB 11459 & 6189): KH nộp chứng từ đã tất toán TCTD cũ trong tối đa 05 ngày làm việc sau giải ngân; hoàn thiện BPBĐ TSBD gốc tối đa 30 ngày làm việc kể từ ngày giải ngân đầu tiên (được dùng ảnh chụp màn hình app ngân hàng có xác nhận của người quản lý KH nếu TCTD cũ không đóng dấu sao kê).',
      '• Chuỗi văn bản KHCN: 11459, 11460, 1571B (03/10/2023) → 1928 IPCAS (19/12/2023) → 1229 (29/01/2024) → 6189 (10/05/2024) → 7399 (05/06/2024) & 920 CN HN I (07/06/2024, hiệu lực 10/06/2024, chưa ấn định ngày kết thúc).',
      '• Ghi chú KHDN: VB 12868 (02/11/2023) & 4174 (08/04/2024) hướng dẫn quy trình trả nợ trước hạn TCTD khác cho KH Pháp nhân nhưng LSCV thực hiện theo quy định chung từng thời kỳ (chưa có mức ưu đãi riêng trong bộ VB này).',
    ].join('\n'),
    validFrom: '2024-06-10',
    validTo: TCTD_KHAC_STOPPED_DATE,
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultPromoPackages(_todayISO = '2026-12-20'): PromoPackage[] {
  return [
    createHni938PromoPackage(),
    createHniRegularRatesPromoPackage(),
    createNldAgribank18416PromoPackage(),
    createHniRefinanceTctdPromoPackage(),
  ];
}

export function hasLegacySamplePromos(existing: PromoPackage[] | undefined): boolean {
  if (!existing || existing.length === 0) return false;
  return existing.some(
    (p) => LEGACY_SAMPLE_IDS.has(p.id) && (p.docRef || '').includes('Mẫu tham khảo')
  );
}

export function migratePromoPackages(existing: PromoPackage[] | undefined): {
  packages: PromoPackage[];
  changed: boolean;
} {
  if (!existing || existing.length === 0) {
    return { packages: createDefaultPromoPackages(), changed: true };
  }
  const filtered = existing.filter(
    (p) => !(LEGACY_SAMPLE_IDS.has(p.id) && (p.docRef || '').includes('Mẫu tham khảo'))
  );
  let changed = filtered.length !== existing.length;

  // Gói TCTD khác bản cũ (chưa đánh dấu dừng) -> cập nhật sang bản đã dừng (VB 15024, 10/10/2025)
  let current = filtered.map((p) => {
    if (p.id === HNI_REFINANCE_TCTD_PROMO_ID && !p.validTo) {
      changed = true;
      return createHniRefinanceTctdPromoPackage();
    }
    return p;
  });

  const missingDefaults: PromoPackage[] = [];
  if (!current.some((p) => p.id === HNI_938_PROMO_ID)) missingDefaults.push(createHni938PromoPackage());
  if (!current.some((p) => p.id === HNI_REGULAR_RATES_2026_ID)) {
    missingDefaults.push(createHniRegularRatesPromoPackage());
  }
  if (!current.some((p) => p.id === HNI_NLD_AGRIBANK_18416_ID)) {
    missingDefaults.push(createNldAgribank18416PromoPackage());
  }
  if (!current.some((p) => p.id === HNI_REFINANCE_TCTD_PROMO_ID)) {
    missingDefaults.push(createHniRefinanceTctdPromoPackage());
  }

  if (missingDefaults.length > 0) {
    changed = true;
    current = [...missingDefaults, ...current];
  }

  return { packages: current, changed };
}

export function needsPromoV4Migration(packages: PromoPackage[] | undefined): boolean {
  if (!packages || packages.length === 0) return false;
  const hasRegular = packages.some((p) => p.id === HNI_REGULAR_RATES_2026_ID);
  const hasNld = packages.some((p) => p.id === HNI_NLD_AGRIBANK_18416_ID);
  const tctdOld = packages.some((p) => p.id === HNI_REFINANCE_TCTD_PROMO_ID && !p.validTo);
  return !hasRegular || !hasNld || tctdOld;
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
  const tierLines = pkg.tiers.map((t) => {
    if (t.label?.trim()) {
      return `  • ${t.label.trim()}: ${formatRateVN(t.rate)}%/năm`;
    }
    const minTerm = formatMinTermLabel(t.minTermMonths, false);
    const cleanNote = (t.note || '').trim();
    const isRedundantNote =
      !cleanNote ||
      cleanNote.toLowerCase() === `cố định ${t.months} tháng đầu` ||
      cleanNote.toLowerCase() === `cố định 0${t.months} tháng đầu` ||
      cleanNote.toLowerCase() === `${t.months} tháng đầu`;
    const details = [minTerm, !isRedundantNote ? cleanNote : ''].filter(Boolean).join(' • ');
    return `  • Ưu đãi ${t.months} tháng đầu: ${formatRateVN(t.rate)}%/năm${details ? ` (${details})` : ''}`;
  });
  const floatText = pkg.floatFormula?.trim() ? ` (${pkg.floatFormula.trim()})` : '';
  return [
    `Em gửi mình thông tin gói lãi suất ưu đãi tại Agribank để tham khảo nhé:`,
    `⭐ *${pkg.name}*`,
    ...tierLines,
    `- Sau thời gian ưu đãi (dự kiến): ${formatRateVN(pkg.regularRate)}%/năm${floatText}`,
    pkg.prepaymentFee?.trim() ? `- Phí trả nợ trước hạn: ${pkg.prepaymentFee.trim()}` : '',
    pkg.conditions?.trim() ? `- Điều kiện áp dụng: ${pkg.conditions.trim()}` : '',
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
    purpose: 'MUA_NHA_DAT',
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

export const BANK_SCREEN_TSBD_BAO_LANH_ID = 'screen_TSBD_BAO_LANH';

export function createTsbdBaoLanhBankScreen(todayISO = '2026-12-24'): BankScreenItem {
  const ts = `${todayISO}T00:00:00.000Z`;
  return {
    id: BANK_SCREEN_TSBD_BAO_LANH_ID,
    code: 'TSBD',
    title: 'Cách nhập tài sản bảo lãnh (bên thứ 3)',
    category: 'TSBD',
    note: [
      '1. Nhập tài sản theo mã chủ tài sản, nhớ chọn phần tài sản bên thứ 3.',
      '2. Nhập xong thì search lên, chọn phần "Người vay" → nhập mã người vay → Chấp nhận.',
      '3. Xong search lại theo mã chủ tài sản: không hiện lên là được.',
      '4. Search lại theo mã người vay rồi vào Đánh giá.',
    ].join('\n'),
    pinned: true,
    createdAt: ts,
    updatedAt: ts,
  };
}

export function createDefaultBankScreens(todayISO = '2026-12-24'): BankScreenItem[] {
  const ts = `${todayISO}T00:00:00.000Z`;
  return [
    {
      id: 'screen_DPCB20',
      code: 'DPCB20',
      title: 'Tất toán thấu chi',
      category: 'Thấu chi',
      note: '',
      pinned: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'screen_DPTP06',
      code: 'DPTP06',
      title: 'In lại chứng từ tất toán thấu chi',
      category: 'Chứng từ / In ấn',
      note: '',
      pinned: true,
      createdAt: ts,
      updatedAt: ts,
    },
    createTsbdBaoLanhBankScreen(todayISO),
  ];
}

export function migrateBankScreens(
  existing: BankScreenItem[] | undefined,
  todayISO = '2026-12-24'
): { screens: BankScreenItem[]; changed: boolean } {
  if (!existing || existing.length === 0) {
    return { screens: createDefaultBankScreens(todayISO), changed: true };
  }
  if (existing.some((s) => s.id === BANK_SCREEN_TSBD_BAO_LANH_ID)) {
    return { screens: existing, changed: false };
  }
  return {
    screens: [...existing, createTsbdBaoLanhBankScreen(todayISO)],
    changed: true,
  };
}
