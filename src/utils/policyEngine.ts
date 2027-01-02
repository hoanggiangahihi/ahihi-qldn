import type {
  CollateralLtvRule,
  CollateralTypeKey,
  ContextualNoteItem,
  PolicyCategory,
  PolicyRuleItem,
  SituationFilterInput,
  SituationMatchResult,
} from '../types/policy';

export const POLICY_CATEGORY_LABELS: Record<PolicyCategory, string> = {
  TSBD: 'Tài sản bảo đảm (TSBĐ)',
  CHO_VAY_THONG_THUONG: 'Cho vay thông thường',
  CHO_VAY_CAM_CO: 'Cho vay cầm cố GTCG / STK',
  CHO_VAY_NOXH: 'Cho vay mua Nhà ở xã hội',
  CHO_VAY_TRA_NO_TCTD_KHAC: 'Cho vay trả nợ trước hạn TCTD khác',
  CHO_VAY_TIN_CHAP: 'Cho vay tín chấp (không TSBĐ)',
  CHO_VAY_THAU_CHI: 'Cho vay thấu chi',
  FTP_LAI_SUAT: 'FTP, Lãi suất & Lợi nhuận',
};

export const LOAN_CATEGORY_OPTIONS: PolicyCategory[] = [
  'CHO_VAY_THONG_THUONG',
  'CHO_VAY_CAM_CO',
  'CHO_VAY_NOXH',
  'CHO_VAY_TRA_NO_TCTD_KHAC',
  'CHO_VAY_TIN_CHAP',
  'CHO_VAY_THAU_CHI',
];

export const COLLATERAL_TYPE_LABELS: Record<CollateralTypeKey, string> = {
  BDS: 'Bất động sản (QSDĐ / Nhà ở)',
  SO_TIET_KIEM: 'Sổ tiết kiệm / GTCG / Tiền gửi',
  O_TO: 'Ô tô / Phương tiện vận tải',
  MAY_MOC: 'Máy móc, thiết bị / Hàng hóa',
  KHONG_TSBD: 'Không có TSBĐ (Tín chấp)',
  KHAC: 'Tài sản bảo đảm khác',
};

export function createDefaultCollateralLtvRules(): CollateralLtvRule[] {
  return [
    {
      id: 'ltv_qsd_dat_bang_gia',
      collateralType: 'BDS',
      label: 'QSDĐ định giá theo bảng giá đất UBND cấp tỉnh',
      maxLtvPercent: 100,
      valuationCycleMonths: 12,
      docRef: 'Khoản 1 Điều 10 VBHN 2339/VBHN-NHNo-TD (25/02/2025)',
      note: 'Tối đa 100% giá trị TSBĐ nếu xác định theo bảng giá đất UBND cấp tỉnh.',
    },
    {
      id: 'ltv_bds_thi_truong',
      collateralType: 'BDS',
      label: 'QSDĐ (theo giá thị trường / ngoài bảng giá đất)',
      maxLtvPercent: 85,
      valuationCycleMonths: 12,
      docRef: 'Khoản 1 Điều 6 VBHN 2338/VBHN-NHNo-TD & Khoản 2 Điều 10 VBHN 2339/VBHN-NHNo-TD',
      note: 'Mức cấp tín dụng tối đa 85% giá trị QSDĐ. Nhà ở/công trình trên đất thuộc mục BĐS khác tối đa 75%; TSGLVĐ chưa có GCN (K2 Đ10 NĐ 21) tối đa 50%.',
    },
    {
      id: 'ltv_stk_vnd',
      collateralType: 'SO_TIET_KIEM',
      label: 'Sổ tiết kiệm / GTCG / Số dư tiền gửi VND (≤ 1 năm)',
      maxLtvPercent: 100,
      docRef: 'Điểm a Khoản 3 Điều 10 VBHN 2339/VBHN-NHNo-TD',
      note: 'Tối đa = Gốc (mệnh giá) + Lãi còn hưởng - Thuế/phí - Lãi vay & phí phát sinh trong kỳ. Trên 1 năm tối đa 90% mệnh giá (VND) / 80% (ngoại tệ).',
    },
    {
      id: 'ltv_o_to',
      collateralType: 'O_TO',
      label: 'Ô tô / Phương tiện vận tải (TSBĐ khác)',
      maxLtvPercent: 75,
      valuationCycleMonths: 12,
      docRef: 'Khoản 5 Điều 10 VBHN 2339/VBHN-NHNo-TD & Khoản 4 Điều 6 VBHN 2338/VBHN-NHNo-TD',
      note: 'Mức cấp tín dụng tối đa 75% giá trị TSBĐ. Lưu ý mua bảo hiểm vật chất bắt buộc theo Phụ lục 03/PL/BHTS.',
    },
    {
      id: 'ltv_may_moc',
      collateralType: 'MAY_MOC',
      label: 'Máy móc, thiết bị / Hàng hóa luân chuyển',
      maxLtvPercent: 75,
      valuationCycleMonths: 12,
      docRef: 'Khoản 5 Điều 10 VBHN 2339/VBHN-NHNo-TD',
      note: 'Tối đa 75% giá trị TSBĐ; riêng cổ phiếu/CCQ niêm yết tối đa 50%; cây hằng năm/lâu năm/rừng trồng SX tối đa 50%.',
    },
    {
      id: 'ltv_khong_tsbd',
      collateralType: 'KHONG_TSBD',
      label: 'Cho vay không có TSBĐ (Tín chấp)',
      maxLtvPercent: 0,
      docRef: 'Quy định sản phẩm cho vay tín chấp từng thời kỳ',
      note: 'Không áp dụng LTV; hạn mức căn cứ thu nhập ròng, XHTD nội bộ và quy định từng gói tín chấp.',
    },
    {
      id: 'ltv_khac',
      collateralType: 'KHAC',
      label: 'Tài sản bảo đảm khác',
      maxLtvPercent: 75,
      valuationCycleMonths: 12,
      docRef: 'Khoản 5 Điều 10 VBHN 2339/VBHN-NHNo-TD',
      note: 'Tối đa 75% giá trị TSBĐ (trừ trường hợp Tổng Giám đốc/HĐTV phê duyệt cơ chế riêng tối đa không quá 100%).',
    },
  ];
}

