import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { LoanNote, LoanRecord } from '../types/loan';
import {
  DEFAULT_LOAN_NOTE_TEMPLATES,
  filterLoanNotesByOfficer,
  formatLoanNoteTitle,
  getActiveLoanNotes,
  getUpcomingLoanNoteReminders,
  isNoteSettled,
  mergeLoanNotes,
} from '../utils/loanNotesEngine';
import { createDefaultBankScreens } from '../utils/workflowEngine';
import { buildExcelBuffer } from '../utils/excelExport';

function note(over: Partial<LoanNote>): LoanNote {
  return {
    id: 'n1',
    targetLevel: 'LDS',
    cif: '1401000000001',
    customerName: 'Nguyễn Văn A',
    ldsNo: '1401LDS001',
    lavNo: '1401LAV001',
    officerCode: 'HN1NHGIANG',
    officerName: 'Ngô Hoàng Giang',
    category: 'DON_DOC',
    docType: 'Thông báo nợ quá hạn',
    docDate: '2026-12-01',
    title: 'Thông báo nợ quá hạn - ngày 01/12/2026',
    content: '',
    done: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...over,
  };
}

describe('Ghi chú & giấy tờ đôn đốc (loanNotesEngine)', () => {
  it('Đủ 5 đôn đốc + 13 khởi kiện/THA + 4 thông thường', () => {
    const c = (k: string) => DEFAULT_LOAN_NOTE_TEMPLATES.filter((t) => t.category === k).length;
    expect(c('DON_DOC')).toBe(5);
    expect(c('KHOI_KIEN')).toBe(13);
    expect(c('CHUNG')).toBe(4);
  });

  it('Sinh tiêu đề chuẩn theo số / lần / ngày', () => {
    expect(formatLoanNoteTitle('Bản án', '12/2026', '2026-12-24', 'SO')).toBe(
      'Bản án số 12/2026, ngày 24/12/2026'
    );
    expect(formatLoanNoteTitle('Thông báo đòi nợ', '1', '2026-12-24', 'LAN')).toBe(
      'Thông báo đòi nợ lần 1 - ngày 24/12/2026'
    );
    expect(formatLoanNoteTitle('Đơn khởi kiện', '', '2026-12-24')).toBe(
      'Đơn khởi kiện - ngày 24/12/2026'
    );
  });

  it('Gộp theo updatedAt mới nhất và giữ xóa mềm', () => {
    const local = [note({ id: 'a', content: 'cũ' })];
    const remote = [
      note({ id: 'a', content: 'mới', updatedAt: '2026-12-02T00:00:00.000Z' }),
      note({ id: 'b', deleted: true }),
    ];
    const merged = mergeLoanNotes(local, remote);
    expect(merged.find((n) => n.id === 'a')?.content).toBe('mới');
    expect(getActiveLoanNotes(merged).map((n) => n.id)).toEqual(['a']);
  });

  it('Nhận biết khoản đã tất toán', () => {
    const loans = [{ cif: '1', ldsNo: 'X', lavNo: 'Y' }] as LoanRecord[];
    expect(isNoteSettled(note({ ldsNo: 'Z' }), loans)).toBe(true);
    expect(isNoteSettled(note({ ldsNo: 'X' }), loans)).toBe(false);
    expect(isNoteSettled(note({ ldsNo: 'Z' }), [])).toBe(false);
  });

  it('Nhắc ghi chú có ngày hẹn hôm nay / 3 ngày tới / quá hạn', () => {
    const list = [
      note({ id: '1', nextActionDate: '2026-12-24' }),
      note({ id: '2', nextActionDate: '2026-12-27' }),
      note({ id: '3', nextActionDate: '2026-12-28' }),
      note({ id: '4', nextActionDate: '2026-12-25', done: true }),
      note({ id: '5' }),
    ];
    expect(getUpcomingLoanNoteReminders(list, '2026-12-24').map((n) => n.id)).toEqual(['1', '2']);
  });

  it('Lọc theo CBTD', () => {
    const settings = { officerCode: 'HN1NHGIANG', officerName: 'Ngô Hoàng Giang' };
    const list = [note({ id: 'm' }), note({ id: 'o', officerCode: 'HN2ABC', officerName: 'Khác' })];
    expect(filterLoanNotesByOfficer(list, 'MINE', settings).map((n) => n.id)).toEqual(['m']);
    expect(filterLoanNotesByOfficer(list, 'ALL', settings, 'HN2ABC').map((n) => n.id)).toEqual(['o']);
  });

  it('Màn hình mặc định có DPCB20, DPTP06 và TSBD', () => {
    const codes = createDefaultBankScreens('2026-12-24').map((s) => s.code);
    expect(codes).toEqual(['DPCB20', 'DPTP06', 'TSBD']);
  });

  it('Excel: Sheet 4 chỉ xuất khi không phải Chỉ xem', async () => {
    const base = {
      table1Rows: [],
      table2Rows: [],
      reminders: {},
      scopeLabel: 'Danh mục cá nhân',
      todayISO: '2026-12-24',
      loanNotes: [note({})],
    };
    const owner = await buildExcelBuffer(base);
    expect(XLSX.read(owner.buffer, { type: 'array' }).SheetNames).toContain('So Ghi Chu Don Doc');
    const viewer = await buildExcelBuffer({ ...base, isViewer: true });
    expect(XLSX.read(viewer.buffer, { type: 'array' }).SheetNames).not.toContain(
      'So Ghi Chu Don Doc'
    );
  });
});
