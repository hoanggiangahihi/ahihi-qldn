import ExcelJS from 'exceljs';
import type { FinancialPlanInput, FinancialPlanResult } from '../types/planner';
import { buildRepaymentSchedule } from './loanCalculator';
import { formatRateVi, removeDiacritics } from './vn';
import { getPurposeLabel, isOverdraftPurpose } from './loanPurpose';

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

export function formatPlannerFilename(customerName: string, now: Date = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const safeName = customerName.trim()
    ? removeDiacritics(customerName)
        .replace(/[^a-z0-9]+/gi, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 24)
    : 'KhachHang';
  return `AHihi KeHoachTaiChinh - ${safeName} (${dd}-${mo}-${yyyy}).xlsx`;
}

export async function buildPlannerExcelBuffer(
  input: FinancialPlanInput,
  result: FinancialPlanResult,
  now: Date = new Date()
): Promise<{ buffer: ArrayBuffer; filename: string }> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AHihi QLDN';
  workbook.created = now;

  // === SHEET 1: KẾ HOẠCH TÀI CHÍNH ===
  const ws1 = workbook.addWorksheet('Ke Hoach Tai Chinh');
  ws1.mergeCells('A1:D1');
  const t1 = ws1.getCell('A1');
  t1.value = `KẾ HOẠCH TÀI CHÍNH DỰ KIẾN${input.customerName ? ` — ${input.customerName.toUpperCase()}` : ''}`;
  t1.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
  ws1.getRow(1).height = 24;

  const addSectionHeader = (title: string) => {
    const r = ws1.addRow([title, '', '', '']);
    ws1.mergeCells(`A${r.number}:D${r.number}`);
    r.getCell(1).font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    r.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
    r.height = 22;
  };

  const addPairRow = (label: string, val: number | string, note = '', isMoney = false) => {
    const r = ws1.addRow([label, val, note, '']);
    r.eachCell((cell, col) => {
      cell.border = BORDER_THIN;
      cell.font = { size: 10 };
      if (col === 2 && isMoney && typeof val === 'number') {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
        cell.font = { size: 10, bold: true };
      } else {
        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
      }
    });
  };

  addSectionHeader('I. PHƯƠNG ÁN VAY VỐN');
  addPairRow('Mục đích sử dụng vốn', getPurposeLabel(input.purpose), '');
  if (isOverdraftPurpose(input.purpose)) {
    addPairRow('Hạn mức thấu chi đề nghị', input.loanAmount, '', true);
  } else {
    addPairRow('Tổng nhu cầu vốn', input.totalCapitalNeed, '', true);
    addPairRow('Số tiền vay dự kiến', input.loanAmount, `Tỷ lệ vay: ${(result.loanRatio * 100).toFixed(1)}%`, true);
    addPairRow(
      'Vốn đối ứng',
      result.equityAmount,
      `Tỷ lệ VĐƯ: ${(result.equityRatio * 100).toFixed(1)}%${result.equityWarning ? ' (Cảnh báo < 25%)' : ''}`,
      true
    );
  }
  addPairRow('Thời gian vay', `${input.termMonths} tháng`, `${(input.termMonths / 12).toFixed(1)} năm`);
  addPairRow('Hình thức & lịch trả nợ', result.forward.scheduleSummaryLabel, '');

  if (result.forward.effectivePromoMonths > 0) {
    addPairRow(
      'Lãi suất ưu đãi',
      `${formatRateVi(input.promoRate)} %/năm`,
      result.forward.hasAfterPromo
        ? `Trong ${result.forward.effectivePromoMonths} tháng đầu`
        : `Suốt ${input.termMonths} tháng`
    );
  }
  addPairRow(
    'Lãi suất thông thường',
    `${formatRateVi(input.regularRate)} %/năm`,
    result.forward.hasAfterPromo
      ? 'Áp dụng sau thời gian ưu đãi'
      : 'Căn cứ tính quá hạn / điều chỉnh theo HĐTD'
  );

  if (result.forward.principalFrequency === 0) {
    addPairRow('Gốc trả hàng tháng', 0, 'Trả gốc cuối kỳ', true);
    addPairRow('Lãi dự kiến / tháng', result.forward.monthlyInterestPromo, '', true);
    addPairRow(
      `Gốc tất toán kỳ cuối (T${input.termMonths})`,
      result.forward.balloonPrincipal,
      input.finalPrincipalSourceNote || '',
      true
    );
  } else {
    addPairRow(
      result.forward.principalFrequency > 1
        ? `Gốc mỗi kỳ (${result.forward.principalFrequency}T/lần)`
        : 'Gốc phải trả / tháng',
      result.forward.principalFrequency > 1
        ? result.forward.periodicPrincipalPromo
        : result.forward.monthlyPrincipalPromo,
      `Kỳ cuối: ${result.forward.lastMonthPrincipal.toLocaleString('vi-VN')} đ`,
      true
    );
    addPairRow('Lãi tháng đầu trong ưu đãi', result.forward.monthlyInterestPromo, '', true);
    addPairRow(
      result.forward.principalFrequency === 1 && result.forward.interestFrequency === 1
        ? 'Tổng gốc + lãi trong ưu đãi'
        : 'Nghĩa vụ quy đổi bình quân / tháng',
      result.forward.principalFrequency === 1 && result.forward.interestFrequency === 1
        ? result.forward.totalPaymentPromo
        : result.forward.averageMonthlyPaymentPromo,
      '',
      true
    );
    if (result.forward.hasBalloonPrincipal) {
      addPairRow(
        `Gốc tất toán kỳ cuối (T${input.termMonths})`,
        result.forward.balloonPrincipal,
        input.finalPrincipalSourceNote || '',
        true
      );
    }
  }

  if (result.forward.hasAfterPromo) {
    addPairRow('Gốc còn lại sau ưu đãi', result.forward.remainingAfterPromo, '', true);
    addPairRow('Lãi tháng đầu sau ưu đãi', result.forward.monthlyInterestAfter, '', true);
    addPairRow(
      result.forward.principalFrequency === 1 && result.forward.interestFrequency === 1
        ? 'Tổng gốc + lãi sau ưu đãi'
        : 'Nghĩa vụ quy đổi bình quân / tháng sau ƯĐ',
      result.forward.principalFrequency === 1 && result.forward.interestFrequency === 1
        ? result.forward.totalPaymentAfter
        : result.forward.averageMonthlyPaymentAfter,
      '',
      true
    );
  }

  ws1.addRow([]);
  addSectionHeader('II. NGUỒN TRẢ NỢ & CHI PHÍ SINH HOẠT GIA ĐÌNH');
  for (const src of input.incomeSources) {
    if (src.monthlyAmount > 0) {
      addPairRow(src.label, src.monthlyAmount, src.docs.join(', '), true);
    }
  }
  addPairRow('Tổng thu nhập hàng tháng', result.totalIncome, '', true);
  addPairRow('Chi phí trả nợ hiện có (CIC)', input.existingDebtPayment, '', true);
  addPairRow('Thu nhập sau trừ nợ cũ', result.netIncomeAfterExistingDebt, '', true);
  addPairRow('Còn lại cho sinh hoạt (trong ƯĐ)', result.remainingLivingPromo, `Hệ số trả nợ: ${result.coverageRatioPromo.toFixed(2)}x`, true);
  addPairRow('Còn lại cho sinh hoạt (sau ƯĐ)', result.remainingLivingAfter, `DTI sau ƯĐ: ${result.dtiAfter.toFixed(1)}%`, true);

  ws1.addRow([]);
  addSectionHeader('III. YÊU CẦU HỒ SƠ CHUẨN BỊ');
  for (const grp of result.documents) {
    addPairRow(grp.title, grp.items.join(' • '), '');
  }

  ws1.addRow([]);
  addSectionHeader('IV. LƯU Ý ĐƯA VÀO HỢP ĐỒNG TÍN DỤNG (HĐTD)');
  addPairRow('LS cho vay thông thường', `${formatRateVi(result.contractClauses.regularRate)} %/năm`, 'Áp dụng sau ƯĐ / khi hết hạn');
  addPairRow(
    `LS nợ gốc quá hạn (${result.contractClauses.overduePrincipalMultiplier}%)`,
    `${formatRateVi(result.contractClauses.overduePrincipalRate)} %/năm`,
    `Ước tính ${result.contractClauses.estimatedMonthlyOverdueInterest.toLocaleString('vi-VN')} đ/tháng nếu quá hạn gốc cuối kỳ`,
  );
  addPairRow(
    'LS chậm trả lãi',
    `${result.contractClauses.lateInterestRate}%/năm`,
    'Tính trên số dư lãi chậm trả tương ứng thời gian chậm trả'
  );
  result.contractClauses.mustStateInContract.forEach((clause, idx) => {
    addPairRow(`Điều khoản ${idx + 1}`, clause, '');
  });

  ws1.columns = [{ width: 32 }, { width: 24 }, { width: 38 }, { width: 12 }];

  // === SHEET 2: LỊCH TRẢ NỢ ===
  const ws2 = workbook.addWorksheet('Lich Tra No');
  ws2.mergeCells('A1:F1');
  const t2 = ws2.getCell('A1');
  t2.value = `LỊCH TRẢ NỢ DỰ KIẾN (${input.termMonths} THÁNG)`;
  t2.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
  ws2.getRow(1).height = 24;

  const h2 = ws2.addRow(['Kỳ', 'Giai đoạn', 'Dư nợ đầu kỳ', 'Gốc phải trả', 'Lãi dự kiến', 'Tổng gốc + lãi']);
  h2.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = BORDER_THIN;
  });

  const schedule = buildRepaymentSchedule(input);
  let sumPrin = 0;
  let sumInt = 0;
  for (const row of schedule) {
    sumPrin += row.principal;
    sumInt += row.interest;
    const r = ws2.addRow([
      row.month,
      row.isPromo ? 'Ưu đãi' : 'Sau ƯĐ',
      row.openingBalance,
      row.principal,
      row.interest,
      row.totalPayment,
    ]);
    r.eachCell((cell, col) => {
      cell.border = BORDER_THIN;
      cell.font = { size: 10 };
      if (col >= 3) {
        cell.numFmt = '#,##0';
        cell.alignment = { horizontal: 'right', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });
  }

  const totalR = ws2.addRow(['TỔNG', '', '', sumPrin, sumInt, sumPrin + sumInt]);
  totalR.eachCell((cell, col) => {
    cell.border = BORDER_THIN;
    cell.font = { bold: true, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    if (col >= 3) cell.numFmt = '#,##0';
  });

  ws2.columns = [
    { width: 8 },
    { width: 12 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
  ];

  const raw = (await workbook.xlsx.writeBuffer()) as unknown as ArrayBuffer | Uint8Array;
  const u8 = new Uint8Array(raw);
  const buffer = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  return { buffer, filename: formatPlannerFilename(input.customerName, now) };
}

export async function exportPlannerExcel(
  input: FinancialPlanInput,
  result: FinancialPlanResult
): Promise<string> {
  const { buffer, filename } = await buildPlannerExcelBuffer(input, result);
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([buffer], { type: mime });
  const file = new File([blob], filename, { type: mime });

  const isMobileIOS =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobileIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: filename,
        text: 'Kế hoạch tài chính dự kiến (AHihi QLDN)',
      });
      return filename;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return filename;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
