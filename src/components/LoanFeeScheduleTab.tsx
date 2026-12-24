import { useState } from 'react';
import { Check, Copy, FileText, Lock } from 'lucide-react';

interface LoanFeeScheduleTabProps {
  onToast: (msg: string) => void;
}

export function buildLoanFeeZaloText(): string {
  return [
    'Em gửi mình thông tin Biểu phí dịch vụ cho vay Khách hàng Cá nhân tại Agribank để tham khảo nhé:',
    '',
    '1. Phí trả nợ trước hạn (áp dụng khi tất toán khoản vay):',
    '• Trả ngay trong ngày giải ngân: 0,5% (tối thiểu 1.000.000đ)',
    '• Vay ngắn hạn:',
    '  - Thời gian vay thực tế > 70% thời gian vay theo hợp đồng: Miễn phí',
    '  - Thời gian vay thực tế ≤ 70% thời gian vay theo hợp đồng: 0,5% – 1% (tối thiểu 500.000đ)',
    '• Vay trung, dài hạn:',
    '  - Năm đầu tiên: 2% – 4% (tối thiểu 1.000.000đ)',
    '  - Năm thứ 2: 1,5% – 3% (tối thiểu 1.000.000đ)',
    '  - Từ năm thứ 3 trở đi: 1% – 2% (tối thiểu 1.000.000đ)',
    '',
    '2. Các trường hợp được miễn phí trả nợ trước hạn:',
    '• Vay bảo đảm bằng giấy tờ có giá, sổ/thẻ tiết kiệm do Agribank phát hành',
    '• Cho vay theo hạn mức tín dụng, thấu chi tài khoản, thẻ tín dụng',
    '• Hộ sản xuất cá nhân thuộc 05 lĩnh vực ưu tiên',
    '• Trả trước đúng số tiền thỏa thuận cho 01 phân kỳ trong cho vay tiêu dùng',
    '• Khoản nợ cơ cấu thời hạn trả nợ hoặc trả trước theo yêu cầu của Agribank',
    '',
    '(Các loại phí liên quan đến hoạt động cho vay không thuộc đối tượng chịu thuế GTGT; mức phí cụ thể ghi trong Hợp đồng tín dụng).',
  ].join('\n');
}

const PREPAYMENT_ROWS = [
  {
    code: 'DP/LN P9/B9',
    label: 'Vay trả ngay trong ngày',
    fee: '0,5%',
    minFee: '1.000.000 VNĐ',
    note: 'Áp dụng cho khách hàng vay trả ngay trong ngày; vay trả sau 01 ngày trở lên tính theo biểu dưới.',
  },
  {
    code: 'LN/1I',
    label: 'Trả nợ trước hạn theo phân kỳ',
    fee: 'Theo quy định tại Chi nhánh',
    minFee: '—',
    note: 'Phân kỳ tiêu dùng nhiều kỳ hoặc dự án TDH có phân kỳ do GĐ CN loại I quy định.',
  },
  {
    code: 'Miễn phí',
    label: 'Ngắn hạn — thời gian vay thực tế > 70% thời gian vay theo HĐTD/GNN',
    fee: 'Miễn phí',
    minFee: '0đ',
    note: 'So sánh thời gian vay thực tế với thời hạn ghi trên HĐTD / Giấy nhận nợ.',
  },
  {
    code: 'LN/1A',
    label: 'Ngắn hạn — thời gian vay thực tế ≤ 70% thời gian vay theo HĐTD/GNN',
    fee: '0,5% – 1%',
    minFee: '500.000 VNĐ',
    note: 'Mức cụ thể thỏa thuận theo quy định Chi nhánh.',
  },
  {
    code: 'LN/1B',
    label: 'Trung, dài hạn — trả trước hạn trong năm đầu',
    fee: '2% – 4%',
    minFee: '1.000.000 VNĐ',
    note: 'Chỉ áp dụng khi khách hàng tất toán khoản vay (theo thỏa thuận trong HĐTD).',
  },
  {
    code: 'LN/1C',
    label: 'Trung, dài hạn — trả trước hạn trong năm thứ 2',
    fee: '1,5% – 3%',
    minFee: '1.000.000 VNĐ',
    note: 'Chỉ áp dụng khi khách hàng tất toán khoản vay.',
  },
  {
    code: 'LN/1D',
    label: 'Trung, dài hạn — trả trước hạn từ năm thứ 3 trở đi',
    fee: '1% – 2%',
    minFee: '1.000.000 VNĐ',
    note: 'Chỉ áp dụng khi khách hàng tất toán khoản vay.',
  },
];

const EXEMPT_CASES = [
  'Cho vay bảo đảm bằng giấy tờ có giá, thẻ tiết kiệm do Agribank phát hành.',
  'Cho vay theo hạn mức tín dụng.',
  'Thấu chi tài khoản.',
  'Cho vay thẻ tín dụng.',
  'Cho vay hộ sản xuất cá nhân thuộc 05 lĩnh vực ưu tiên (Khoản 2 Điều 13 TT 39/2016/TT-NHNN).',
  'Trả nợ trước hạn đúng số tiền thỏa thuận đối với 01 phân kỳ trong cho vay tiêu dùng.',
  'Các khoản nợ được cơ cấu thời hạn trả nợ.',
  'Agribank chủ động yêu cầu khách hàng trả nợ trước hạn hoặc theo yêu cầu của cơ quan thanh tra, kiểm tra, kiểm toán.',
];

