import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  LoanNote,
  LoanNoteCategory,
  LoanNoteTargetLevel,
  LoanRecord,
  ReminderStatus,
} from '../types/loan';
import {
  DEFAULT_LOAN_NOTE_TEMPLATES,
  LOAN_NOTE_CATEGORY_LABELS,
  findTemplate,
  formatLoanNoteTitle,
  getActiveLoanNotes,
  isNoteSettled,
} from '../utils/loanNotesEngine';
import { formatDateVN, maskCustomerName, removeDiacritics } from '../utils/vn';

export interface LoanNoteTarget {
  level: LoanNoteTargetLevel;
  cif: string;
  ldsNo?: string;
  lavNo?: string;
}

interface LoanNoteModalProps {
  open: boolean;
  onClose: () => void;
  initialTarget: LoanNoteTarget | null;
  loans: LoanRecord[];
  allLoans: LoanRecord[];
  notes: LoanNote[];
  reminders: Record<string, ReminderStatus>;
  customDocTypes: string[];
  privacyMode: boolean;
  todayISO: string;
  onSave: (note: LoanNote) => Promise<void>;
  onAddCustomDocType: (label: string) => Promise<void>;
}

const NEW_TYPE = '__NEW__';

function newId(): string {
  return `ln_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function LoanNoteModal({
  open,
  onClose,
  initialTarget,
  loans,
  allLoans,
  notes,
  reminders,
  customDocTypes,
  privacyMode,
  todayISO,
  onSave,
  onAddCustomDocType,
}: LoanNoteModalProps) {
  const [cif, setCif] = useState('');
  const [level, setLevel] = useState<LoanNoteTargetLevel>('CIF');
  const [ldsNo, setLdsNo] = useState('');
  const [lavNo, setLavNo] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [docType, setDocType] = useState('Ghi chú khác');
  const [newTypeText, setNewTypeText] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState(todayISO);
  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [content, setContent] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [editing, setEditing] = useState<LoanNote | null>(null);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setDocType('Ghi chú khác');
    setNewTypeText('');
    setDocNumber('');
    setDocDate(todayISO);
    setTitle('');
    setTitleTouched(false);
    setContent('');
    setNextActionDate('');
  };

  useEffect(() => {
    if (!open) return;
    resetForm();
    setCustomerFilter('');
    if (initialTarget) {
      setCif(initialTarget.cif);
      setLevel(initialTarget.level);
      setLdsNo(initialTarget.ldsNo || '');
      setLavNo(initialTarget.lavNo || '');
    } else {
      setCif('');
      setLevel('CIF');
      setLdsNo('');
      setLavNo('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTarget]);

  const customers = useMemo(() => {
    const map = new Map<string, { cif: string; name: string }>();
    for (const l of loans) {
      if (l.cif && !map.has(l.cif)) map.set(l.cif, { cif: l.cif, name: l.customerName });
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [loans]);

  const filteredCustomers = useMemo(() => {
    const q = removeDiacritics(customerFilter);
    if (!q) return customers.slice(0, 200);
    return customers
      .filter((c) => removeDiacritics(`${c.name} ${c.cif}`).includes(q))
      .slice(0, 200);
  }, [customers, customerFilter]);

  const customerLoans = useMemo(
    () => (cif ? allLoans.filter((l) => l.cif === cif) : []),
    [allLoans, cif]
  );
  const ldsOptions = customerLoans;
  const lavOptions = useMemo(
    () => Array.from(new Set(customerLoans.map((l) => l.lavNo).filter(Boolean))),
    [customerLoans]
  );

  const customerName =
    customerLoans[0]?.customerName ||
    notes.find((n) => n.cif === cif)?.customerName ||
    customers.find((c) => c.cif === cif)?.name ||
    '';

  const template = findTemplate(docType);
  const effectiveDocType = docType === NEW_TYPE ? newTypeText.trim() : docType;
  const numberKind = template?.numberKind;

  useEffect(() => {
    if (titleTouched) return;
    if (!effectiveDocType) {
      setTitle('');
      return;
    }
    setTitle(formatLoanNoteTitle(effectiveDocType, docNumber, docDate, numberKind));
  }, [effectiveDocType, docNumber, docDate, numberKind, titleTouched]);

  const customerNotes = useMemo(
    () => getActiveLoanNotes(notes).filter((n) => n.cif === cif),
    [notes, cif]
  );

  const oldReminder = level === 'LDS' && ldsNo ? reminders[ldsNo] : undefined;

  if (!open) return null;

  const numberLabel =
    numberKind === 'LAN' ? 'Lần thứ' : numberKind === 'SO' ? 'Số văn bản' : 'Số / Lần (nếu có)';

  const handleSave = async () => {
    if (!cif) return;
    if (!effectiveDocType) return;
    if (level === 'LDS' && !ldsNo) return;
    if (level === 'LAV' && !lavNo) return;
    setSaving(true);
    try {
      let category: LoanNoteCategory = template?.category || 'CHUNG';
      if (docType === NEW_TYPE) {
        await onAddCustomDocType(effectiveDocType);
        category = 'CHUNG';
      } else if (!template) {
        category = editing?.category || 'CHUNG';
      }
      const refLoan = customerLoans.find((l) => (level === 'LDS' ? l.ldsNo === ldsNo : true));
      const now = new Date().toISOString();
      const note: LoanNote = {
        id: editing?.id || newId(),
        targetLevel: level,
        cif,
        customerName: customerName || editing?.customerName || '',
        lavNo: level === 'LAV' ? lavNo : level === 'LDS' ? refLoan?.lavNo || '' : '',
        ldsNo: level === 'LDS' ? ldsNo : '',
        officerCode: refLoan?.officerCode || customerLoans[0]?.officerCode || editing?.officerCode || '',
        officerName: refLoan?.officerName || customerLoans[0]?.officerName || editing?.officerName || '',
        category,
        docType: effectiveDocType,
        docNumber: docNumber.trim(),
        docDate,
        title: title.trim() || effectiveDocType,
        content: content.trim(),
        nextActionDate: nextActionDate || '',
        done: editing?.done || false,
        deleted: false,
        createdAt: editing?.createdAt || now,
        updatedAt: now,
      };
      await onSave(note);
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (n: LoanNote) => {
    setEditing(n);
    setLevel(n.targetLevel);
    setLdsNo(n.ldsNo || '');
    setLavNo(n.lavNo || '');
    const known = findTemplate(n.docType) || customDocTypes.includes(n.docType);
    if (known) {
      setDocType(n.docType);
      setNewTypeText('');
    } else {
      setDocType(NEW_TYPE);
      setNewTypeText(n.docType);
    }
    setDocNumber(n.docNumber || '');
    setDocDate(n.docDate || todayISO);
    setTitle(n.title);
    setTitleTouched(true);
    setContent(n.content);
    setNextActionDate(n.nextActionDate || '');
  };

  const toggleDone = (n: LoanNote) =>
    onSave({ ...n, done: !n.done, updatedAt: new Date().toISOString() });

  const removeNote = (n: LoanNote) => {
    if (!window.confirm('Xóa ghi chú này?')) return;
    onSave({ ...n, deleted: true, updatedAt: new Date().toISOString() });
    if (editing?.id === n.id) resetForm();
  };

  const levelLabel = (n: LoanNote) =>
    n.targetLevel === 'LDS' ? `LDS ${n.ldsNo}` : n.targetLevel === 'LAV' ? `LAV ${n.lavNo}` : 'Chung KH';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-2xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
              Ghi chú / Giấy tờ đôn đốc
            </div>
            <div className="font-bold text-sm text-slate-900 truncate">
              {cif ? maskCustomerName(customerName, privacyMode) : 'Chọn khách hàng'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 text-slate-700"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {!initialTarget && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500">Khách hàng</label>
              <input
                type="text"
                value={customerFilter}
                onChange={(e) => setCustomerFilter(e.target.value)}
                placeholder="Gõ tên (không dấu) hoặc CIF để lọc..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
              <select
                value={cif}
                onChange={(e) => {
                  setCif(e.target.value);
                  setLevel('CIF');
                  setLdsNo('');
                  setLavNo('');
                  resetForm();
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
              >
                <option value="">— Chọn khách hàng —</option>
                {filteredCustomers.map((c) => (
                  <option key={c.cif} value={c.cif}>
                    {maskCustomerName(c.name, privacyMode)} ({c.cif.slice(-9)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {cif && (
            <>
              {oldReminder && (oldReminder.note || oldReminder.promisedDate) && (
                <div className="text-xs rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-amber-900">
                  <b>Ghi chú nhắc nợ cũ:</b>{' '}
                  {oldReminder.promisedDate ? `Hẹn ${formatDateVN(oldReminder.promisedDate)} — ` : ''}
                  {oldReminder.note}
                  <button
                    type="button"
                    onClick={() => {
                      setContent(oldReminder.note || '');
                      setNextActionDate(oldReminder.promisedDate || '');
                    }}
                    className="ml-2 underline font-bold"
                  >
                    Chép vào ghi chú mới
                  </button>
                </div>
              )}

              <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3 space-y-2.5">
                <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                  {editing ? 'Sửa ghi chú' : '+ Thêm ghi chú mới'}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                      Gắn vào
                    </label>
                    <select
                      value={level}
                      onChange={(e) => setLevel(e.target.value as LoanNoteTargetLevel)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                    >
                      <option value="CIF">Chung cho Khách hàng</option>
                      <option value="LDS">Một Khế ước (LDS)</option>
                      <option value="LAV">Một Hợp đồng (LAV)</option>
                    </select>
                  </div>
                  {level === 'LDS' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                        Chọn khế ước
                      </label>
                      <select
                        value={ldsNo}
                        onChange={(e) => setLdsNo(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        <option value="">— Chọn LDS —</option>
                        {ldsOptions.map((l) => (
                          <option key={l.ldsNo} value={l.ldsNo}>
                            {l.ldsNo} ({formatDateVN(l.ldsDate)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {level === 'LAV' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                        Chọn hợp đồng
                      </label>
                      <select
                        value={lavNo}
                        onChange={(e) => setLavNo(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                      >
                        <option value="">— Chọn LAV —</option>
                        {lavOptions.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                    Loại giấy tờ / ghi chú
                  </label>
                  <select
                    value={docType}
                    onChange={(e) => {
                      setDocType(e.target.value);
                      setTitleTouched(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                  >
                    {(['DON_DOC', 'KHOI_KIEN', 'CHUNG'] as LoanNoteCategory[]).map((cat) => (
                      <optgroup key={cat} label={LOAN_NOTE_CATEGORY_LABELS[cat]}>
                        {DEFAULT_LOAN_NOTE_TEMPLATES.filter((t) => t.category === cat).map((t) => (
                          <option key={t.id} value={t.label}>
                            {t.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    {customDocTypes.length > 0 && (
                      <optgroup label="Mẫu tự tạo">
                        {customDocTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <option value={NEW_TYPE}>+ Tự nhập loại giấy tờ khác...</option>
                  </select>
                  {docType === NEW_TYPE && (
                    <input
                      type="text"
                      value={newTypeText}
                      onChange={(e) => setNewTypeText(e.target.value)}
                      placeholder="Tên loại giấy tờ mới (sẽ được nhớ cho lần sau)"
                      className="mt-1.5 w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                      {numberLabel}
                    </label>
                    <input
                      type="text"
                      value={docNumber}
                      onChange={(e) => setDocNumber(e.target.value)}
                      placeholder={numberKind === 'LAN' ? 'VD: 1' : 'VD: 12/2026/QĐ'}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                      Ngày giấy tờ
                    </label>
                    <input
                      type="date"
                      value={docDate}
                      onChange={(e) => setDocDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                    Tiêu đề hiển thị (tự sinh, có thể sửa)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setTitleTouched(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                    Nội dung chi tiết
                  </label>
                  <textarea
                    rows={3}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Diễn biến, kết quả làm việc, việc cần làm tiếp..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                    Ngày hẹn tiếp theo (không bắt buộc — app sẽ nhắc qua Telegram)
                  </label>
                  <input
                    type="date"
                    value={nextActionDate}
                    onChange={(e) => setNextActionDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  {editing && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600"
                    >
                      Hủy sửa
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      saving ||
                      !effectiveDocType ||
                      (level === 'LDS' && !ldsNo) ||
                      (level === 'LAV' && !lavNo)
                    }
                    onClick={handleSave}
                    className="px-4 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    {editing ? 'Cập nhật' : 'Lưu ghi chú'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase text-slate-600">
                  Nhật ký của khách hàng ({customerNotes.length})
                </div>
                {customerNotes.length === 0 ? (
                  <div className="text-xs text-slate-400 py-2">Chưa có ghi chú nào.</div>
                ) : (
                  customerNotes.map((n) => {
                    const settled = isNoteSettled(n, allLoans);
                    return (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-2.5 space-y-1 ${
                          n.done ? 'bg-slate-50 border-slate-200 opacity-70' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div
                              className={`font-bold text-sm text-slate-900 ${
                                n.done ? 'line-through' : ''
                              }`}
                            >
                              {n.title}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
                              <span>{LOAN_NOTE_CATEGORY_LABELS[n.category]}</span>
                              <span>• {levelLabel(n)}</span>
                              {settled && (
                                <span className="px-1.5 rounded bg-slate-200 text-slate-700 font-bold">
                                  Đã tất toán
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleDone(n)}
                              title={n.done ? 'Bỏ đánh dấu xong' : 'Đánh dấu đã xong'}
                              className={`p-1.5 ${n.done ? 'text-emerald-600' : 'text-slate-400'}`}
                            >
                              {n.done ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <Circle className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(n)}
                              title="Sửa"
                              className="p-1.5 text-slate-500"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeNote(n)}
                              title="Xóa"
                              className="p-1.5 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {n.content && (
                          <p className="text-xs text-slate-700 whitespace-pre-wrap">{n.content}</p>
                        )}
                        {n.nextActionDate && (
                          <div className="text-[11px] font-bold text-emerald-700">
                            Hẹn: {formatDateVN(n.nextActionDate)}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
