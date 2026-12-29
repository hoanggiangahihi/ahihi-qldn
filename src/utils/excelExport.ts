import ExcelJS from 'exceljs';
import type {
  LoanNote,
  PortfolioBreakdown,
  ReminderStatus,
  Table1Row,
  Table2Row,
} from '../types/loan';
import { formatDateVN, formatExportFilename } from './vn';

export interface ExportWorkbookInput {
  table1Rows: Table1Row[];
  table2Rows: Table2Row[];
  reminders: Record<string, ReminderStatus>;
  scopeLabel: string;
  todayISO: string;
  breakdown?: PortfolioBreakdown;
  loanNotes?: LoanNote[];
  isViewer?: boolean;
  now?: Date;
}

const BORDER_THIN: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

export async function buildExcelBuffer(input: ExportWorkbookInput): Promise<{
  buffer: ArrayBuffer;
  filename: string;
}> {
  const {
    table1Rows,
    table2Rows,
    reminders,
    scopeLabel,
    todayISO,
    breakdown,
    loanNotes,
    isViewer = false,
    now = new Date(),
  } = input;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'AHihi QLDN';
  workbook.created = now;

  // === SHEET 1: LDS ĐẾN HẠN ===
  const ws1 = workbook.addWorksheet('LDS Den Han');
  ws1.mergeCells('A1:P1');
  const title1 = ws1.getCell('A1');
  title1.value = `BẢNG 1: DANH SÁCH KHẾ ƯỚC (LDS) ĐẾN HẠN — ${scopeLabel.toUpperCase()}`;
  title1.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
  title1.alignment = { vertical: 'middle', horizontal: 'left' };
  ws1.getRow(1).height = 24;

  ws1.mergeCells('A2:P2');
  const sub1 = ws1.getCell('A2');
  sub1.value = `Ngày lập báo cáo: ${formatDateVN(todayISO)} | Tổng số LDS trong bảng: ${table1Rows.length}`;
  sub1.font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

  const headers1 = [
    'STT',
    'Trạng thái',
    'Ngày đến hạn',
    'Kỳ hạn',
    'Ghi chú lệch ngày',
    'Tên khách hàng',
    'Loại KH',
    'Số CIF',
    'Số LDS',
    'Ngày LDS',
    'Dư nợ (VNĐ)',
    'Gốc đến hạn (VNĐ)',
    'Lãi đến hạn (VNĐ)',
    'Tổng gốc + lãi (VNĐ)',
    'Nhóm nợ',
    'Đã nhắc / Hẹn trả',
  ];
  const headerRow1 = ws1.addRow(headers1);
  headerRow1.height = 24;
  headerRow1.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = BORDER_THIN;
  });

  let totalBal1 = 0;
  let totalPrin1 = 0;
  let totalInt1 = 0;
  let totalBoth1 = 0;
  table1Rows.forEach((item, idx) => {
    totalBal1 += item.balance || 0;
    const prinAmt = item.displayPrincipalAmt ?? 0;
    const intAmt = item.displayInterestAmt ?? 0;
    const bothAmt = item.displayTotalDueAmt ?? 0;
    totalPrin1 += prinAmt;
    totalInt1 += intAmt;
    totalBoth1 += bothAmt;

    const rem = reminders[item.ldsNo];
    const statusText = item.isOverdue ? 'Quá hạn' : item.isDueToday ? 'Hôm nay' : 'Trong tháng';
    const remText = rem?.reminded
      ? `Đã nhắc${rem.promisedDate ? ` (Hẹn ${formatDateVN(rem.promisedDate)})` : ''}${rem.note ? ` - ${rem.note}` : ''}`
      : rem?.note || '';

    const row = ws1.addRow([
      idx + 1,
      statusText,
      formatDateVN(item.earliestDate),
      item.dueLabel,
      item.mismatchNote || '',
      item.customerName,
      item.customerType === 'CA_NHAN' ? 'Cá nhân' : 'Tổ chức',
      item.cif,
      item.ldsNo,
      formatDateVN(item.ldsDate),
      item.balance,
      prinAmt > 0 ? prinAmt : '',
      intAmt > 0 ? intAmt : '',
      bothAmt > 0 ? bothAmt : '',
      item.debtGroupLabel,
      remText,
    ]);

    const fillArgb = item.isOverdue
      ? 'FFFEE2E2'
      : item.isDueToday
        ? 'FFFFEDD5'
        : undefined;

    row.eachCell((cell, colNum) => {
      cell.border = BORDER_THIN;
      cell.font = { size: 10, color: { argb: item.isBadDebt ? 'FF991B1B' : 'FF111827' } };
      if (fillArgb) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
      }
      if (colNum === 1 || colNum === 3 || colNum === 4 || colNum === 10 || colNum === 15) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNum === 11 || colNum === 12 || colNum === 13 || colNum === 14) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        if (typeof cell.value === 'number') {
          cell.numFmt = '#,##0';
        }
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  const totalRow1 = ws1.addRow([
    '',
    'TỔNG CỘNG',
    '',
    '',
    '',
    `${table1Rows.length} LDS`,
    '',
    '',
    '',
    '',
    totalBal1,
    totalPrin1 > 0 ? totalPrin1 : '',
    totalInt1 > 0 ? totalInt1 : '',
    totalBoth1 > 0 ? totalBoth1 : '',
    '',
    '',
  ]);
  totalRow1.eachCell((cell, colNum) => {
    cell.font = { bold: true, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    cell.border = BORDER_THIN;
    if (colNum === 11 || colNum === 12 || colNum === 13 || colNum === 14) {
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
      if (typeof cell.value === 'number') {
        cell.numFmt = '#,##0';
      }
    }
  });

  ws1.columns = [
    { width: 6 },
    { width: 13 },
    { width: 14 },
    { width: 12 },
    { width: 16 },
    { width: 28 },
    { width: 11 },
    { width: 16 },
    { width: 18 },
    { width: 13 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 20 },
    { width: 11 },
    { width: 26 },
  ];

  // === SHEET 2: LAV HẾT HẠN ===
  const ws2 = workbook.addWorksheet('LAV Het Han');
  ws2.mergeCells('A1:J1');
  const title2 = ws2.getCell('A1');
  title2.value = `BẢNG 2: DANH SÁCH HỢP ĐỒNG (LAV) QUÁ HẠN & SẮP HẾT HẠN — ${scopeLabel.toUpperCase()}`;
  title2.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
  ws2.getRow(1).height = 24;

  ws2.mergeCells('A2:J2');
  const sub2 = ws2.getCell('A2');
  sub2.value = `Ngày lập báo cáo: ${formatDateVN(todayISO)} | Tổng số LAV: ${table2Rows.length}`;
  sub2.font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

  const headers2 = [
    'STT',
    'Trạng thái',
    'Số LAV',
    'Tên khách hàng',
    'Loại KH',
    'Ngày LAV',
    'Ngày hết hạn LAV',
    'Loại vay',
    'Số LDS',
    'Dư nợ (VNĐ)',
  ];
  const headerRow2 = ws2.addRow(headers2);
  headerRow2.height = 24;
  headerRow2.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = BORDER_THIN;
  });

  let totalBal2 = 0;
  table2Rows.forEach((lav, idx) => {
    totalBal2 += lav.totalBalance || 0;
    const statusLabel =
      lav.status === 'OVERDUE'
        ? 'Quá hạn'
        : lav.status === 'THIS_MONTH'
          ? 'Hết hạn tháng này'
          : 'Hết hạn tháng sau';
    const fillArgb =
      lav.status === 'OVERDUE'
        ? 'FFFEE2E2'
        : lav.status === 'THIS_MONTH'
          ? 'FFFFEDD5'
          : 'FFFEF9C3';

    const row = ws2.addRow([
      idx + 1,
      statusLabel,
      lav.lavNo,
      lav.customerName,
      lav.customerType === 'CA_NHAN' ? 'Cá nhân' : 'Tổ chức',
      formatDateVN(lav.lavDate),
      formatDateVN(lav.lavMaturityDate),
      lav.loanType,
      lav.ldsCount,
      lav.totalBalance,
    ]);

    row.eachCell((cell, colNum) => {
      cell.border = BORDER_THIN;
      cell.font = { size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
      if (colNum === 1 || colNum === 6 || colNum === 7 || colNum === 9) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNum === 10) {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0';
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  });

  const totalRow2 = ws2.addRow([
    '',
    'TỔNG CỘNG',
    `${table2Rows.length} LAV`,
    '',
    '',
    '',
    '',
    '',
    '',
    totalBal2,
  ]);
  totalRow2.eachCell((cell, colNum) => {
    cell.font = { bold: true, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
    cell.border = BORDER_THIN;
    if (colNum === 10) cell.numFmt = '#,##0';
  });

  ws2.columns = [
    { width: 6 },
    { width: 18 },
    { width: 19 },
    { width: 28 },
    { width: 11 },
    { width: 13 },
    { width: 16 },
    { width: 24 },
    { width: 9 },
    { width: 18 },
  ];

  // === SHEET 3: TỔNG HỢP CƠ CẤU (NHÓM NỢ, THỜI HẠN, MÃ NGÀNH TT 15/2023) ===
  if (breakdown) {
    const ws3 = workbook.addWorksheet('Tong Hop Co Cau');
    ws3.mergeCells('A1:H1');
    const title3 = ws3.getCell('A1');
    title3.value = `TỔNG HỢP CƠ CẤU DƯ NỢ — ${scopeLabel.toUpperCase()}`;
    title3.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
    title3.alignment = { vertical: 'middle', horizontal: 'left' };
    ws3.getRow(1).height = 24;

    ws3.mergeCells('A2:H2');
    const sub3 = ws3.getCell('A2');
    sub3.value = `Ngày lập báo cáo: ${formatDateVN(todayISO)} | Tổng dư nợ: ${Math.round(breakdown.totalBalance).toLocaleString('vi-VN')} đ (${(breakdown.totalBalance / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ) | ${breakdown.totalCustomers} KH / ${breakdown.totalLdss} LDS`;
    sub3.font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

    const styleSubHeader = (row: ExcelJS.Row, colSpan: number) => {
      ws3.mergeCells(row.number, 1, row.number, colSpan);
      const cell = row.getCell(1);
      cell.font = { bold: true, size: 11, color: { argb: 'FF8B1D3B' } };
      row.height = 22;
    };

    const styleTableHeader = (row: ExcelJS.Row) => {
      row.height = 24;
      row.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = BORDER_THIN;
      });
    };

    const styleTotalRow = (row: ExcelJS.Row, moneyCols: number[], ratioCols: number[], decCols: number[] = []) => {
      row.eachCell((cell, colNum) => {
        cell.font = { bold: true, size: 10 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
        cell.border = BORDER_THIN;
        if (moneyCols.includes(colNum)) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0';
        } else if (decCols.includes(colNum) || ratioCols.includes(colNum)) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0.00';
        } else if (colNum === 1) {
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        }
      });
    };

    ws3.addRow([]);
    // BẢNG A: NHÓM NỢ
    const secARow = ws3.addRow(['BẢNG A: CƠ CẤU DƯ NỢ THEO NHÓM NỢ']);
    styleSubHeader(secARow, 6);
    styleTableHeader(
      ws3.addRow(['Nhóm nợ', 'Số KH', 'Số LDS', 'Dư nợ (VNĐ)', 'Dư nợ (Tỷ)', 'Tỷ lệ (%)'])
    );
    for (const g of breakdown.debtGroups) {
      const r = ws3.addRow([
        g.label,
        g.customerCount,
        g.ldsCount,
        g.balance,
        Number((g.balance / 1_000_000_000).toFixed(2)),
        Number(g.ratio.toFixed(2)),
      ]);
      r.eachCell((cell, colNum) => {
        cell.border = BORDER_THIN;
        cell.font = { size: 10, color: { argb: g.group >= 3 ? 'FF991B1B' : 'FF111827' } };
        if (colNum === 4) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0';
        } else if (colNum === 5 || colNum === 6) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0.00';
        } else if (colNum === 2 || colNum === 3) {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        }
      });
    }
    styleTotalRow(
      ws3.addRow([
        'TỔNG CỘNG',
        breakdown.totalCustomers,
        breakdown.totalLdss,
        breakdown.totalBalance,
        Number((breakdown.totalBalance / 1_000_000_000).toFixed(2)),
        breakdown.totalBalance > 0 ? 100 : 0,
      ]),
      [4],
      [6],
      [5]
    );

    ws3.addRow([]);
    // BẢNG B: THỜI HẠN
    const secBRow = ws3.addRow(['BẢNG B: DƯ NỢ THEO THỜI HẠN']);
    styleSubHeader(secBRow, 6);
    styleTableHeader(
      ws3.addRow(['Thời hạn vay', 'Số KH', 'Số LDS', 'Dư nợ (VNĐ)', 'Dư nợ (Tỷ)', 'Tỷ lệ (%)'])
    );
    for (const t of breakdown.terms) {
      const r = ws3.addRow([
        t.label,
        t.customerCount,
        t.ldsCount,
        t.balance,
        Number((t.balance / 1_000_000_000).toFixed(2)),
        Number(t.ratio.toFixed(2)),
      ]);
      r.eachCell((cell, colNum) => {
        cell.border = BORDER_THIN;
        cell.font = { size: 10 };
        if (colNum === 4) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0';
        } else if (colNum === 5 || colNum === 6) {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
          cell.numFmt = '#,##0.00';
        } else if (colNum === 2 || colNum === 3) {
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'left' };
        }
      });
    }
    styleTotalRow(
      ws3.addRow([
        'TỔNG CỘNG',
        breakdown.totalCustomers,
        breakdown.totalLdss,
        breakdown.totalBalance,
        Number((breakdown.totalBalance / 1_000_000_000).toFixed(2)),
        breakdown.totalBalance > 0 ? 100 : 0,
      ]),
      [4],
      [6],
      [5]
    );

    ws3.addRow([]);
    // BẢNG C: MÃ NGÀNH KINH TẾ TT 15/2023
    const secCRow = ws3.addRow(['BẢNG C: DƯ NỢ THEO MÃ NGÀNH KINH TẾ (TT 15/2023/TT-NHNN)']);
    styleSubHeader(secCRow, 8);
    styleTableHeader(
      ws3.addRow([
        'Nhóm Ngành Kinh Tế (TT 15/2023/TT-NHNN)',
        'Số KH',
        'Số LDS',
        'Tổng Dư Nợ (VNĐ)',
        'Tỷ Trọng (%)',
        'Dư Nợ Nhóm 2 (VNĐ)',
        'Nợ Xấu (3–5) (VNĐ)',
        'LS BQ (%)',
      ])
    );

    if (breakdown.totalLdss > 0 && !breakdown.hasSectorData) {
      const noteRow = ws3.addRow([
        'Dữ liệu hiện tại được nạp từ phiên bản cũ chưa có 2 cột mã ngành. Hãy nạp lại file SK DN hoặc Đồng bộ Drive.',
      ]);
      ws3.mergeCells(noteRow.number, 1, noteRow.number, 8);
      noteRow.getCell(1).font = { italic: true, size: 10, color: { argb: 'FF92400E' } };
    } else {
      for (const s of breakdown.sectors) {
        const r = ws3.addRow([
          s.label,
          s.customerCount,
          s.ldsCount,
          s.balance,
          Number(s.ratio.toFixed(2)),
          s.group2Balance,
          s.badDebtBalance,
          Number(s.weightedAvgRate.toFixed(2)),
        ]);
        r.eachCell((cell, colNum) => {
          cell.border = BORDER_THIN;
          cell.font = { size: 10 };
          if (colNum === 4 || colNum === 6 || colNum === 7) {
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
            cell.numFmt = '#,##0';
          } else if (colNum === 5 || colNum === 8) {
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
            cell.numFmt = '#,##0.00';
          } else if (colNum === 2 || colNum === 3) {
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
          }
        });
      }
      styleTotalRow(
        ws3.addRow([
          'TỔNG CỘNG (KH duy nhất toàn danh mục)',
          breakdown.totalCustomers,
          breakdown.totalLdss,
          breakdown.totalBalance,
          breakdown.totalBalance > 0 ? 100 : 0,
          breakdown.totalGroup2Balance,
          breakdown.totalBadDebtBalance,
          Number(breakdown.weightedAvgRate.toFixed(2)),
        ]),
        [4, 6, 7],
        [5],
        [8]
      );
    }

    ws3.columns = [
      { width: 48 },
      { width: 10 },
      { width: 10 },
      { width: 20 },
      { width: 14 },
      { width: 20 },
      { width: 20 },
      { width: 12 },
    ];
  }

  // === SHEET 4: SỔ GHI CHÚ / GIẤY TỜ ĐÔN ĐỐC (chỉ chủ sở hữu) ===
  if (!isViewer && loanNotes && loanNotes.length > 0) {
    const catLabel: Record<string, string> = {
      DON_DOC: 'Đôn đốc / Quá hạn',
      KHOI_KIEN: 'Khởi kiện / Tòa án / THA',
      CHUNG: 'Khoản vay bình thường / Khác',
    };
    const ws4 = workbook.addWorksheet('So Ghi Chu Don Doc');
    ws4.mergeCells('A1:L1');
    const title4 = ws4.getCell('A1');
    title4.value = `SỔ GHI CHÚ & GIẤY TỜ ĐÔN ĐỐC — ${scopeLabel.toUpperCase()}`;
    title4.font = { bold: true, size: 13, color: { argb: 'FF8B1D3B' } };
    ws4.getRow(1).height = 24;
    ws4.mergeCells('A2:L2');
    const sub4 = ws4.getCell('A2');
    sub4.value = `Ngày lập báo cáo: ${formatDateVN(todayISO)} | Tổng số ghi chú: ${loanNotes.length}`;
    sub4.font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };

    const headerRow4 = ws4.addRow([
      'STT',
      'Ngày giấy tờ',
      'Nhóm',
      'Loại giấy tờ',
      'Số / Lần',
      'Tiêu đề',
      'Khách hàng',
      'Số CIF',
      'Phạm vi',
      'Nội dung chi tiết',
      'Ngày hẹn tiếp theo',
      'Trạng thái',
    ]);
    headerRow4.height = 24;
    headerRow4.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B1D3B' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = BORDER_THIN;
    });

    loanNotes.forEach((n, idx) => {
      const scopeText =
        n.targetLevel === 'LDS'
          ? `LDS ${n.ldsNo || ''}`
          : n.targetLevel === 'LAV'
            ? `LAV ${n.lavNo || ''}`
            : 'Chung KH';
      const row = ws4.addRow([
        idx + 1,
        n.docDate ? formatDateVN(n.docDate) : '',
        catLabel[n.category] || n.category,
        n.docType,
        n.docNumber || '',
        n.title,
        n.customerName,
        n.cif,
        scopeText,
        n.content,
        n.nextActionDate ? formatDateVN(n.nextActionDate) : '',
        n.done ? 'Đã xong' : 'Đang theo dõi',
      ]);
      row.eachCell((cell, colNum) => {
        cell.border = BORDER_THIN;
        cell.font = { size: 10 };
        cell.alignment = {
          vertical: 'top',
          horizontal: colNum === 1 || colNum === 2 || colNum === 11 ? 'center' : 'left',
          wrapText: true,
        };
      });
    });

    ws4.columns = [
      { width: 6 },
      { width: 13 },
      { width: 22 },
      { width: 30 },
      { width: 12 },
      { width: 42 },
      { width: 26 },
      { width: 16 },
      { width: 22 },
      { width: 44 },
      { width: 16 },
      { width: 14 },
    ];
  }

  const raw = (await workbook.xlsx.writeBuffer()) as unknown as ArrayBuffer | Uint8Array;
  const u8 = raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(raw);
  const buffer = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  return { buffer, filename: formatExportFilename(now) };
}

export async function exportLoanReportExcel(input: ExportWorkbookInput): Promise<string> {
  const { buffer, filename } = await buildExcelBuffer(input);
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([buffer], { type: mime });
  const file = new File([blob], filename, { type: mime });

  // Trên iPhone PWA (iOS 15.4.1), dùng Web Share API để bật bảng Chia sẻ gửi Mail / Lưu vào Tệp
  const isMobileIOS =
    typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobileIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: filename,
        text: 'Báo cáo Nợ đến hạn & Hợp đồng sắp hết hạn (AHihi QLDN)',
      });
      return filename;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return filename;
      }
      // Nếu Share API lỗi khác, rơi về tải trực tiếp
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