export function resolveLtvRuleForCollateral(
  ltvRules: CollateralLtvRule[],
  collateralType: CollateralTypeKey
): CollateralLtvRule | null {
  if (collateralType === 'BDS') {
    return (
      ltvRules.find((r) => r.id === 'ltv_bds_thi_truong') ||
      ltvRules.find((r) => r.collateralType === 'BDS') ||
      null
    );
  }
  return ltvRules.find((r) => r.collateralType === collateralType) || null;
}

export function createDefaultPolicyRules(todayISO: string): PolicyRuleItem[] {
  const now = new Date().toISOString();
  return [
    // --- NHÓM TSBĐ (Dữ liệu hợp nhất thật từ VBHN 2338, 2339, CV 15266) ---
    {
      id: 'policy_tsbd_ltv_vbhn',
      category: 'TSBD',
      title: 'Tỷ lệ cấp tín dụng tối đa trên giá trị TSBĐ (LTV)',
      docRef: 'Điều 10 VBHN 2339/VBHN-NHNo-TD & Điều 6 VBHN 2338/VBHN-NHNo-TD (25/02/2025)',
      effectiveDate: '2025-01-01',
      replacesDocRef: 'Hợp nhất Quy chế 879 + 1551 (hiệu lực 01/01/2025) & Quy định 2929 + 3838 (hiệu lực 15/11/2024)',
      status: 'ACTIVE',
      summary:
        'Quy định trần tỷ lệ cấp tín dụng tối đa so với giá trị TSBĐ làm cơ sở xác định dư nợ có bảo đảm khi phê duyệt khoản vay.',
      keyNumbers: [
        '• QSDĐ theo bảng giá đất UBND tỉnh: tối đa 100%',
        '• QSDĐ (giá thị trường): tối đa 85%',
        '• Nhà ở/BĐS khác (ngoài QSDĐ 85%): tối đa 75%',
        '• TSGLVĐ chưa có GCN (K2 Đ10 NĐ 21) / Cây lâu năm, rừng trồng SX: tối đa 50%',
        '• Sổ TK/GTCG tại Agribank, NHTM (còn hạn ≤ 1 năm): VND tối đa 100% (Gốc + lãi - thuế/phí - lãi vay); Ngoại tệ tối đa 90%',
        '• Sổ TK/GTCG còn hạn > 1 năm: VND tối đa 90% mệnh giá; Ngoại tệ tối đa 80% mệnh giá',
        '• Cổ phiếu/CCQ niêm yết: tối đa 50% • TSBĐ khác (ô tô, máy móc...): tối đa 75%',
      ].join('\n'),
      conditions:
        'Tổng Giám đốc có thể quy định mức thấp hơn tùy thời kỳ hoặc phê duyệt cao hơn cho khoản vay/chương trình cụ thể nhưng tối đa không quá 100% giá trị TSBĐ.',
      exclusions:
        'Các tài sản thuộc Phụ lục 01/PL/DMTS không nhận làm TSBĐ chính thức (một số loại tại Mục II chỉ có thể xem xét nhận làm TSBĐ bổ sung).',
      internalNote:
        'Khi thẩm định nhà + đất: tách phần QSDĐ (tối đa 85%) và công trình trên đất (tối đa 75%) hoặc áp theo mức an toàn của Chi nhánh. Kiểm tra kỹ nguồn gốc TSGLVĐ chưa có GCN (tối đa 50%).',
      collateralTypes: ['BDS', 'SO_TIET_KIEM', 'O_TO', 'MAY_MOC', 'KHAC'],
      updatedAt: now,
    },
    {
      id: 'policy_tsbd_dinh_gia_bao_hiem',
      category: 'TSBD',
      title: 'Xác định giá trị TSBĐ, mua bảo hiểm & biến động TSBĐ',
      docRef: 'Điều 11–13 VBHN 2339/VBHN-NHNo-TD & Điều 4 VBHN 2338/VBHN-NHNo-TD',
      effectiveDate: '2024-11-15',
      replacesDocRef: 'Hợp nhất 2929/QyĐ-NHNo-TD & 3838/QyĐ-NHNo-TD',
      status: 'ACTIVE',
      summary:
        'Ưu tiên định giá theo giá thị trường kết hợp Bảng giá đất của Agribank/UBND hoặc chứng thư thẩm định giá độc lập; bắt buộc mua bảo hiểm TSBĐ với tài sản thuộc Phụ lục 03/PL/BHTS.',
      keyNumbers: [
        '• Số tiền bảo hiểm tối thiểu: bằng phạm vi nghĩa vụ được bảo đảm (hoặc bằng giá trị TSBĐ nếu giá trị TSBĐ nhỏ hơn)',
        '• Thụ hưởng bảo hiểm: Agribank là người thụ hưởng thứ nhất (Khoản 3 Điều 4 VBHN 2338)',
        '• Định giá lại định kỳ: theo dõi 12 tháng/lần (đồng bộ Mục 5 Việc sau cho vay)',
      ].join('\n'),
      conditions:
        'Trường hợp bên thế chấp/bên thứ ba đầu tư làm tăng giá trị hoặc chia tách/hợp nhất TSBĐ phải có sự đồng ý của Agribank và ký văn bản SĐBS HĐBĐ + ĐKBPBĐ.',
      exclusions:
        'Nếu bên thế chấp không duy trì bảo hiểm đúng hạn, Agribank có quyền (nhưng không có nghĩa vụ) trích tài khoản để mua bảo hiểm thay.',
      internalNote:
        'Tiền bồi thường bảo hiểm trả bằng tiền mặt được dùng thu nợ hoặc thỏa thuận dùng sửa chữa khôi phục TSBĐ (Agribank giám sát giải ngân sửa chữa).',
      collateralTypes: ['BDS', 'O_TO', 'MAY_MOC', 'KHAC'],
      updatedAt: now,
    },
    {
      id: 'policy_tsbd_thu_giu_15266',
      category: 'TSBD',
      title: 'Điều khoản quyền thu giữ TSBĐ & hiệu lực HĐBĐ (Luật TCTD SĐBS)',
      docRef: 'Công văn 15266/NHNo-TD ngày 15/10/2025 (triển khai Điều 198a)',
      effectiveDate: '2025-10-15',
      replacesDocRef: 'Sửa đổi nội dung mẫu HĐBĐ ban hành kèm 2929/QyĐ-NHNo-TD',
      status: 'ACTIVE',
      summary:
        'Cập nhật điều khoản quyền thu giữ TSBĐ khi khoản nợ trở thành nợ xấu và sửa mốc hiệu lực của các mẫu HĐBĐ (01, 01a, 02, 02a, 03–08, 10, 11, 13, 26).',
      keyNumbers: [
        '• Hiệu lực HĐBĐ: kể từ thời điểm công chứng/chứng thực đến khi xóa đăng ký biện pháp bảo đảm',
        '• Điều kiện thu giữ: khoản nợ được bảo đảm là nợ xấu theo Điều 195 Luật TCTD',
      ].join('\n'),
      conditions:
        'Rà soát hợp đồng bảo đảm cũ (kể cả nợ xấu, nợ đã XLRR) để ký SĐBS bổ sung quyền thu giữ TSBĐ theo đúng mẫu tại Mục I.2 CV 15266.',
      exclusions:
        'Chờ Nghị định hướng dẫn điểm d Khoản 2 Điều 198a và quy trình nội bộ Agribank trước khi tổ chức thu giữ thực tế.',
      internalNote:
        'Khi soạn HĐTC mới hoặc SĐBS HĐTC cũ, kiểm tra kỹ câu chữ hiệu lực "kể từ thời điểm công chứng/chứng thực" thay cho "kể từ thời điểm ĐKBPBĐ".',
      collateralTypes: ['BDS', 'O_TO', 'MAY_MOC', 'KHAC'],
      updatedAt: now,
    },

    // --- NHÓM FTP & LÃI SUẤT (Dữ liệu thật từ CV 21043) ---
    {
      id: 'policy_ftp_phat_21043',
      category: 'FTP_LAI_SUAT',
      title: 'Cảnh báo phạt FTP bán bổ sung khi quên khai báo kỳ định lại lãi suất',
      docRef: 'Công văn 21043/NHNo-ALCO ngày 27/11/2026',
      effectiveDate: '2026-11-27',
      replacesDocRef: 'Tiếp tục thực hiện theo CV 20059/NHNo-ALCO (19/12/2025), 8765/NHNo-ALCO, 13012/NHNo-ALCO',
      status: 'ACTIVE',
      summary:
        'Trụ sở chính hạch toán thu phí FTP bán bổ sung đối với các khoản dư nợ không khai báo/cập nhật đầy đủ kỳ định lại lãi suất trên hệ thống IPCAS.',
      keyNumbers: [
        '• Nguy cơ: Bị truy thu/thu phí FTP bán bổ sung lũy kế theo từng kỳ tháng nếu không khắc phục trên IPCAS',
      ].join('\n'),
      conditions:
        'Ngay khi giải ngân hoặc điều chỉnh khoản vay, CBTD & bộ phận chuyên môn phải khai báo đầy đủ kỳ định lại lãi suất trên IPCAS theo Quy định 3123/QyĐ-NHNo-ALCO.',
      exclusions: 'Áp dụng cho cả dư nợ VND và ngoại tệ phát sinh thiếu thông tin kỳ định lại LS.',
      internalNote:
        'Khi tính FTP & NIM ở Tab 4 (Nút 6): kỳ hạn định lại LS càng dài thì FTP bán càng cao; nếu chào LS sát sàn phải bù lợi nhuận bằng CASA, ABIC hoặc phí trả nợ trước hạn, và tuyệt đối không quên nhập kỳ định lại LS trên IPCAS.',
      updatedAt: now,
    },

    // --- 5 KHUNG MẪU QUY ĐỊNH CHO VAY (Để người dùng nạp văn bản quy chế dần) ---
    {
      id: 'tpl_cho_vay_thong_thuong',
      category: 'CHO_VAY_THONG_THUONG',
      title: '[Khung mẫu] Quy định Cho vay thông thường (SXKD & Tiêu dùng có TSBĐ)',
      docRef: 'Chờ nạp số hiệu Quy chế/Quy định cho vay hiện hành',
      effectiveDate: todayISO,
      status: 'DRAFT_TEMPLATE',
      summary:
        'Khung chuẩn để hợp nhất quy định cho vay thông thường (nhu cầu vốn, vốn đối ứng tối thiểu, thời hạn, mục đích hợp pháp, thẩm quyền phê duyệt).',
      keyNumbers: [
        '• Vốn tự có tham gia tối thiểu: 20%–30% tổng nhu cầu vốn (cập nhật theo văn bản cụ thể)',
        '• LTV TSBĐ: áp dụng theo VBHN 2339/2338 (QSDĐ 85%, BĐS khác 75%)',
      ].join('\n'),
      conditions:
        'Khách hàng có năng lực pháp luật dân sự, mục đích vay hợp pháp, phương án khả thi, nguồn trả nợ ổn định và đáp ứng điều kiện bảo đảm tiền vay.',
      exclusions: 'Các nhu cầu vốn bị cấm cấp tín dụng theo Điều 102 Luật TCTD và Thông tư 39/2016/TT-NHNN (sửa đổi).',
      internalNote:
        'Nút 8 -> Bấm "Sửa" thẻ này để dán điều khoản cụ thể khi Bạn nạp văn bản Quy chế/Quy định cho vay thông thường vào.',
      collateralTypes: ['BDS', 'O_TO', 'MAY_MOC', 'KHAC'],
      updatedAt: now,
    },
    {
      id: 'tpl_cho_vay_cam_co',
      category: 'CHO_VAY_CAM_CO',
      title: '[Khung mẫu] Quy định Cho vay cầm cố Sổ tiết kiệm / Giấy tờ có giá',
      docRef: 'Điều 10 Khoản 3 VBHN 2339/VBHN-NHNo-TD + Quy định cầm cố GTCG',
      effectiveDate: todayISO,
      status: 'DRAFT_TEMPLATE',
      summary:
        'Cho vay nhanh bảo đảm bằng sổ tiết kiệm, chứng chỉ tiền gửi, kỳ phiếu, trái phiếu Chính phủ do Agribank hoặc TCTD khác phát hành.',
      keyNumbers: [
        '• STK/GTCG VND ≤ 1 năm: tối đa 100% (Gốc + lãi còn hưởng - thuế/phí - lãi vay)',
        '• STK/GTCG VND > 1 năm: tối đa 90% mệnh giá • Ngoại tệ: 90% (≤ 1 năm) / 80% (> 1 năm)',
        '• Thời hạn vay: không vượt quá thời hạn còn lại của STK/GTCG (nếu áp dụng)',
      ].join('\n'),
      conditions:
        'STK/GTCG hợp lệ, không tranh chấp, không bị phong tỏa; thực hiện phong tỏa số dư trên hệ thống và ký hợp đồng cầm cố.',
      exclusions: 'GTCG không được phép chuyển nhượng hoặc đang dùng bảo đảm cho nghĩa vụ khác.',
      internalNote:
        'Kiểm tra chênh lệch lãi suất tiền gửi + biên tối thiểu theo thông báo lãi suất cầm cố từng thời kỳ để đảm bảo NIM dương.',
      collateralTypes: ['SO_TIET_KIEM'],
      updatedAt: now,
    },
    {
      id: 'policy_noxh_llvt_nq33',
      category: 'CHO_VAY_NOXH',
      title: 'Cho vay Nhà ở xã hội & Nhà ở cho Lực lượng vũ trang (NQ 33/NQ-CP)',
      docRef: 'CV 16354/NHNo-TD, CV 16445/NHNo-ALCO & CV 1735/NHNo.HNI-KH&QLRR (22/09/2026)',
      effectiveDate: '2026-09-22',
      replacesDocRef: 'Thay thế CV 10939/NHNo-ALCO & CV 1176/NHNo.HNI-KH&QLRR (29/06/2026)',
      status: 'ACTIVE',
      summary:
        'Chương trình quy mô 30.000 tỷ đồng (giải ngân đến hết 31/12/2030) cho Người mua nhà tại dự án NOXH, nhà ở cho LLVT nhân dân, dự án cải tạo chung cư cũ và Chủ đầu tư dự án.',
      keyNumbers: [
        '• Lãi suất ưu đãi (01/07/2026 – 31/12/2026): Người mua nhà 6,5%/năm • Chủ đầu tư 7,0%/năm',
        '• Thời gian ưu đãi LS: 5 năm từ ngày giải ngân (Người mua nhà) • 3 năm (Chủ đầu tư)',
        '• Mức cho vay tối đa: theo quy định hiện hành; nếu Người mua nhà có TSBĐ bổ sung thì tối đa 85% tổng mức đầu tư phương án',
        '• Sau ưu đãi: áp dụng LS cho vay thông thường theo quy định hiện hành tại thời điểm thỏa thuận',
      ].join('\n'),
      conditions:
        'Người mua nhà phải có HĐMB nhà ở xã hội / nhà ở LLVT / nhà tái định cư hợp lệ; mỗi Người mua nhà chỉ được vay 01 lần mua 01 căn hộ (mỗi dự án CĐT chỉ vay 01 lần). Được phép cho vay ngoài địa bàn đối với Người mua nhà.',
      exclusions:
        'Chi nhánh phải kiểm tra đúng đối tượng theo Luật Nhà ở & hướng dẫn Bộ Xây dựng (CV 411/BXD-QLN); Trụ sở chính sẽ thu hồi toàn bộ phí hỗ trợ nếu giải ngân sai đối tượng/nội dung.',
      internalNote:
        'Trụ sở chính hỗ trợ FTP để chi nhánh đạt NIM.DN tối thiểu 1,5%/năm (nếu LS cho vay - FTP bán thông thường >= NIM.DN tối thiểu thì áp dụng giá bán vốn thông thường). Báo cáo Phụ lục 01a/01b trước ngày 05 hàng tháng.',
      collateralTypes: ['BDS'],
      updatedAt: now,
    },
    {
      id: 'policy_thau_chi_4468',
      category: 'CHO_VAY_THAU_CHI',
      title: 'Cho vay theo Hạn mức thấu chi (Hợp nhất QĐ 1499 & SĐBS 4468)',
      docRef:
        'Quy định 1499/QyĐ-NHNo-TD (23/06/2023, HL 15/08/2023), SĐBS 4468/QyĐ-NHNo-TD (31/12/2024, HL 15/01/2025) & Mục III CV 15266/NHNo-TD',
      effectiveDate: '2025-01-15',
      replacesDocRef:
        'Hợp nhất toàn văn 1499 (giữ nguyên Điều 1–6, 8–10, 12–22, 24–25 & PL 02, 03/TC) + 4468 (sửa Điều 7, 11, 23.1 & thay PL 01, 04, 05, 06/TC)',
      status: 'ACTIVE',
      summary:
        'Cấp hạn mức thấu chi bằng VND trên 01 tài khoản thanh toán duy nhất (tự động hoàn hạn mức khi có giao dịch CÓ; không được rút tiền mặt dưới bất kỳ hình thức nào) để thanh toán chi phí SXKD, dịch vụ, đời sống hợp pháp cho 6 nhóm đối tượng (PL 01/TC đến PL 06/TC).',
      keyNumbers: [
        '• Thời hạn duy trì HM: tối đa 12 tháng (không quá thời hạn còn lại của GTCG/HMTD ngắn hạn); hết hạn phải trả hết nợ (số dư TK không âm)',
        '• Lãi suất quá hạn thấu chi: 150% lãi suất cho vay thấu chi trong hạn',
        '• PL 01/TC — Tín chấp từ lương (4468): NLĐ Agribank (HĐ KXDTH hoặc HĐ có TH + công tác ≥1 năm) ≤ 12T lương (tối đa 1 tỷ) • CBCCVC ĐV hợp tác ≤ 12T (tối đa 500 tr) • Trả lương qua Agribank ≤ 12T (tối đa 200 tr) • Công nhân KCN/KCX ≤ 6T (tối đa 20 tr) • Hưu trí ≤ 6T (tối đa 30 tr) • Đối tượng khác theo CT của TGĐ ≤ 12T (tối đa 1 tỷ)',
        '• PL 02/TC — Cá nhân/HGĐ vay theo hạn mức (1499, gồm vay quy mô nhỏ & vay không TSBĐ theo CS Chính phủ): tối đa 100 triệu đồng, nằm trong tổng HM cho vay cá nhân',
        '• PL 03/TC — HKD có ĐKKD, chủ trang trại (1499): tối đa 1 tỷ đồng; đồng thời ≤ 30% HM cho vay và ≤ 20% doanh số chuyển tiền vào TKTT tại Agribank 12 tháng liền kề (đang vay HM & quan hệ vay/TK ≥ 2 năm)',
        '• PL 04/TC — Cầm cố Trái phiếu Agribank / Tiền gửi có kỳ hạn tại Agribank (4468): Cá nhân/DNTN tối đa 5 tỷ • Pháp nhân tối đa 20 tỷ (Trái phiếu 90% mệnh giá; VND ≤12T 100% Gốc+Lãi-Thuế/Phí-Lãi vay; VND >12T 90%; USD ≤12T 85%; USD >12T 80%)',
        '• PL 05/TC — Thế chấp QSDĐ ở, nhà ở (4468, đã bỏ giới hạn đô thị): Cá nhân/chủ DNTN tối đa 5 tỷ • Pháp nhân tối đa 10 tỷ • Không vượt 50% giá trị TSBĐ (XHTD A1–A8; phần giá trị TSBĐ còn lại được bảo đảm cho nghĩa vụ khác)',
        '• PL 06/TC — Pháp nhân (4468): tối đa 10 tỷ đồng; đồng thời ≤ 20% tổng HM vay ngắn hạn và ≤ 30% doanh số chuyển tiền vào TKTT 12 tháng liền kề (trừ tiền tự chuyển từ TK khác của KH). ĐK: hoạt động ≥ 2 năm, quan hệ tại Agribank ≥ 1 năm, XHTD A1–A8, đang vay HM SXKD',
      ].join('\n'),
      conditions:
        'Điều kiện chung (Điều 6 QĐ 1499): (1) Đáp ứng Quy chế cho vay; (2) Không có nợ nhóm 2 trở lên tại Agribank và TCTD khác tại thời điểm thẩm định/cấp HM (trừ PL 04/TC); (3) Cá nhân không quá 70 tuổi tại thời điểm cấp HM; (4) Có TKTT mở tại Agribank nơi cho vay; (5) Tự nguyện đăng ký dịch vụ thanh toán không dùng tiền mặt (SMS Banking, Agribank E-Mobile Banking...); (6) Đáp ứng ĐK từng Phụ lục. Được kết hợp nhiều đối tượng (Điều 7 QĐ 4468) nhưng tổng HM không vượt trần đối tượng cao nhất; nếu kết hợp PL 01 + đối tượng có TSBĐ phải hoàn thiện hồ sơ bảo đảm trước khi cấp.',
      exclusions:
        'Cấm rút tiền mặt từ HM thấu chi dưới mọi hình thức; cấm dùng cho nhu cầu vốn bị cấm. Tạm ngừng HM khi chuyển nợ nhóm 2 (Agribank/CIC, trừ PL 04/TC) hoặc vi phạm HĐ; Chấm dứt & thu hồi trước hạn (KH phải trả hết trong 30 ngày) khi chuyển nợ nhóm 3+, có kết luận thanh tra/kiểm toán, cung cấp thông tin sai sự thật hoặc vi phạm HĐ. Cấp vượt trần các Phụ lục phải trình Tổng Giám đốc (qua Ban TĐ&PDTD).',
      internalNote:
        'Lưu ý nghiệp vụ CBTD (1499 + 4468 + CV 15266): (1) Ưu tiên thanh toán trước cho nghĩa vụ thấu chi khi xử lý TSBĐ nếu KH có nhiều khoản vay (Đ8.2); (2) Khi đổi LS, LS mới áp cho toàn bộ dư nợ thấu chi từ thời điểm thông báo (Đ9.2); (3) Chứng từ giao dịch điện tử/chuyển khoản & số liệu hệ thống là bằng chứng nhận nợ (Đ14.2); (4) Chủ động giảm HM phải báo trước 03 ngày làm việc (Đ15.5); cấp lại HM cần PA sử dụng vốn trước ngày đến hạn ít nhất 10 ngày làm việc (Đ16.1); (5) Thứ tự thu nợ quá hạn: Gốc trước → Chi phí xử lý TSBĐ → Phí → Phạt → Lãi (Đ20.2); (6) Hồ sơ trùng nhau khi kết hợp nhiều đối tượng chỉ lấy 01 lần (Đ11.1); bổ sung điều khoản cơ cấu lại thời hạn trả nợ vào HĐ thấu chi theo Mục III CV 15266.',
      collateralTypes: ['KHONG_TSBD', 'SO_TIET_KIEM', 'BDS'],
      updatedAt: now,
    },
    {
      id: 'tpl_cho_vay_tra_no_tctd',
      category: 'CHO_VAY_TRA_NO_TCTD_KHAC',
      title: '[Khung mẫu] Quy định Cho vay trả nợ trước hạn tại TCTD khác',
      docRef: 'Thông tư 06/2023/TT-NHNN (sửa đổi TT 39) & Văn bản nội bộ Agribank',
      effectiveDate: todayISO,
      status: 'DRAFT_TEMPLATE',
      summary:
        'Cho vay để trả nợ khoản vay đang còn dư nợ tại TCTD khác phục vụ SXKD hoặc nhu cầu đời sống (mua nhà, tiêu dùng...).',
      keyNumbers: [
        '• Thời hạn vay mới: không vượt quá thời hạn còn lại của khoản vay tại TCTD cũ (hoặc theo quy định riêng từng thời kỳ)',
        '• Lãi suất ưu đãi: đối chiếu thêm thẻ gói "Trả nợ TCTD khác" tại Nút 6',
      ].join('\n'),
      conditions:
        'Khoản vay tại TCTD khác đang thuộc Nợ nhóm 1 (đủ tiêu chuẩn), có hợp đồng tín dụng + sao kê/xác nhận dư nợ gốc lãi còn lại, phương án giải ngân phong tỏa & giải chấp – thế chấp lại TSBĐ đúng quy trình.',
      exclusions: 'Không áp dụng cho khoản nợ đã cơ cấu lại thời hạn trả nợ hoặc đang có nợ nhóm 2–5 tại TCTD khác.',
      internalNote:
        'Chốt chặt quy trình: Thư cam kết tất toán/giải chấp của TCTD cũ hoặc phong tỏa tiền giải ngân, nhận bàn giao GCN gốc ngay khi tất toán để công chứng & ĐKBPBĐ sang Agribank.',
      collateralTypes: ['BDS', 'O_TO'],
      updatedAt: now,
    },
    {
      id: 'tpl_cho_vay_tin_chap',
      category: 'CHO_VAY_TIN_CHAP',
      title: '[Khung mẫu] Quy định Cho vay tín chấp (Không có TSBĐ)',
      docRef: 'Chờ nạp Quy định cho vay tiêu dùng / cán bộ công chức / NLĐ Agribank',
      effectiveDate: todayISO,
      status: 'DRAFT_TEMPLATE',
      summary:
        'Cấp tín dụng không có tài sản bảo đảm dựa trên uy tín, thu nhập chuyển khoản qua lương, xếp hạng tín dụng nội bộ hoặc đối tượng NLĐ Agribank/công chức viên chức.',
      keyNumbers: [
        '• Hạn mức tối đa: cập nhật theo bội số lương hoặc trần tuyệt đối của từng gói',
        '• Kiểm tra tỷ lệ DTI / hệ số trả nợ (DSR) an toàn tại Nút 1',
      ].join('\n'),
      conditions:
        'Khách hàng có nguồn thu nhập ổn định từ lương/phụ cấp (ưu tiên trả lương qua Agribank), lịch sử CIC tốt (không nợ chú ý/nợ xấu).',
      exclusions: 'Khách hàng thử việc, hợp đồng ngắn hạn không ổn định hoặc tổng nghĩa vụ trả nợ vượt trần DTI.',
      internalNote:
        'Chú ý phân biệt LS cho vay NLĐ Agribank vs. cho vay tiêu dùng trả lương bên ngoài; kiểm soát chặt rủi ro đạo đức và thu nhập thực nhận sau khấu trừ.',
      collateralTypes: ['KHONG_TSBD'],
      updatedAt: now,
    },
    {
      id: 'policy_luong_2027_giaokhoan',
      category: 'FTP_LAI_SUAT',
      title: 'Quy chế Tiền lương mới 2027 & Cơ chế Giao khoán (07 nhóm KPIs)',
      docRef: 'QC Tiền lương (28/12/2026), Slide Chuyển xếp (28/12 20h), Triển khai (29/12), Giao khoán (28/12 18h) & Công việc triển khai (22h15)',
      effectiveDate: '2027-01-01',
      status: 'ACTIVE',
      summary:
        'Hiệu lực 01/01/2027 (chuyển tiếp tối đa 03 tháng đến 31/03/2027). Lương = A1 (thâm niên + phụ cấp) + A2 (vị trí × K_vt × H_CV) + A3 (thù lao hiệu quả, quyết toán năm không chặn trần 1,0).',
      keyNumbers: [
        '• 07 nhóm KPIs (tổng 100%): (1) Nguồn vốn; (2) Dư nợ (*); (3) Chất lượng TD (*); (4) Doanh thu phí DV; (5) Thu nợ đã XLRR; (6) Tài chính; (7) Phát triển KH, SPDV',
        '• Đính chính 29/12/2026: PGD (tín dụng, QLN, KT cho vay, tư vấn/bán SPDV tại quầy) thuộc Nhóm 1 (Kvt QL 1,10; CMNV 1,0/1,15/1,20; trần Cấp 3: 60%); PGD lĩnh vực CMNV còn lại thuộc Nhóm 2 (Kvt QL 1,05; CMNV 1,0/1,10/1,15; trần Cấp 3: 40%); Nhóm 3 chỉ còn Phòng Tổng hợp còn lại',
        '• (*) Hạn mức tăng trưởng (VD Dư nợ): vượt giới hạn KHÔNG tính vượt KH, KHÔNG cộng H_C',
        '• (*) Mức tối đa rủi ro (VD Nợ xấu, nhóm 2, nhóm 5): cao hơn mức giao sẽ bị giảm điểm',
        '• Mốc triển khai: Chốt dữ liệu 31/12/2026 • Hiệu lực 01/01/2027 • Nộp CX-05 trước 31/01/2027 • CN I ban hành QC giao khoán chậm nhất 31/03/2027',
        '• Mốc đánh giá tháng: Trước ngày 05 chốt số liệu | Trước ngày 07 tự đánh giá | Trước ngày 10 trình HĐL',
        '• Tạm ứng A2: Lần 1 = A1 + tối đa 50% A2; A2_K (phép/lễ, đi học KĐ ×0,5) KHÔNG nhân H_CV',
        '• Thử việc: tối thiểu 85% (A1 + A2); CMNV K_vt = 1,0, chức danh/chức vụ giữ K_vt theo nhóm',
      ].join('\n'),
      conditions:
        'Điểm tháng: D_CV = D_KPI × T_KPI + D_CM × T_CM − D_TR; H_CV = min(D_CV/100; 1,0). Quyết toán A2 02 vòng (vòng 1 tối đa 1,0). Quyết toán A3 năm theo A2 × H_CVN (không chặn 1,0; năm 2027 HĐL có thể chọn A1+A2).',
      exclusions:
        'Không trừ trùng giữa D_CL/D_TD với D_TR (Điều 12). Thu hồi/giảm chỉ tiêu do chậm tiến độ không phải yếu tố khách quan (K5 Đ10). Cấp độ 3 không áp dụng đại trà cho vị trí tác nghiệp/hỗ trợ (Slide 40).',
      internalNote:
        'Tăng bậc A2: 2 năm XS liên tiếp / 3 năm (≥1 XS, còn lại ≥ Tốt) / 4 năm Tốt. Giảm 1 bậc A2 nếu năm trước KHTNV. Làm tròn 11 ngày không tính nâng bậc (<11 ngày bỏ qua, ≥11 ngày tính 1 tháng). Đổi vị trí tăng >70% chênh lệch 2 bậc liền kề reset mốc xét A2. Bảo lưu tối đa 12 tháng theo yêu cầu tổ chức (Điều 15). Chuyển xếp 2.2.c: bậc cuối V1 đủ ≥36/24T lên bậc cuối A1 mới, D lấy bậc liền kề thấp hơn (C=0). Theo dõi chi tiết tại Nút 9.',
      collateralTypes: ['KHONG_TSBD'],
      updatedAt: now,
    },
  ];
}

