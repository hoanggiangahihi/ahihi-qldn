import { useRef } from 'react';
import {
  Calculator,
  FileText,
  ListChecks,
  Wallet,
  ShieldCheck,
  Percent,
  Eye,
  EyeOff,
  Sparkles,
  Settings,
  Lock,
  Upload,
  RefreshCw,
} from 'lucide-react';
import type { PortfolioKpi, ScopeMode, SyncMeta } from '../types/loan';
import type { PostLoanSummary } from '../utils/postLoanEngine';
import { formatDateVN, formatMillionOrBillion } from '../utils/vn';

export type ActiveRoute = 'HOME' | 'BTN1' | 'BTN2' | 'BTN3' | 'BTN4' | 'BTN5' | 'BTN6';

interface HomeDashboardProps {
  scope: ScopeMode;
  onChangeScope: (s: ScopeMode) => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  pinEnabled: boolean;
  onLockNow: () => void;
  onNavigate: (route: ActiveRoute) => void;
  onOpenAi: () => void;
  onOpenSettings: () => void;
  onImportLocalFiles: (files: FileList) => Promise<void>;
  onSyncDrive: () => Promise<void>;
  hasGasConfigured: boolean;
  syncing: boolean;
  kpi: PortfolioKpi;
  syncMeta: SyncMeta | null;
  todayISO: string;
  hasData: boolean;
  savedPlansCount: number;
  postLoanSummary: PostLoanSummary;
  notesCount: number;
  activeCasesCount: number;
  promoCount: number;
}