const OTHER_FEES_ROWS = [
  {
    code: 'LN/A2',
    name: 'Phí trả cho hạn mức tín dụng dự phòng',
    fee: '0,1%',
    minFee: '500.000 VNĐ',
    note: 'Thu ngay khi ký kết hợp đồng HMTD dự phòng (kể cả khi không sử dụng).',
  },
  {
    code: 'LN/A7',
    name: 'Điều chỉnh tăng hạn mức tín dụng dự phòng',
    fee: '0,05%',
    minFee: '200.000 VNĐ',
    note: 'Trên phần hạn mức điều chỉnh tăng.',
  },
  {
    code: 'LN/A8',
    name: 'Gia hạn hạn mức tín dụng dự phòng',
    fee: '0,1%',
    minFee: '500.000 VNĐ',
    note: 'Khi thực hiện gia hạn HMTD dự phòng.',
  },
  {
    code: 'DP/LN M3/A3',
    name: 'Phí thu xếp cho vay hợp vốn',
    fee: '0,1% × Số tiền thu xếp',
    minFee: '1.000.000 VNĐ',
    note: 'Thu 01 lần vào ngày ký HĐTD / ngày giải ngân đầu tiên khi Agribank là đầu mối.',
  },
  {
    code: 'DP/LN M4/A4',
    name: 'Phí cam kết rút vốn',
    fee: '0,01% × Số tiền không rút theo cam kết',
    minFee: '500.000 VNĐ',
    note: 'Áp dụng cho phần vốn cam kết nhưng không thực hiện rút.',
  },
  {
    code: 'LN/1F',
    name: 'Phí hủy bỏ cam kết rút vốn',
    fee: '0,25% × Số tiền cam kết rút vốn',
    minFee: '1.000.000 VNĐ',
    note: 'Khi khách hàng hủy bỏ cam kết rút vốn.',
  },
];

export function LoanFeeScheduleTab({ onToast }: LoanFeeScheduleTabProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyZalo = async () => {
    try {
      await navigator.clipboard.writeText(buildLoanFeeZaloText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      onToast('Đã copy biểu phí trả nợ trước hạn gửi Zalo.');
    } catch {
      onToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  return (
    <div className="space-y-4">
      <section className="glass-surface-card rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#8B1D3B]">
            <FileText className="w-4 h-4 shrink-0" />
            <span>Biểu phí dịch vụ cho vay Khách hàng Cá nhân</span>
          </div>
          <div className="text-xs text-slate-600">
            Phụ lục I/BPKHCN kèm QĐ <b>2929/QĐ-NHNo-TCKT</b> (22/08/2024, từ 01/10/2024) — cập nhật
            theo QĐ <b>2803/QĐ-NHNo-TCKT</b> (25/09/2026). Không thuộc đối tượng chịu thuế GTGT.
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyZalo}
          className="shrink-0 px-3.5 py-2.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
          Copy Zalo biểu phí trả trước hạn
        </button>
      </section>

      {/* Khối 1: Phí trả nợ trước hạn */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">1. Phí trả nợ trước hạn</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3 font-bold">Mã phí (nội bộ)</th>
                <th className="py-2 pr-3 font-bold">Trường hợp</th>
                <th className="py-2 pr-3 font-bold">Mức phí</th>
                <th className="py-2 pr-3 font-bold">Tối thiểu</th>
                <th className="py-2 font-bold">Lưu ý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PREPAYMENT_ROWS.map((row) => (
                <tr key={row.label} className="align-top">
                  <td className="py-2.5 pr-3 font-mono text-[11px] font-bold text-amber-800 whitespace-nowrap">
                    {row.code}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.label}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-[#8B1D3B] whitespace-nowrap tabular-nums">
                    {row.fee}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-slate-700">
                    {row.minFee}
                  </td>
                  <td className="py-2.5 text-slate-600">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Khối 2: Các trường hợp miễn phí */}
      <section className="bg-emerald-50/80 rounded-3xl border border-emerald-200 p-4 space-y-2">
        <div className="text-xs font-extrabold uppercase text-emerald-900">
          2. Các trường hợp KHÔNG thu phí trả nợ trước hạn (Ghi chú 3b)
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-emerald-950 list-disc pl-4">
          {EXEMPT_CASES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {/* Khối 3: Các phí dịch vụ cho vay khác */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">
          3. Các loại phí dịch vụ cho vay khác
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3 font-bold">Mã phí (nội bộ)</th>
                <th className="py-2 pr-3 font-bold">Danh mục dịch vụ</th>
                <th className="py-2 pr-3 font-bold">Mức phí</th>
                <th className="py-2 pr-3 font-bold">Tối thiểu</th>
                <th className="py-2 font-bold">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OTHER_FEES_ROWS.map((row) => (
                <tr key={row.code} className="align-top">
                  <td className="py-2.5 pr-3 font-mono text-[11px] font-bold text-amber-800 whitespace-nowrap">
                    {row.code}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{row.name}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-[#8B1D3B] whitespace-nowrap tabular-nums">
                    {row.fee}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-slate-700">
                    {row.minFee}
                  </td>
                  <td className="py-2.5 text-slate-600">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-amber-50/90 border border-dashed border-amber-300 rounded-2xl p-3 text-xs text-amber-950 space-y-1">
          <div className="flex items-center gap-1.5 font-extrabold text-[11px] uppercase text-amber-900">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Lưu ý nghiệp vụ CBTD</span>
          </div>
          <div>
            • Tính phí theo Điều 12 Quy định <b>2268/QyĐ-NHNo-TD</b> (19/09/2023) và sửa đổi, bổ sung.
          </div>
          <div>
            • Phí liên quan hoạt động cho vay không chịu thuế GTGT (TT 219/2013/TT-BTC, NĐ
            209/2013/NĐ-CP).
          </div>
          <div>
            • Mọi loại phí phải thỏa thuận với khách hàng trước khi ký kết và ghi rõ trong Hợp đồng
            tín dụng.
          </div>
        </div>
      </section>
    </div>
  );
}