export function migratePolicyRules(
  existing: PolicyRuleItem[],
  todayISO: string
): { rules: PolicyRuleItem[]; changed: boolean } {
  const defaults = createDefaultPolicyRules(todayISO);
  const noxhDefault = defaults.find((d) => d.id === 'policy_noxh_llvt_nq33');
  const thauChiDefault = defaults.find((d) => d.id === 'policy_thau_chi_4468');
  const luong2027Default = defaults.find((d) => d.id === 'policy_luong_2027_giaokhoan');
  let changed = false;

  // Nâng cấp khung mẫu NOXH cũ (nếu người dùng chưa tự chuyển sang ACTIVE) thành bản thật NQ 33,
  // nâng cấp thẻ thấu chi 4468 cũ thành bản hợp nhất 1499 + 4468,
  // và nâng cấp thẻ lương 2027 cũ (chưa có đính chính 29/12/2026) lên bản mới nhất
  const upgraded = existing.map((item) => {
    if (
      item.id === 'tpl_cho_vay_noxh' &&
      item.status === 'DRAFT_TEMPLATE' &&
      noxhDefault
    ) {
      changed = true;
      return noxhDefault;
    }
    if (
      item.id === 'policy_thau_chi_4468' &&
      thauChiDefault &&
      ((item.replacesDocRef || '').includes('đang thiếu bản gốc 1499') ||
        (item.internalNote || '').includes('đang thiếu văn bản gốc 1499'))
    ) {
      changed = true;
      return thauChiDefault;
    }
    if (
      item.id === 'policy_luong_2027_giaokhoan' &&
      luong2027Default &&
      !(item.keyNumbers || '').includes('29/12/2026') &&
      !(item.docRef || '').includes('29/12')
    ) {
      changed = true;
      return luong2027Default;
    }
    return item;
  });

  const existingIds = new Set(upgraded.map((r) => r.id));
  const missing = defaults.filter((d) => !existingIds.has(d.id));
  if (missing.length > 0) {
    changed = true;
  }

  return {
    rules: changed ? [...upgraded, ...missing] : existing,
    changed,
  };
}