export function HomeDashboard({
  scope,
  onChangeScope,
  privacyMode,
  onTogglePrivacy,
  pinEnabled,
  onLockNow,
  onNavigate,
  onOpenAi,
  onOpenSettings,
  onImportLocalFiles,
  onSyncDrive,
  hasGasConfigured,
  syncing,
  kpi,
  syncMeta,
  todayISO,
  hasData,
  savedPlansCount,
  postLoanSummary,
  notesCount,
  activeCasesCount,
  promoCount,
}: HomeDashboardProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col safe-bottom">
      {/* Top Bar */}
      <header className="bg-[#8B1D3B] text-white px-4 pt-3 pb-4 safe-top shadow-md">
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-lg md:text-xl font-extrabold tracking-tight">
                AHihi QLDN Cá Nhân
              </h1>
              <p className="text-xs text-rose-100">
                Hôm nay: {formatDateVN(todayISO)}
                {syncMeta ? ` • Nạp ${syncMeta.fileNames[0] || 'dữ liệu'}` : ' • Chưa nạp dữ liệu'}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePrivacy}
                title={privacyMode ? 'Hiện số liệu' : 'Ẩn số liệu nhạy cảm'}
                className="p-2.5 rounded-xl bg-white/15 active:bg-white/25"
              >
                {privacyMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onOpenAi}
                title="Hỏi AI"
                className="px-2.5 py-2 rounded-xl bg-amber-400 text-slate-900 font-bold text-xs flex items-center gap-1"
              >
                <Sparkles className="w-4 h-4" />
                <span className="hidden sm:inline">Hỏi AI</span>
              </button>
              {hasGasConfigured && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={onSyncDrive}
                  title="Đồng bộ Google Drive"
                  className="p-2.5 rounded-xl bg-white/15 active:bg-white/25 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                title="Cài đặt & Nạp file"
                className="p-2.5 rounded-xl bg-white/15 active:bg-white/25"
              >
                <Settings className="w-4 h-4" />
              </button>
              {pinEnabled && (
                <button
                  type="button"
                  onClick={onLockNow}
                  title="Khóa nhanh"
                  className="p-2.5 rounded-xl bg-white/15 active:bg-white/25"
                >
                  <Lock className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Scope Toggle + Quick Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-black/20 p-1">
              <button
                type="button"
                onClick={() => onChangeScope('MINE')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  scope === 'MINE' ? 'bg-white text-[#8B1D3B]' : 'text-rose-100'
                }`}
              >
                Của tôi
              </button>
              <button
                type="button"
                onClick={() => onChangeScope('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  scope === 'ALL' ? 'bg-white text-[#8B1D3B]' : 'text-rose-100'
                }`}
              >
                Toàn PGD
              </button>
            </div>

            {hasData && (
              <div className="flex items-center gap-2 text-xs font-semibold tabular-nums">
                <span className="px-2.5 py-1 rounded-lg bg-white/15">
                  {kpi.totalCustomers} KH • {formatMillionOrBillion(kpi.totalBalance, privacyMode)}
                </span>
                {kpi.overdueLdss > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-red-500 text-white">
                    🔴 {kpi.overdueLdss} quá hạn
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-4">
        {/* Banner hướng dẫn nạp nhanh file nếu chưa có dữ liệu */}
        {!hasData && (
          <div className="bg-white rounded-3xl border-2 border-dashed border-rose-300 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <h2 className="font-bold text-base text-[#8B1D3B]">
                Chưa có dữ liệu Sao kê dư nợ
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Chọn file <code>SK DN ... .XLS</code> (có thể chọn kèm{' '}
                <code>Goc/Lai den han_lnma01.XLS</code>) ngay trên máy để trải nghiệm Nút 4 lập
                tức, hoặc kết nối Google Drive trong Cài đặt.
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".xls,.xlsx,.XLS,.XLSX"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportLocalFiles(e.target.files);
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="shrink-0 w-full sm:w-auto px-4 py-3 rounded-2xl bg-[#8B1D3B] text-white text-sm font-bold flex items-center justify-center gap-2 active:bg-[#6E142D]"
            >
              <Upload className="w-4 h-4" />
              Chọn file .XLS ngay
            </button>
          </div>
        )}

        {/* Grid 6 nút bấm TO */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 md:gap-4">
          {/* Nút 1 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN1')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-sky-700 to-sky-900 text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-sky-200 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center">
                <Calculator className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                1. Dự kiến khoản vay & Trả nợ
              </div>
              <div className="text-xs text-sky-100 mt-1 line-clamp-2">
                {savedPlansCount > 0
                  ? `${savedPlansCount} phương án đã lưu • Tính vay & hồ sơ`
                  : 'Tính gốc lãi, khả năng trả nợ & xuất Zalo/Excel'}
              </div>
            </div>
          </button>

          {/* Nút 2 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN2')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-amber-600 to-orange-700 text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-amber-200 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-200 flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                2. Note đã chốt với khách hàng
              </div>
              <div className="text-xs text-amber-100 mt-1 line-clamp-2">
                {notesCount > 0
                  ? `${notesCount} ghi chú nhanh • Điều khoản theo hồ sơ`
                  : 'Ghi chú nhanh & chốt điều kiện làm hồ sơ'}
              </div>
            </div>
          </button>

          {/* Nút 3 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN3')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-indigo-700 to-blue-800 text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-indigo-200 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center">
                <ListChecks className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                3. Tiến độ cho vay (9 bước)
              </div>
              <div className="text-xs text-indigo-100 mt-1 line-clamp-2">
                {activeCasesCount > 0
                  ? `${activeCasesCount} hồ sơ đang chạy • Bổ sung dần`
                  : 'Checklist 9 bước & nhắc giấy tờ Zalo'}
              </div>
            </div>
          </button>

          {/* Nút 4 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN4')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-[#8B1D3B] to-[#6E142D] text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-rose-300 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between gap-1">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center">
                <Wallet className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                4. Quản lý toàn bộ khoản vay
              </div>
              {hasData ? (
                <div className="flex flex-wrap gap-1 mt-1.5 text-[11px] font-bold tabular-nums">
                  <span className="px-1.5 py-0.5 rounded bg-red-500/90">
                    Quá hạn {kpi.overdueLdss}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                    Tháng này {kpi.thisMonthLdss}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-white/20">
                    LAV {kpi.expiringLavs}
                  </span>
                </div>
              ) : (
                <div className="text-xs text-rose-100 mt-1">
                  LDS đến hạn, LAV hết hạn & Xuất Excel
                </div>
              )}
            </div>
          </button>

          {/* Nút 5 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN5')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-emerald-700 to-teal-800 text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-emerald-200 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                5. Việc sau cho vay
              </div>
              {postLoanSummary.totalUrgent > 0 ? (
                <div className="flex flex-wrap gap-1 mt-1.5 text-[11px] font-bold tabular-nums">
                  {postLoanSummary.check30Urgent > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                      KT30d {postLoanSummary.check30Urgent}
                    </span>
                  )}
                  {postLoanSummary.revalUrgent > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-red-500/90">
                      ĐGL {postLoanSummary.revalUrgent}
                    </span>
                  )}
                  {postLoanSummary.insuranceUrgent +
                    postLoanSummary.periodicUrgent +
                    postLoanSummary.pendingDocsUrgent >
                    0 && (
                    <span className="px-1.5 py-0.5 rounded bg-white/20">
                      Khác{' '}
                      {postLoanSummary.insuranceUrgent +
                        postLoanSummary.periodicUrgent +
                        postLoanSummary.pendingDocsUrgent}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-xs text-emerald-100 mt-1 line-clamp-2">
                  KT 30 ngày, ĐGL 12 tháng, BH TSBD & hồ sơ nợ
                </div>
              )}
            </div>
          </button>

          {/* Nút 6 — ĐÃ HOÀN THIỆN */}
          <button
            type="button"
            onClick={() => onNavigate('BTN6')}
            className="min-h-[144px] md:min-h-[164px] bg-gradient-to-br from-purple-700 to-fuchsia-800 text-white rounded-3xl p-4 text-left flex flex-col justify-between shadow-md ring-2 ring-purple-200 active:scale-[0.98] transition-transform"
          >
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-amber-300 flex items-center justify-center">
                <Percent className="w-6 h-6" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
                Sẵn sàng
              </span>
            </div>
            <div>
              <div className="font-bold text-sm md:text-base leading-snug">
                6. Gói vay ưu đãi & Lãi suất
              </div>
              <div className="text-xs text-purple-100 mt-1 line-clamp-2">
                {promoCount} gói đang lưu • Đưa thẳng vào Nút 1
              </div>
            </div>
          </button>
        </div>
      </main>
    </div>
  );
}
