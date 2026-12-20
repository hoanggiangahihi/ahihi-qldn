import { useRef, useState } from 'react';
import {
  X,
  Upload,
  Cloud,
  Lock,
  Sparkles,
  UserCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { AppSettings } from '../types/loan';
import { pingGas } from '../utils/gasClient';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  isViewer: boolean;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onImportLocalFiles: (files: FileList) => Promise<string>;
  onSyncDrive: (draftSettings?: AppSettings) => Promise<string>;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  isViewer,
  onSaveSettings,
  onImportLocalFiles,
  onSyncDrive,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSave = async () => {
    if (draft.pinEnabled && !/^\d{6}$/.test(draft.pinCode)) {
      setStatusMsg({ type: 'err', text: 'Mã PIN phải gồm đúng 6 chữ số.' });
      return;
    }
    setBusy(true);
    try {
      await onSaveSettings(draft);
      setStatusMsg({ type: 'ok', text: 'Đã lưu cài đặt thành công.' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi lưu cài đặt.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePing = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await pingGas(draft.gasUrl, draft.gasApiKey);
      if (res.role) {
        const nextDraft: AppSettings = { ...draft, accessRole: res.role };
        setDraft(nextDraft);
        await onSaveSettings(nextDraft);
      }
      setStatusMsg({ type: 'ok', text: res.message || 'Kết nối Apps Script thành công!' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi kết nối.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDriveSync = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onSaveSettings(draft);
      const msg = await onSyncDrive(draft);
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi đồng bộ Drive.' });
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await onImportLocalFiles(files);
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi đọc file XLS.' });
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 md:p-6">
      <div className="w-full max-w-xl max-h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#8B1D3B] text-white flex items-center justify-between">
          <h2 className="font-bold text-base">Cài đặt & Nạp dữ liệu</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/15 hover:bg-white/25"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div
            className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              isViewer
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-rose-50 border-rose-200 text-[#8B1D3B]'
            }`}
          >
            <span>
              {isViewer
                ? '👁️ Đang dùng Chế độ Chỉ xem — Lãnh đạo PGD (Mục 1, 4, 6)'
                : '🔑 Đang dùng Chế độ Chủ sở hữu (Toàn quyền 6 mục)'}
            </span>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-2xl text-xs font-medium flex items-start gap-2 ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                  : 'bg-red-50 text-red-900 border border-red-200'
              }`}
            >
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {/* 1. Nhập file .XLS trực tiếp */}
          {!isViewer && (
            <section className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-sm text-[#8B1D3B]">
                <Upload className="w-4 h-4" />
                Nạp nhanh từ file .XLS trên máy (Dùng thử ngay)
              </div>
              <p className="text-xs text-slate-600">
                Chọn 1 hoặc nhiều file cùng lúc (<code>SK DN</code>, <code>Goc den han</code>,{' '}
                <code>Lai den han</code>). Dữ liệu được xử lý ngay trên thiết bị, không gửi ra ngoài.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xls,.xlsx,.XLS,.XLSX"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#8B1D3B] text-white text-sm font-semibold active:bg-[#6E142D] disabled:opacity-50"
              >
                {busy ? 'Đang xử lý...' : 'Chọn file .XLS / .XLSX từ thiết bị'}
              </button>
            </section>
          )}

          {/* 2. Kết nối Google Drive / Apps Script */}
          <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
              <Cloud className="w-4 h-4 text-sky-600" />
              Đồng bộ Google Drive (Apps Script cá nhân)
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                URL Web App Google Apps Script
              </label>
              <input
                type="url"
                value={draft.gasUrl}
                onChange={(e) => setDraft({ ...draft, gasUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                Mã khóa bí mật (API Key Chủ sở hữu hoặc Key Chỉ xem Trưởng/Phó phòng)
              </label>
              <input
                type="password"
                value={draft.gasApiKey}
                onChange={(e) => setDraft({ ...draft, gasApiKey: e.target.value })}
                placeholder="Nhập API Key bí mật..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy || !draft.gasUrl}
                onClick={handlePing}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                Kiểm tra kết nối
              </button>
              <button
                type="button"
                disabled={busy || !draft.gasUrl}
                onClick={handleDriveSync}
                className="flex-1 py-2 px-3 rounded-xl bg-sky-600 text-white text-xs font-semibold disabled:opacity-40"
              >
                {isViewer ? 'Đồng bộ dữ liệu từ Drive' : 'Quét Drive & Đồng bộ'}
              </button>
            </div>
          </section>

          {/* 3. Cấu hình CBTD */}
          {!isViewer && (
            <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <UserCheck className="w-4 h-4 text-[#8B1D3B]" />
                Thông tin Cán bộ tín dụng (lọc chế độ "Của tôi")
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mã CBTD (Officeruser)
                  </label>
                  <input
                    type="text"
                    value={draft.officerCode}
                    onChange={(e) => setDraft({ ...draft, officerCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Họ tên CBTD
                  </label>
                  <input
                    type="text"
                    value={draft.officerName}
                    onChange={(e) => setDraft({ ...draft, officerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
                  />
                </div>
              </div>
            </section>
          )}

          {/* 4. Trợ lý AI */}
          <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Trợ lý Hỏi AI (Google Gemini API)
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Gemini API Key (tạo miễn phí tại aistudio.google.com)
              </label>
              <input
                type="password"
                value={draft.geminiApiKey}
                onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
                placeholder="AIza..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={draft.aiAnonymizeDefault}
                onChange={(e) => setDraft({ ...draft, aiAnonymizeDefault: e.target.checked })}
                className="w-4 h-4 accent-[#8B1D3B]"
              />
              Mặc định ẩn danh tên khách hàng & CIF khi hỏi AI
            </label>
          </section>

          {/* 5. Mã PIN bảo vệ */}
          <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <Lock className="w-4 h-4 text-slate-700" />
                Khóa màn hình bằng mã PIN 6 số
              </div>
              <input
                type="checkbox"
                checked={draft.pinEnabled}
                onChange={(e) => setDraft({ ...draft, pinEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#8B1D3B]"
              />
            </div>
            {draft.pinEnabled && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Đặt mã PIN (6 chữ số)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={draft.pinCode}
                  onChange={(e) =>
                    setDraft({ ...draft, pinCode: e.target.value.replace(/\D/g, '').slice(0, 6) })
                  }
                  placeholder="Ví dụ: 123456"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base tracking-widest"
                />
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-[#8B1D3B] text-white text-sm font-semibold disabled:opacity-50"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
}