export function matchPoliciesForSituation(
  rules: PolicyRuleItem[],
  ltvRules: CollateralLtvRule[],
  input: SituationFilterInput
): SituationMatchResult {
  const collateralRule = resolveLtvRuleForCollateral(ltvRules, input.collateralType);
  const maxLoanByLtv =
    collateralRule && collateralRule.maxLtvPercent > 0 && input.collateralValue > 0
      ? Math.round((input.collateralValue * collateralRule.maxLtvPercent) / 100)
      : 0;

  const actualLtvPercent =
    input.collateralType !== 'KHONG_TSBD' && input.collateralValue > 0 && input.loanAmount > 0
      ? (input.loanAmount / input.collateralValue) * 100
      : null;

  const isOverLtv =
    input.collateralType !== 'KHONG_TSBD' &&
    collateralRule !== null &&
    collateralRule.maxLtvPercent > 0 &&
    actualLtvPercent !== null &&
    actualLtvPercent > collateralRule.maxLtvPercent + 0.01;

  const matchedRules = rules.filter((r) => {
    if (r.category === input.category) return true;
    if (r.category === 'TSBD' && input.collateralType !== 'KHONG_TSBD') {
      return !r.collateralTypes || r.collateralTypes.includes(input.collateralType);
    }
    return false;
  });

  const warnings: string[] = [];
  if (isOverLtv && collateralRule && actualLtvPercent !== null) {
    warnings.push(
      `Tỷ lệ vay/TSBĐ dự kiến (${actualLtvPercent.toFixed(1)}%) đang vượt trần ${collateralRule.maxLtvPercent}% theo ${collateralRule.docRef}.`
    );
  }
  if (input.category === 'CHO_VAY_CAM_CO' && input.collateralType !== 'SO_TIET_KIEM') {
    warnings.push('Cho vay cầm cố GTCG cần chọn TSBĐ là Sổ tiết kiệm / GTCG để áp đúng tỷ lệ.');
  }
  if (input.category === 'CHO_VAY_TIN_CHAP' && input.collateralType !== 'KHONG_TSBD') {
    warnings.push('Bạn đang chọn gói Tín chấp nhưng vẫn nhập TSBĐ — cân nhắc chuyển sang Cho vay thông thường để tối ưu lãi suất.');
  }
  if (input.category === 'CHO_VAY_TRA_NO_TCTD_KHAC') {
    warnings.push('Lưu ý kiểm tra điều kiện Nợ nhóm 1 tại TCTD cũ và phương án phong tỏa giải chấp – ĐKBPBĐ.');
  }
  if (input.category === 'CHO_VAY_THAU_CHI') {
    warnings.push(
      'Thấu chi (QĐ 1499/4468): Không được rút tiền mặt; KH cá nhân ≤ 70 tuổi; không nợ nhóm 2+ tại Agribank/CIC (trừ PL 04/TC cầm cố STK/Trái phiếu).'
    );
    if (input.collateralType === 'BDS' && actualLtvPercent !== null && actualLtvPercent > 50.01) {
      warnings.push(
        `Thấu chi thế chấp QSDĐ ở/nhà ở (PL 05/TC QĐ 4468): Hạn mức tối đa 50% giá trị TSBĐ (dự kiến hiện tại ${actualLtvPercent.toFixed(1)}%).`
      );
    }
  }

  return {
    matchedRules,
    collateralRule,
    maxLoanByLtv,
    actualLtvPercent,
    isOverLtv,
    warnings,
  };
}

