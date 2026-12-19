import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  FileText,
  Pin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LoanCase, QuickNote } from '../types/workflow';
import { formatDateVN, formatMillionOrBillion, formatVND } from '../utils/vn';

interface CustomerNotesViewProps {
  loanCases: LoanCase[];
  quickNotes: QuickNote[];
  onSaveCase: (updated: LoanCase) => Promise<void>;
  onSaveQuickNotes: (next: QuickNote[]) => Promise<void>;
  onConvertNoteToCase: (note: QuickNote) => Promise<void>;
  onOpenPipelineForCase: (caseId: string) => void;
  onBack: () => void;
  onOpenAi: () => void;
}

export function CustomerNotesView({
  loanCases,
  quickNotes,
  onSaveCase,
  onSaveQuickNotes,
  onConvertNoteToCase,
  onOpenPipelineForCase,
  onBack,
  onOpenAi,
}: CustomerNotesViewProps) {
  const [subTab, setSubTab] = useState<'CASES' | 'QUICK'>('CASES');
  const [noteName, setNoteName] = useState('');
  const [notePhone, setNotePhone] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const activeCases = loanCases.filter((c) => c.status === 'ACTIVE');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const handleAddQuickNote = async () => {
    if (!noteContent.trim() && !noteName.trim()) return;
    const item: QuickNote = {
      id: `note_${Date.now()}`,
      customerName: noteName.trim() || 'Khách hàng mới',
      phone: notePhone.trim(),
      content: noteContent.trim(),
      pinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveQuickNotes([item, ...quickNotes]);
    setNoteName('');
    setNotePhone('');
    setNoteContent('');
    showToast('Đã lưu ghi chú nhanh.');
  };

  const handleCopyAgreedZalo = async (c: LoanCase) => {
    const lines = [
      `Em chào Anh/Chị ${c.customerName}, em gửi lại các thông tin đã trao đổi chốt để mình chuẩn bị hồ sơ vay vốn Agribank:`,
      `- Số tiền vay dự kiến: ${formatVND(c.loanAmount)} | Thời hạn: ${c.termMonths} tháng`,
      `- Lãi suất dự kiến: ${c.promoRate}%/năm (${c.promoMonths}T đầu), sau ưu đãi dự kiến ${c.regularRate}%/năm`,
      c.agreedTerms.collateralDesc ? `- TSBD dự kiến: ${c.agreedTerms.collateralDesc}` : '',
      c.agreedTerms.feeAndInsurance ? `- Phí / Bảo hiểm: ${c.agreedTerms.feeAndInsurance}` : '',
      c.agreedTerms.appointmentDate
        ? `- Lịch hẹn nộp hồ sơ: ${formatDateVN(c.agreedTerms.appointmentDate)}`
        : '',
      c.agreedTerms.missingDocsNote
        ? `- Giấy tờ cần bổ sung: ${c.agreedTerms.missingDocsNote}`
        : '',
      c.agreedTerms.extraNote ? `- Ghi chú thêm: ${c.agreedTerms.extraNote}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId(null), 1800);
      showToast('Đã copy nội dung đã chốt gửi Zalo.');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  const sortedNotes = quickNotes.slice().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col safe-bottom">
      <header className="sticky top-0 z-30 bg-[#8B1D3B] text-white px-3 md:px-5 py-3 safe-top shadow-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/15 active:bg-white/25 text-xs md:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <h1 className="text-sm md:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-300 hidden sm:inline" />
              2. Note đã chốt với KH
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenAi}
            className="px-2.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1"
          >
            <Sparkles className="w-4 h-4" />
            <span>Hỏi AI</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <div className="bg-white border-b border-slate-200 px-3 md:px-5 py-2 sticky top-[56px] z-20">
        <div className="max-w-5xl mx-auto grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSubTab('CASES')}
            className={`py-2 px-3 rounded-xl text-xs md:text-sm font-bold ${
              subTab === 'CASES' ? 'bg-[#8B1D3B] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Điều khoản theo Hồ sơ ({activeCases.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('QUICK')}
            className={`py-2 px-3 rounded-xl text-xs md:text-sm font-bold ${
              subTab === 'QUICK' ? 'bg-[#8B1D3B] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Ghi chú nhanh độc lập ({quickNotes.length})
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-5 py-4 space-y-4">
        {subTab === 'CASES' && (
          <>
            {activeCases.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center space-y-2">
                <div className="font-bold text-sm text-slate-800">
                  Chưa có Hồ sơ KH nào đang chốt
                </div>
                <p className="text-xs text-slate-500">
                  Bạn có thể bấm <b>"Chốt & Tạo Hồ sơ"</b> từ Nút 1 hoặc tạo ở tab{' '}
                  <b>Ghi chú nhanh độc lập</b> bên cạnh rồi chuyển sang Hồ sơ 9 bước.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {activeCases.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-extrabold text-base text-slate-900">
                          {c.customerName}
                        </h2>
                        <div className="text-xs text-slate-600 tabular-nums">
                          Vay <b>{formatMillionOrBillion(c.loanAmount)}</b> • {c.termMonths}T • LS{' '}
                          {c.promoRate}% ({c.promoMonths}T đầu)
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyAgreedZalo(c)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-sky-700 flex items-center gap-1"
                        >
                          {copiedId === c.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Copy Zalo
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPipelineForCase(c.id)}
                          className="px-3 py-1.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1"
                        >
                          Tiến độ 9 bước
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={c.agreedTerms.collateralDesc}
                        onChange={(e) =>
                          onSaveCase({
                            ...c,
                            agreedTerms: { ...c.agreedTerms, collateralDesc: e.target.value },
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        placeholder="TSBD dự kiến (Sổ đỏ thửa..., ô tô...)"
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base"
                      />
                      <input
                        type="text"
                        value={c.agreedTerms.feeAndInsurance}
                        onChange={(e) =>
                          onSaveCase({
                            ...c,
                            agreedTerms: { ...c.agreedTerms, feeAndInsurance: e.target.value },
                            updatedAt: new Date().toISOString(),
                          })
                        }
                        placeholder="Phí thẩm định, công chứng, bảo hiểm..."
                        className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base"
                      />
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                          Lịch hẹn nộp hồ sơ / ký
                        </label>
                        <input
                          type="date"
                          value={c.agreedTerms.appointmentDate}
                          onChange={(e) =>
                            onSaveCase({
                              ...c,
                              agreedTerms: { ...c.agreedTerms, appointmentDate: e.target.value },
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                          Giấy tờ khách còn nợ / cần bổ sung
                        </label>
                        <input
                          type="text"
                          value={c.agreedTerms.missingDocsNote}
                          onChange={(e) =>
                            onSaveCase({
                              ...c,
                              agreedTerms: { ...c.agreedTerms, missingDocsNote: e.target.value },
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          placeholder="VD: Sao kê lương 6T, ĐKKH bản chính..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base"
                        />
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={c.agreedTerms.extraNote}
                      onChange={(e) =>
                        onSaveCase({
                          ...c,
                          agreedTerms: { ...c.agreedTerms, extraNote: e.target.value },
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      placeholder="Ghi chú các việc đã chốt khác với khách hàng..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-base"
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {subTab === 'QUICK' && (
          <div className="space-y-4">
            <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
                + Tạo ghi chú nhanh khi trao đổi với khách
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={noteName}
                  onChange={(e) => setNoteName(e.target.value)}
                  placeholder="Tên khách hàng..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
                <input
                  type="tel"
                  value={notePhone}
                  onChange={(e) => setNotePhone(e.target.value)}
                  placeholder="Số điện thoại (tùy chọn)..."
                  className="px-3 py-2 rounded-xl border border-slate-300 text-base"
                />
              </div>
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Ghi nhanh nhu cầu vay, tài sản, lãi suất dự kiến, giấy tờ hẹn gửi..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
              <button
                type="button"
                onClick={handleAddQuickNote}
                className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Lưu ghi chú nhanh
              </button>
            </section>

            <div className="space-y-2.5">
              {sortedNotes.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-3.5 shadow-sm space-y-2 ${
                    n.pinned ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-slate-900">
                        {n.customerName}{' '}
                        {n.phone && (
                          <a href={`tel:${n.phone}`} className="text-xs text-emerald-700 ml-1">
                            ({n.phone})
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatDateVN(n.updatedAt.slice(0, 10))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveQuickNotes(
                            quickNotes.map((x) =>
                              x.id === n.id ? { ...x, pinned: !x.pinned } : x
                            )
                          )
                        }
                        className={`p-1.5 rounded-lg ${
                          n.pinned ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                        }`}
                        title="Ghim"
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveQuickNotes(quickNotes.filter((x) => x.id !== n.id))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{n.content}</p>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onConvertNoteToCase(n)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center gap-1"
                    >
                      Chuyển thành Hồ sơ 9 bước
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
