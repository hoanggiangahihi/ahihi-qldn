import { ArrowLeft, Sparkles, Clock } from 'lucide-react';

interface ComingSoonViewProps {
  title: string;
  phaseLabel: string;
  highlights: string[];
  onBack: () => void;
  onOpenAi: () => void;
}

export function ComingSoonView({
  title,
  phaseLabel,
  highlights,
  onBack,
  onOpenAi,
}: ComingSoonViewProps) {
  return (
    <div className="min-h-screen liquid-canvas-subtle flex flex-col safe-bottom">
      <header className="glass-header-3d text-white px-4 py-3 safe-top flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 active:bg-white/25 text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Trang chủ
        </button>
        <button
          type="button"
          onClick={onOpenAi}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-900 text-sm font-bold"
        >
          <Sparkles className="w-4 h-4" />
          Hỏi AI
        </button>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto p-4 md:p-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
            <Clock className="w-3.5 h-3.5" />
            Dự kiến triển khai ở {phaseLabel}
          </div>
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-600">
            Tính năng này đã được chốt đặc tả trong <code>QUY_UOC_NGHIEP_VU.md</code> và sẽ được
            xây dựng ngay sau khi Bạn dùng thử và chốt Nút 4 ở Giai đoạn 1:
          </p>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