export function getContextualPlannerNotes(
  rules: PolicyRuleItem[],
  ltvRules: CollateralLtvRule[],
  loanCategory: PolicyCategory,
  collateralType: CollateralTypeKey,
  loanAmount: number,
  collateralValue: number
): ContextualNoteItem[] {
  const notes: ContextualNoteItem[] = [];
  const ltvRule = resolveLtvRuleForCollateral(ltvRules, collateralType);

  if (collateralType !== 'KHONG_TSBD' && ltvRule) {
    const ltvPct =
      collateralValue > 0 && loanAmount > 0 ? (loanAmount / collateralValue) * 100 : null;
    if (ltvPct !== null && ltvPct > ltvRule.maxLtvPercent + 0.01) {
      notes.push({
        id: 'ctx_over_ltv',
        level: 'danger',
        title: `Vượt trần LTV ${ltvRule.maxLtvPercent}% (${ltvPct.toFixed(1)}%)`,
        detail: `Mức cấp tín dụng tối đa cho ${ltvRule.label} là ${ltvRule.maxLtvPercent}% giá trị TSBĐ. Cần giảm số tiền vay hoặc bổ sung TSBĐ (trừ trường hợp trình phê duyệt ngoại lệ tối đa 100%).`,
        docRef: ltvRule.docRef,
      });
    } else {
      notes.push({
        id: 'ctx_ltv_ok',
        level: 'info',
        title: `Trần LTV: tối đa ${ltvRule.maxLtvPercent}% (${ltvRule.label})`,
        detail: ltvRule.note,
        docRef: ltvRule.docRef,
      });
    }
  } else if (collateralType === 'KHONG_TSBD') {
    notes.push({
      id: 'ctx_unsecured',
      level: 'warn',
      title: 'Khoản vay không có TSBĐ (Tín chấp)',
      detail: 'Kiểm soát chặt thu nhập chuyển khoản, CIC không nợ xấu và tỷ lệ DTI sau ưu đãi.',
    });
  }

  const catRule = rules.find((r) => r.category === loanCategory);
  if (catRule) {
    notes.push({
      id: `ctx_cat_${catRule.id}`,
      level: catRule.status === 'ACTIVE' ? 'info' : 'warn',
      title: catRule.title,
      detail: catRule.internalNote || catRule.summary,
      docRef: catRule.docRef,
    });
  }

  if (collateralType !== 'KHONG_TSBD') {
    notes.push({
      id: 'ctx_15266_bh',
      level: 'info',
      title: 'HĐBĐ & Bảo hiểm TSBĐ',
      detail:
        'HĐTC mới cần đúng điều khoản quyền thu giữ TSBĐ (CV 15266/2025) & Agribank là người thụ hưởng bảo hiểm thứ nhất (K3 Đ4 VBHN 2338).',
      docRef: 'CV 15266/NHNo-TD & VBHN 2338/VBHN-NHNo-TD',
    });
  }

  return notes.slice(0, 4);
}

