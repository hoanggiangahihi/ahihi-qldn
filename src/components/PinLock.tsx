import { useState } from 'react';
import { Lock, Delete } from 'lucide-react';

interface PinLockProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function PinLock({ expectedPin, onUnlock }: PinLockProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError(false);

    if (next.length === 6) {
      if (next === expectedPin) {
        setTimeout(onUnlock, 80);
      } else {
        setError(true);
        setTimeout(() => {
          setPin('');
        }, 450);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#BA2045] via-[#9E1738] to-[#6E0F27] text-white flex flex-col items-center justify-center px-6 safe-top safe-bottom">
      <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center mb-4 border border-white/25">
        <Lock className="w-8 h-8 text-amber-300" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight">AHi_Giang</h1>
      <p className="text-sm text-rose-100 mt-1 mb-6">Nhập mã PIN 6 số để mở dữ liệu</p>

      <div className="flex items-center gap-3 mb-3">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-full border-2 transition-all ${
              error
                ? 'border-red-300 bg-red-400'
                : idx < pin.length
                  ? 'border-amber-300 bg-amber-300 scale-110'
                  : 'border-white/50 bg-transparent'
            }`}
          />
        ))}
      </div>

      <div className="h-5 mb-4 text-xs text-amber-200 font-medium">
        {error ? 'Mã PIN không đúng, vui lòng thử lại.' : ''}
      </div>

      <div className="grid grid-cols-3 gap-4 w-full max-w-[280px]">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="h-16 rounded-2xl bg-white/15 active:bg-white/30 text-2xl font-semibold flex items-center justify-center transition-colors"
          >
            {d}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-16 rounded-2xl bg-white/15 active:bg-white/30 text-2xl font-semibold flex items-center justify-center transition-colors"
        >
          0
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Xóa số"
          className="h-16 rounded-2xl bg-white/10 active:bg-white/25 flex items-center justify-center transition-colors"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
