import { useState } from 'react';
import {
  Sparkles,
  X,
  ShieldCheck,
  Send,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import type {
  AppSettings,
  PortfolioBreakdown,
  PortfolioKpi,
  Table1Row,
  Table2Row,
} from '../types/loan';
import { askGemini, buildAiContextSummary } from '../utils/aiContext';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  tabName: string;
  kpi: PortfolioKpi;
  table1Rows: Table1Row[];
  table2Rows: Table2Row[];
  breakdown?: PortfolioBreakdown;
  todayISO: string;
  settings: AppSettings;
  onOpenSettings: () => void;
  customContextBuilder?: (anonymize: boolean) => string;
  customPrompts?: string[];
}

const SUGGESTED_PROMPTS = [
  'Tóm tắt những khoản việc gấp nhất cần xử lý hôm nay và thứ tự ưu tiên gọi nhắc nợ.',
  'Phân tích các hợp đồng LAV sắp hết hạn và gợi ý công việc cần chuẩn bị trước.',
  'Soạn giúp tôi 2 mẫu tin nhắn Zalo nhắc nợ (1 mẫu lịch sự nhắc trước hạn, 1 mẫu đôn đốc quá hạn).',
  'Đánh giá nhanh tình hình nợ xấu (Nhóm 3-5), cơ cấu thời hạn và tập trung dư nợ theo ngành kinh tế TT 15/2023.',
];

export function AiAssistantDrawer({
  open,
  onClose,
  tabName,
  kpi,
  table1Rows,
  table2Rows,
  breakdown,
  todayISO,
  settings,
  onOpenSettings,
  customContextBuilder,
  customPrompts,
}: AiAssistantDrawerProps) {
  const [anonymize, setAnonymize] = useState<boolean>(settings.aiAnonymizeDefault);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  if (!open) return null;

  const activePrompts = customPrompts && customPrompts.length > 0 ? customPrompts : SUGGESTED_PROMPTS;

  const contextText = customContextBuilder
    ? customContextBuilder(anonymize)
    : buildAiContextSummary({
        tabName,
        kpi,
        table1Rows,
        table2Rows,
        breakdown,
        anonymize,
        todayISO,
      });

  const handleAsk = async (customQ?: string) => {
    const q = (customQ ?? question).trim();
    if (!q) return;
    if (customQ) setQuestion(customQ);
    setError('');
    setLoading(true);
    try {
      const res = await askGemini(settings.geminiApiKey, settings.geminiModel, contextText, q);
      setAnswer(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gọi Gemini AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPrompt = async () => {
    const q = question.trim() || activePrompts[0];
    const fullPrompt = `Bạn là trợ lý tín dụng ngân hàng. Hãy phân tích dữ liệu dưới đây và trả lời ngắn gọn bằng tiếng Việt:\n\n${contextText}\n\nCâu hỏi: ${q}`;
    try {
      await navigator.clipboard.writeText(fullPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setError('Trình duyệt không cho phép copy tự động.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/50">
      <div className="w-full md:w-[460px] max-h-[88vh] md:max-h-screen bg-white rounded-t-3xl md:rounded-none shadow-2xl flex flex-col safe-bottom">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#8B1D3B] text-white rounded-t-3xl md:rounded-none">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-bold text-base">Hỏi AI — Trợ lý Tín dụng</h2>
              <p className="text-xs text-rose-100">Đang xem: {tabName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/15 hover:bg-white/25"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Công tắc ẩn danh PII */}
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-emerald-950">
                  Ẩn danh dữ liệu khách hàng
                </div>
                <div className="text-xs text-emerald-800">
                  {anonymize
                    ? 'Đang BẬT: Đổi tên thật & số CIF thành KH #1, KH #2 trước khi gửi AI.'
                    : 'Đang TẮT: Gửi kèm tên KH thật trong ngữ cảnh.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnonymize((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-colors ${
                anonymize ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {anonymize ? 'ĐANG BẬT' : 'ĐANG TẮT'}
            </button>
          </div>

          {/* Gợi ý câu hỏi nhanh */}
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Gợi ý hỏi nhanh
            </div>
            <div className="grid grid-cols-1 gap-2">
              {activePrompts.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleAsk(p)}
                  disabled={loading}
                  className="text-left text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 text-slate-700 transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Nếu chưa có API Key */}
          {!settings.geminiApiKey && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                Chưa nhập Gemini API Key (tùy chọn)
              </div>
              <p>
                Bạn có thể bấm <b>Copy Prompt</b> bên dưới để dán thẳng sang trang web Gemini/ChatGPT,
                hoặc nhập Gemini API Key miễn phí trong Cài đặt để hỏi trực tiếp ngay tại đây.
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1 font-semibold text-[#8B1D3B] underline"
              >
                Mở Cài đặt để nhập API Key
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {loading && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-600 animate-pulse">
              Đang phân tích dữ liệu...
            </div>
          )}

          {answer && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-[#8B1D3B] uppercase">Trả lời từ AI</div>
              <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                {answer}
              </div>
            </div>
          )}
        </div>

        {/* Input footer */}
        <div className="p-3 border-t border-slate-200 bg-white space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAsk();
              }}
              placeholder="Nhập câu hỏi cho AI..."
              className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-base focus:outline-none focus:border-[#8B1D3B]"
            />
            <button
              type="button"
              onClick={() => handleAsk()}
              disabled={loading || !question.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#8B1D3B] text-white font-semibold disabled:opacity-40 flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              Hỏi
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="flex-1 py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Đã Copy Prompt (đã ẩn danh)
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Prompt gửi Gemini / ChatGPT web
                </>
              )}
            </button>
            <a
              href="https://gemini.google.com/app"
              target="_blank"
              rel="noreferrer"
              className="py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#8B1D3B] flex items-center gap-1"
            >
              Mở Gemini
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