export function getContextualFtpNotes(
  rules: PolicyRuleItem[],
  offeredRate: number,
  ftpRate: number,
  nimPercent: number
): ContextualNoteItem[] {
  const notes: ContextualNoteItem[] = [];
  const ftpRule = rules.find((r) => r.id === 'policy_ftp_phat_21043');

  notes.push({
    id: 'ctx_ftp_21043',
    level: 'danger',
    title: 'Nhắc nhở bắt buộc: Khai báo kỳ định lại lãi suất trên IPCAS',
    detail:
      ftpRule?.internalNote ||
      'Tuyệt đối không quên khai báo kỳ định lại lãi suất trên IPCAS khi giải ngân/gia hạn để tránh bị Trụ sở chính thu phí FTP bán bổ sung lũy kế.',
    docRef: ftpRule?.docRef || 'CV 21043/NHNo-ALCO (27/11/2026)',
  });

  if (nimPercent < 0) {
    notes.push({
      id: 'ctx_nim_negative',
      level: 'danger',
      title: `Cảnh báo NIM âm (${nimPercent.toFixed(2)}%)`,
      detail: `Lãi suất chào (${offeredRate.toFixed(2)}%) đang thấp hơn tổng giá vốn FTP (${ftpRate.toFixed(2)}%) + chi phí. Cần nâng LS chào, rút ngắn kỳ định lại LS hoặc bù bằng bán chéo mạnh.`,
    });
  } else if (nimPercent < 1.0) {
    notes.push({
      id: 'ctx_nim_thin',
      level: 'warn',
      title: `Biên lợi nhuận mỏng (NIM ${nimPercent.toFixed(2)}%) — Gợi ý tối ưu`,
      detail:
        'Để giữ khách bằng lãi suất cạnh tranh mà vẫn đảm bảo lợi nhuận Chi nhánh: đề xuất khách duy trì số dư CASA, tham gia bảo hiểm khoản vay ABIC, hoặc chọn kỳ định lại LS ngắn (3–6 tháng) để giảm FTP bán.',
    });
  } else {
    notes.push({
      id: 'ctx_nim_good',
      level: 'info',
      title: `Biên lợi nhuận đạt ngưỡng tốt (NIM ${nimPercent.toFixed(2)}%)`,
      detail:
        'Có dư địa linh hoạt giảm nhẹ LS nếu khách hàng cam kết chuyển dòng tiền thanh toán/CASA hoặc mua bảo hiểm đi kèm.',
    });
  }

  return notes;
}
