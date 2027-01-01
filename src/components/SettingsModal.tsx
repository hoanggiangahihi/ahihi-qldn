import { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Cloud,
  Lock,
  Sparkles,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Download,
  RefreshCw,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import type { AccessRole, AppSettings } from '../types/loan';
import { pingGas } from '../utils/gasClient';
import { getStoragePersistenceStatus } from '../utils/localVault';
import { formatDateVN } from '../utils/vn';

export interface PersonalBackupStats {
  savedPlans: number;
  quickNotes: number;
  loanCases: number;
  postLoanItems: number;
  loanNotes: number;
  lastBackupAt: string | null;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  accessRole: AccessRole;
  isViewer: boolean;
  backupStats: PersonalBackupStats;
  appVersion: string;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onImportLocalFiles: (files: FileList) => Promise<string>;
  onSyncDrive: (draftSettings?: AppSettings) => Promise<string>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File, mode: 'MERGE' | 'OVERWRITE') => Promise<string>;
  onSwitchToShared: () => Promise<void>;
  onCheckUpdate: () => Promise<string>;
}

export function SettingsModal({
  open,
  onClose,
  settings,
  accessRole,
  isViewer,
  backupStats,
  appVersion,
  onSaveSettings,
  onImportLocalFiles,
  onSyncDrive,
  onExportBackup,
  onImportBackup,
  onSwitchToShared,
  onCheckUpdate,
}: SettingsModalProps) {
  const isShared = accessRole === 'SHARED';
  const isOwner = accessRole === 'OWNER';

  const [draft, setDraft] = useState<AppSettings>(settings);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreMode, setRestoreMode] = useState<'MERGE' | 'OVERWRITE'>('MERGE');
  const [persistInfo, setPersistInfo] = useState<{ supported: boolean; persisted: boolean }>({
    supported: false,
    persisted: false,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setStatusMsg(null);
      getStoragePersistenceStatus()
        .then((info) => setPersistInfo({ supported: info.supported, persisted: info.persisted }))
        .catch(() => {});
    }
  }, [open, settings.accessRole]);

  if (!open) return null;

  const handleSave = async () => {
    if (draft.pinEnabled && !/^\d{6}$/.test(draft.pinCode)) {
      setStatusMsg({ type: 'err', text: 'Mã PIN phải gồm đúng 6 chữ số.' });
      return;
    }
    setBusy(true);
    try {
      // Giữ nguyên accessRole đã được xác thực, không cho phép tự nâng quyền khi chỉ bấm Lưu
      await onSaveSettings({ ...draft, accessRole });
      setStatusMsg({ type: 'ok', text: 'Đã lưu cài đặt thành công.' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi lưu cài đặt.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePingAndVerify = async () => {
    if (!draft.gasUrl.trim() || !draft.gasApiKey.trim()) {
      setStatusMsg({ type: 'err', text: 'Vui lòng nhập đầy đủ URL Apps Script và API Key.' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await pingGas(draft.gasUrl, draft.gasApiKey);
      const verifiedRole: AccessRole = res.role === 'VIEWER' ? 'VIEWER' : 'OWNER';
      const nextDraft: AppSettings = { ...draft, accessRole: verifiedRole };
      setDraft(nextDraft);
      await onSaveSettings(nextDraft);
      setStatusMsg({
        type: 'ok',
        text:
          res.message ||
          (verifiedRole === 'VIEWER'
            ? 'Đã kích hoạt Chế độ Chỉ xem — Lãnh đạo PGD!'
            : 'Đã mở khóa quyền Chủ sở hữu thành công!'),
      });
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

  const handleExportBackupClick = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await onExportBackup();
      setStatusMsg({
        type: 'ok',
        text: 'Đã xuất file sao lưu (.json). File không chứa khóa API hay mã PIN nên rất an toàn khi lưu trữ.',
      });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi xuất sao lưu.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await onImportBackup(file, restoreMode);
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi khôi phục file sao lưu.',
      });
    } finally {
      setBusy(false);
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const handleCheckUpdateClick = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const msg = await onCheckUpdate();
      setStatusMsg({ type: 'ok', text: msg });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể kiểm tra cập nhật.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchSharedClick = async () => {
    const ok = window.confirm(
      'Chuyển về chế độ Người dùng thường (khóa Nút 4 & 5 và xóa khóa kết nối Drive khỏi máy này)?\n\nDữ liệu ghi chú riêng của Bạn trên thiết bị vẫn được giữ nguyên.'
    );
    if (!ok) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await onSwitchToShared();
      setStatusMsg({
        type: 'ok',
        text: 'Đã chuyển về chế độ Người dùng thường. Nút 4 & 5 đã được khóa lại.',
      });
    } catch (err) {
      setStatusMsg({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi chuyển chế độ.' });
    } finally {
      setBusy(false);
    }
  };

  const lastBackupLabel = backupStats.lastBackupAt
    ? formatDateVN(backupStats.lastBackupAt.slice(0, 10))
    : 'Chưa sao lưu lần nào';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 md:p-6">
      <div className="w-full max-w-xl max-h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#BA2045] to-[#8A1432] text-white flex items-center justify-between border-b border-[#6E0F27]">
          <h2 className="font-bold text-base">
            {isShared ? 'Cài đặt & Sao lưu dữ liệu' : 'Cài đặt & Nạp dữ liệu'}
          </h2>
          <button
            type="button"
            onClick={() => {
              const saved = settings.uiTheme === 'liquid-mono' ? 'liquid-mono' : 'agribank-mono';
              document.documentElement.setAttribute('data-theme', saved);
              onClose();
            }}
            className="p-2 rounded-full glass-header-btn"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Banner vai trò */}
          <div
            className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              isViewer
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : isShared
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-[#AE1C3F]'
            }`}
          >
            <span>
              {isViewer
                ? '👁️ Chế độ Chỉ xem — Lãnh đạo PGD (Mục 1, 4, 6, 7, 8)'
                : isShared
                  ? '👤 Chế độ Người dùng (Mục 1, 2, 3, 6, 7, 8 — Dữ liệu lưu riêng trên thiết bị này)'
                  : '🔑 Chế độ Chủ sở hữu (Toàn quyền 8 mục — Sao kê từ Drive, Ghi chú/Note/Nút 5 lưu riêng trên máy)'}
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

          {/* 0. Giao diện & Màu sắc (Theme) */}
          <section className="p-4 rounded-2xl border-[1.5px] border-[#DECBD0] bg-[#FDF7F8] space-y-2.5">
            <div className="font-bold text-sm text-[#520A1C]">
              Giao diện &amp; Màu sắc (Theme)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const nextDraft = { ...draft, uiTheme: 'agribank-mono' as const };
                  setDraft(nextDraft);
                  document.documentElement.setAttribute('data-theme', 'agribank-mono');
                  try {
                    window.localStorage.setItem('ahihi_ui_theme', 'agribank-mono');
                  } catch {
                    // ignore
                  }
                  await onSaveSettings({ ...nextDraft, accessRole });
                  setStatusMsg({ type: 'ok', text: 'Đã chuyển sang giao diện Agribank Đơn Sắc 3D.' });
                }}
                className={`p-3 rounded-2xl text-left flex items-center gap-3 ${
                  (draft.uiTheme || 'agribank-mono') === 'agribank-mono'
                    ? 'glass-tab-active'
                    : 'glass-tab'
                }`}
              >
                <span className="flex items-center -space-x-1.5 shrink-0">
                  <span className="w-5 h-5 rounded-full bg-[#AE1C3F] border-2 border-white shadow-sm" />
                  <span className="w-5 h-5 rounded-full bg-[#FFFFFF] border-2 border-[#D8B8C1] shadow-sm" />
                  <span className="w-5 h-5 rounded-full bg-[#6E0F27] border-2 border-white shadow-sm" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold truncate">
                    Agribank Đơn Sắc 3D
                  </span>
                  <span
                    className={`block text-[10px] truncate ${
                      (draft.uiTheme || 'agribank-mono') === 'agribank-mono'
                        ? 'text-rose-100'
                        : 'text-[#614C52]'
                    }`}
                  >
                    Mặc định • Sứ trắng &amp; Đỏ đô
                  </span>
                </span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const nextDraft = { ...draft, uiTheme: 'liquid-mono' as const };
                  setDraft(nextDraft);
                  document.documentElement.setAttribute('data-theme', 'liquid-mono');
                  try {
                    window.localStorage.setItem('ahihi_ui_theme', 'liquid-mono');
                  } catch {
                    // ignore
                  }
                  await onSaveSettings({ ...nextDraft, accessRole });
                  setStatusMsg({ type: 'ok', text: 'Đã chuyển sang giao diện Kính chảy Đơn sắc.' });
                }}
                className={`p-3 rounded-2xl text-left flex items-center gap-3 ${
                  draft.uiTheme === 'liquid-mono' ? 'glass-tab-active' : 'glass-tab'
                }`}
              >
                <span className="flex items-center -space-x-1.5 shrink-0">
                  <span className="w-5 h-5 rounded-full bg-[#C4254B]/90 border-2 border-white/90 shadow-sm" />
                  <span className="w-5 h-5 rounded-full bg-[#AE1C3F]/85 border-2 border-white/90 shadow-sm" />
                  <span className="w-5 h-5 rounded-full bg-[#5E0B20]/95 border-2 border-white/90 shadow-sm" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold truncate">
                    Kính chảy Đơn sắc
                  </span>
                  <span
                    className={`block text-[10px] truncate ${
                      draft.uiTheme === 'liquid-mono' ? 'text-rose-100' : 'text-[#614C52]'
                    }`}
                  >
                    Kính mờ 3D • Đỏ đô Agribank
                  </span>
                </span>
              </button>
            </div>
            <p className="text-[11px] text-[#614C52]">
              Chạm để đổi &amp; lưu ngay giao diện theo tông màu Agribank chuẩn.
            </p>
          </section>

          {/* 1. Bảo vệ & Sao lưu dữ liệu riêng trên máy (hiện cho SHARED & OWNER) */}
          {!isViewer && (
            <section className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
                  <ShieldCheck className="w-4 h-4" />
                  Bảo vệ &amp; Sao lưu dữ liệu riêng trên máy
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    persistInfo.persisted
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {persistInfo.persisted ? 'Bộ nhớ bền vững ✓' : 'Có bản gương dự phòng'}
                </span>
              </div>

              <div className="text-xs text-slate-700 space-y-1">
                <p>
                  Dữ liệu cá nhân của Bạn luôn nằm riêng trên thiết bị này, có <b>bản gương dự phòng tự động</b> chống mất và <b>không bao giờ đồng bộ</b> sang máy khác.
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-emerald-900 pt-0.5">
                  <span>Phương án (1): {backupStats.savedPlans}</span>
                  <span>Note KH (2): {backupStats.quickNotes}</span>
                  <span>Hồ sơ (3): {backupStats.loanCases}</span>
                  {isOwner && <span>Ghi chú (4): {backupStats.loanNotes}</span>}
                  {isOwner && <span>Sau vay (5): {backupStats.postLoanItems}</span>}
                </div>
                <div className="text-[11px] text-slate-500">
                  Sao lưu file gần nhất: <b>{lastBackupLabel}</b>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExportBackupClick}
                  className="py-2.5 px-3 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Xuất file sao lưu (.json)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => backupInputRef.current?.click()}
                  className="py-2.5 px-3 rounded-xl border border-emerald-300 bg-white text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-50 disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  Khôi phục từ file (.json)
                </button>
              </div>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
                <span className="font-semibold">Khi khôi phục:</span>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'MERGE'}
                    onChange={() => setRestoreMode('MERGE')}
                    className="accent-emerald-700"
                  />
                  Gộp thông minh (khuyên dùng)
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'OVERWRITE'}
                    onChange={() => setRestoreMode('OVERWRITE')}
                    className="accent-emerald-700"
                  />
                  Ghi đè toàn bộ
                </label>
              </div>
            </section>
          )}

          {/* 2. Cập nhật ứng dụng từ GitHub */}
          <section className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-sky-600" />
                Phiên bản &amp; Cập nhật từ GitHub
              </div>
              <div className="text-xs text-slate-600">
                Phiên bản hiện tại: <code>{appVersion}</code> • Cập nhật không làm mất dữ liệu riêng.
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckUpdateClick}
              className="px-3.5 py-2 rounded-xl border border-sky-300 bg-white text-sky-800 text-xs font-bold hover:bg-sky-50 disabled:opacity-50"
            >
              Kiểm tra cập nhật
            </button>
          </section>

          {/* 3. Nhập file .XLS trực tiếp (CHỈ OWNER) */}
          {isOwner && (
            <section className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-sm text-[#AE1C3F]">
                <Upload className="w-4 h-4" />
                Nạp nhanh từ file .XLS trên máy
              </div>
              <p className="text-xs text-slate-600">
                Chọn 1 hoặc nhiều file cùng lúc (<code>SK DN</code>, <code>Goc den han</code>,{' '}
                <code>Lai den han</code>, <code>SK TSBD</code>). Dữ liệu xử lý ngay trên thiết bị.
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
                className="w-full py-2.5 px-4 rounded-xl bg-[#AE1C3F] text-white text-sm font-semibold active:bg-[#8A1432] disabled:opacity-50"
              >
                {busy ? 'Đang xử lý...' : 'Chọn file .XLS / .XLSX từ thiết bị'}
              </button>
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
                Gemini API Key (tạo miễn phí tại aistudio.google.com — lưu riêng trên máy này)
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
                className="w-4 h-4 accent-[#AE1C3F]"
              />
              Mặc định ẩn danh tên khách hàng &amp; CIF khi hỏi AI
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
                className="w-5 h-5 accent-[#AE1C3F]"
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

          {/* 6. Cấu hình CBTD (CHỈ OWNER) */}
          {isOwner && (
            <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <UserCheck className="w-4 h-4 text-[#AE1C3F]" />
                Thông tin Cán bộ tín dụng (lọc chế độ &quot;Của tôi&quot;)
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

          {/* 7. Kết nối Google Drive / Mở khóa Chủ sở hữu */}
          {isShared ? (
            <details className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <summary className="cursor-pointer font-bold text-sm text-slate-800 flex items-center gap-2 select-none">
                <Lock className="w-4 h-4 text-[#AE1C3F]" />
                Tôi là Chủ sở hữu / Lãnh đạo PGD (Mở khóa Nút 4 &amp; 5)
              </summary>
              <div className="pt-3 space-y-3">
                <p className="text-xs text-slate-600">
                  Nhập URL Google Apps Script và API Key bí mật để xác thực qua máy chủ. Khi đồng bộ, hệ thống <b>chỉ tải 4 file Sao kê Excel</b> — ghi chú, note KH và Việc sau cho vay luôn nằm riêng trên thiết bị này.
                </p>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    URL Web App Google Apps Script
                  </label>
                  <input
                    type="url"
                    value={draft.gasUrl}
                    onChange={(e) => setDraft({ ...draft, gasUrl: e.target.value })}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    API Key bí mật (Chủ sở hữu hoặc Chỉ xem Lãnh đạo PGD)
                  </label>
                  <input
                    type="password"
                    value={draft.gasApiKey}
                    onChange={(e) => setDraft({ ...draft, gasApiKey: e.target.value })}
                    placeholder="Nhập API Key bí mật..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-base bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !draft.gasUrl || !draft.gasApiKey}
                  onClick={handlePingAndVerify}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#AE1C3F] text-white text-xs font-bold disabled:opacity-40"
                >
                  Xác thực &amp; Kích hoạt quyền
                </button>
              </div>
            </details>
          ) : (
            <section className="p-4 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <Cloud className="w-4 h-4 text-sky-600" />
                Đồng bộ Sao kê từ Google Drive (chỉ đọc 4 file Excel)
              </div>
              <p className="text-[11px] text-slate-600">
                Đồng bộ Drive <b>chỉ cập nhật 4 file Sao kê Excel</b>. Mọi Ghi chú Nút 4, Việc sau cho vay Nút 5, Note chốt KH Nút 2 và Hồ sơ Nút 3 luôn lưu riêng trên thiết bị này, không đồng bộ sang máy khác.
              </p>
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
                  API Key bí mật (Chủ sở hữu hoặc Chỉ xem Lãnh đạo PGD)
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
                  onClick={handlePingAndVerify}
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
                  {isViewer ? 'Đồng bộ dữ liệu Drive' : 'Quét Drive & Đồng bộ Sao kê'}
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSwitchSharedClick}
                className="w-full mt-1 py-2 px-3 rounded-xl border border-rose-200 bg-rose-50 text-[#AE1C3F] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-rose-100 disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                Chuyển về chế độ Người dùng thường (Khóa Nút 4 &amp; 5)
              </button>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#DECBD0] bg-[#FDF7F8] flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              const saved = settings.uiTheme === 'liquid-mono' ? 'liquid-mono' : 'agribank-mono';
              document.documentElement.setAttribute('data-theme', saved);
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl btn-3d-secondary text-sm font-semibold"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl btn-3d-primary text-sm font-semibold"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
}
