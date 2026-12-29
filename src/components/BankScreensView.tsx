import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Monitor, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import type { BankScreenItem } from '../types/workflow';
import { removeDiacritics } from '../utils/vn';

interface BankScreensViewProps {
  readOnly?: boolean;
  screens: BankScreenItem[];
  initialSearch?: string;
  onSaveScreens: (next: BankScreenItem[]) => Promise<void>;
  onBack: () => void;
}

const CATEGORIES = ['Thấu chi', 'Cho vay', 'TSBD', 'Chứng từ / In ấn', 'Khác'];

export function BankScreensView({
  readOnly = false,
  screens,
  initialSearch = '',
  onSaveScreens,
  onBack,
}: BankScreensViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [filter, setFilter] = useState('ALL');
  const [editId, setEditId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2200);
  };

  const allCategories = useMemo(() => {
    const extra = screens.map((s) => s.category).filter((c) => c && !CATEGORIES.includes(c));
    return [...CATEGORIES, ...Array.from(new Set(extra))];
  }, [screens]);

  const visible = useMemo(() => {
    const q = removeDiacritics(search);
    return screens
      .filter((s) => {
        if (filter === 'PINNED' && !s.pinned) return false;
        if (filter !== 'ALL' && filter !== 'PINNED' && s.category !== filter) return false;
        if (!q) return true;
        return removeDiacritics(`${s.code} ${s.title} ${s.note} ${s.category}`).includes(q);
      })
      .slice()
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return a.code.localeCompare(b.code);
      });
  }, [screens, search, filter]);

  const resetForm = () => {
    setEditId(null);
    setCode('');
    setTitle('');
    setCategory(CATEGORIES[0]);
    setNote('');
  };

  const handleSubmit = async () => {
    if (!code.trim() && !title.trim()) return;
    const now = new Date().toISOString();
    if (editId) {
      await onSaveScreens(
        screens.map((s) =>
          s.id === editId
            ? { ...s, code: code.trim().toUpperCase(), title: title.trim(), category, note: note.trim(), updatedAt: now }
            : s
        )
      );
      showToast('Đã cập nhật màn hình.');
    } else {
      const item: BankScreenItem = {
        id: `screen_${Date.now()}`,
        code: code.trim().toUpperCase(),
        title: title.trim(),
        category,
        note: note.trim(),
        pinned: false,
        createdAt: now,
        updatedAt: now,
      };
      await onSaveScreens([item, ...screens]);
      showToast('Đã thêm màn hình.');
    }
    resetForm();
  };

  const startEdit = (s: BankScreenItem) => {
    setEditId(s.id);
    setCode(s.code);
    setTitle(s.title);
    setCategory(s.category || CATEGORIES[0]);
    setNote(s.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopy = async (s: BankScreenItem) => {
    try {
      await navigator.clipboard.writeText(s.code);
      setCopied(s.id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      showToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      <header className="sticky top-0 z-30 glass-header-3d text-white px-3 md:px-5 py-3 safe-top">
        <div className="max-w-5xl mx-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2.5 py-2 glass-header-btn text-xs md:text-sm font-bold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Trang chủ</span>
          </button>
          <h1 className="text-sm md:text-lg font-extrabold tracking-tight flex items-center gap-1.5">
            <Monitor className="w-4 h-4 text-amber-300 hidden sm:inline" />
            7. Các màn hình ít dùng
          </h1>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-3 md:px-5 py-4 pb-28 space-y-4">
        {!readOnly && (
          <section className="glass-surface-card rounded-3xl p-4 space-y-2.5">
            <div className="text-xs font-extrabold uppercase text-[#8B1D3B]">
              {editId ? 'Sửa màn hình' : '+ Thêm màn hình phần mềm ngân hàng'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Mã màn hình (VD: DPCB20)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-base font-mono"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên chức năng (VD: Tất toán thấu chi)"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
            >
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú cách thao tác, lưu ý khi dùng..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
            />
            <div className="flex justify-end gap-2">
              {editId && (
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
                onClick={handleSubmit}
                className="px-4 py-2 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {editId ? 'Cập nhật' : 'Lưu màn hình'}
              </button>
            </div>
          </section>
        )}

        <section className="glass-surface-card rounded-3xl p-3 space-y-1.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã (DPCB20...), tên chức năng, ghi chú..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200/80 bg-white/80 text-base focus:outline-none focus:border-[#8B1D3B]"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto py-1.5 px-1">
            {[['ALL', 'Tất cả'], ['PINNED', 'Đã ghim'], ...allCategories.map((c) => [c, c])].map(
              ([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`shrink-0 px-3.5 py-1.5 text-xs font-bold ${
                    filter === key ? 'glass-pill-active' : 'glass-pill'
                  }`}
                >
                  {label}
                </button>
              )
            )}
          </div>
        </section>

        {visible.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Chưa có màn hình nào khớp.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visible.map((s) => (
              <div
                key={s.id}
                className={`rounded-2xl border p-3.5 shadow-sm space-y-2 ${
                  s.pinned ? 'bg-amber-50/70 border-amber-300' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-extrabold text-lg text-[#8B1D3B] tracking-wide">
                      {s.code || '—'}
                    </div>
                    <div className="font-bold text-sm text-slate-900">{s.title}</div>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                      {s.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(s)}
                      title="Copy mã"
                      className="p-1.5 rounded-lg text-sky-700"
                    >
                      {copied === s.id ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveScreens(
                              screens.map((x) =>
                                x.id === s.id
                                  ? { ...x, pinned: !x.pinned, updatedAt: new Date().toISOString() }
                                  : x
                              )
                            )
                          }
                          title="Ghim"
                          className={`p-1.5 rounded-lg ${
                            s.pinned ? 'bg-amber-400 text-slate-950' : 'text-slate-400'
                          }`}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(s)}
                          title="Sửa"
                          className="p-1.5 text-slate-500"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Xóa màn hình ${s.code}?`)) {
                              onSaveScreens(screens.filter((x) => x.id !== s.id));
                            }
                          }}
                          title="Xóa"
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {s.note && (
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{s.note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
