import { useMemo, useState } from 'react';
import { Calculator, Edit3, Lock, Save, X } from 'lucide-react';
import type { FtpConfig, RateCustomerSegment } from '../types/rates';
import { calculateNim } from '../utils/ratesEngine';
import { formatDateVN } from '../utils/vn';
import { formatRateVN } from '../utils/workflowEngine';

interface FtpNimTabProps {
  readOnly?: boolean;
  config: FtpConfig;
  onSave: (next: FtpConfig) => Promise<void>;
  onToast: (msg: string) => void;
}

const SEGMENT_LABELS: Record<RateCustomerSegment | 'CHUNG', string> = {
  CA_NHAN: 'Cá nhân',
  TO_CHUC: 'Tổ chức',
  CHUNG: 'Chung',
};

export function FtpNimTab({
  readOnly = false,
  config,
  onSave,
  onToast,
}: FtpNimTabProps) {
  const [nimMode, setNimMode] = useState<'CHO_VAY' | 'HUY_DONG'>('CHO_VAY');
  const [nimSegment, setNimSegment] = useState<RateCustomerSegment>('CA_NHAN');
  const [selectedSellId, setSelectedSellId] = useState<string>('ftp_dn7');
  const [selectedBuyId, setSelectedBuyId] = useState<string>('ftp_nv9');
  const [offeredRateInput, setOfferedRateInput] = useState<string>('7.8');

  const [tableMode, setTableMode] = useState<'SELL' | 'BUY'>('SELL');
  const [tableSegFilter, setTableSegFilter] = useState<'ALL' | RateCustomerSegment | 'CHUNG'>('ALL');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FtpConfig>(config);

  const activeConfig = editing ? draft : config;

  const nimOptions = useMemo(() => {
    if (nimMode === 'CHO_VAY') {
      return activeConfig.sellRows.filter(
        (r) => r.segment === nimSegment || r.segment === 'CHUNG'
      );
    }
    return activeConfig.buyRows.filter(
      (r) => r.segment === nimSegment || r.segment === 'CHUNG'
    );
  }, [activeConfig, nimMode, nimSegment]);

  const activeRowId = useMemo(() => {
    const preferred = nimMode === 'CHO_VAY' ? selectedSellId : selectedBuyId;
    if (nimOptions.some((o) => o.id === preferred)) return preferred;
    return nimOptions[0]?.id || '';
  }, [nimMode, nimOptions, selectedBuyId, selectedSellId]);

  const nimResult = useMemo(() => {
    const parsedRate = Number(offeredRateInput.replace(',', '.')) || 0;
    return calculateNim({
      mode: nimMode,
      rowId: activeRowId,
      offeredRate: parsedRate,
      ftpConfig: activeConfig,
    });
  }, [activeConfig, activeRowId, nimMode, offeredRateInput]);

  const filteredSellRows = useMemo(
    () =>
      activeConfig.sellRows.filter(
        (r) => tableSegFilter === 'ALL' || r.segment === tableSegFilter
      ),
    [activeConfig.sellRows, tableSegFilter]
  );

  const filteredBuyRows = useMemo(
    () =>
      activeConfig.buyRows.filter(
        (r) => tableSegFilter === 'ALL' || r.segment === tableSegFilter
      ),
    [activeConfig.buyRows, tableSegFilter]
  );

  const handleSwitchNimMode = (nextMode: 'CHO_VAY' | 'HUY_DONG') => {
    setNimMode(nextMode);
    setOfferedRateInput(nextMode === 'CHO_VAY' ? '7.8' : '4.7');
  };

  const startEdit = () => {
    setDraft(JSON.parse(JSON.stringify(config)) as FtpConfig);
    setEditing(true);
  };

  const handleSave = async () => {
    const next: FtpConfig = {
      ...draft,
      docRef: draft.docRef.trim(),
      isDraftOldData: false,
      updatedAt: new Date().toISOString(),
    };
    await onSave(next);
    setEditing(false);
    onToast('Đã lưu bảng giá vốn FTP.');
  };

  return (
    <div className="space-y-3.5">
      {/* Banner 100% nội bộ CBTD */}
      <div className="bg-amber-50/90 border border-dashed border-amber-300 rounded-2xl p-3 space-y-1 text-xs text-amber-950">
        <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide text-amber-900 text-[11px]">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Khu vực 100% nội bộ CBTD — Tuyệt đối không gửi khách</span>
        </div>
        <div>
          CV: <b>{activeConfig.docRef || 'Chưa nhập'}</b>
          {activeConfig.effectiveDate ? ` • Hiệu lực: ${formatDateVN(activeConfig.effectiveDate)}` : ''}
          {activeConfig.isDraftOldData && (
            <span className="ml-1.5 inline-block px-2 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10px] font-bold">
              ⏳ Mốc 09/2024 — chờ cập nhật bản mới
            </span>
          )}
        </div>
      </div>

      {/* Khối 1: Tiện ích Tính nhanh NIM */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
            <Calculator className="w-4 h-4 text-[#8B1D3B]" />
            Tính nhanh NIM
          </h2>
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleSwitchNimMode('CHO_VAY')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                nimMode === 'CHO_VAY' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Cho vay (NIM.DN)
            </button>
            <button
              type="button"
              onClick={() => handleSwitchNimMode('HUY_DONG')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                nimMode === 'HUY_DONG' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Huy động (NIM.NV)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Đối tượng</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setNimSegment('CA_NHAN')}
                className={`py-1.5 rounded-lg text-xs font-bold ${
                  nimSegment === 'CA_NHAN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Cá nhân
              </button>
              <button
                type="button"
                onClick={() => setNimSegment('TO_CHUC')}
                className={`py-1.5 rounded-lg text-xs font-bold ${
                  nimSegment === 'TO_CHUC' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Tổ chức
              </button>
            </div>
          </div>

          <div className="sm:col-span-6">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {nimMode === 'CHO_VAY' ? 'Kỳ hạn & Mã FTP Bán' : 'Kỳ hạn & Mã FTP Mua'}
            </label>
            <select
              value={activeRowId}
              onChange={(e) =>
                nimMode === 'CHO_VAY'
                  ? setSelectedSellId(e.target.value)
                  : setSelectedBuyId(e.target.value)
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
            >
              {nimOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.code} • {opt.termLabel} — {formatRateVN(opt.rate)}%/năm
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              {nimMode === 'CHO_VAY' ? 'LSCV chào KH (%)' : 'LS huy động chào (%)'}
            </label>
            <input
              type="number"
              step="0.1"
              value={offeredRateInput}
              onChange={(e) => setOfferedRateInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base tabular-nums"
            />
          </div>
        </div>

        {nimResult && (
          <div
            className={`rounded-2xl p-3.5 border space-y-2 ${
              nimResult.status === 'GOOD'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : nimResult.status === 'WARNING'
                  ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                  : 'bg-rose-50/90 border-rose-200 text-rose-950'
            }`}
          >
            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="bg-white/80 rounded-xl p-2 border border-black/5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  FTP ({nimResult.ftpCode})
                </div>
                <div className="text-sm font-extrabold text-slate-900">
                  {formatRateVN(nimResult.ftpRate)}%
                </div>
              </div>
              <div className="bg-white/80 rounded-xl p-2 border border-black/5">
                <div className="text-[10px] font-bold text-slate-500 uppercase">LS chào KH</div>
                <div className="text-sm font-extrabold text-slate-900">
                  {formatRateVN(nimResult.offeredRate)}%
                </div>
              </div>
              <div className="bg-white rounded-xl p-2 border border-black/10 shadow-sm">
                <div className="text-[10px] font-bold text-slate-500 uppercase">
                  {nimMode === 'CHO_VAY' ? 'NIM.DN' : 'NIM.NV'}
                </div>
                <div
                  className={`text-base font-black ${
                    nimResult.status === 'GOOD'
                      ? 'text-emerald-700'
                      : nimResult.status === 'WARNING'
                        ? 'text-amber-700'
                        : 'text-rose-700'
                  }`}
                >
                  {nimResult.nim > 0 ? '+' : ''}
                  {formatRateVN(nimResult.nim)}%
                </div>
              </div>
            </div>

            <div className="text-xs font-extrabold">{nimResult.statusLabel}</div>
            {nimResult.hints.length > 0 && (
              <ul className="text-[11.5px] space-y-0.5 list-disc pl-4">
                {nimResult.hints.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Khối 2: Bảng tra cứu & Sửa nhanh Giá vốn FTP */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTableMode('SELL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                tableMode === 'SELL' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              FTP Bán vốn (Cho vay)
            </button>
            <button
              type="button"
              onClick={() => setTableMode('BUY')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                tableMode === 'BUY' ? 'bg-[#8B1D3B] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              FTP Mua vốn (Huy động)
            </button>
          </div>

          {!readOnly &&
            (!editing ? (
              <button
                type="button"
                onClick={startEdit}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa bảng FTP
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#8B1D3B] text-white text-xs font-bold"
                >
                  <Save className="w-3.5 h-3.5" />
                  Lưu
                </button>
              </div>
            ))}
        </div>

        {editing && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Số công văn FTP hiện hành
              </label>
              <input
                type="text"
                value={draft.docRef}
                onChange={(e) => setDraft({ ...draft, docRef: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Ngày hiệu lực
              </label>
              <input
                type="date"
                value={draft.effectiveDate}
                onChange={(e) => setDraft({ ...draft, effectiveDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          {(['ALL', 'CA_NHAN', 'TO_CHUC', 'CHUNG'] as const).map((seg) => (
            <button
              key={seg}
              type="button"
              onClick={() => setTableSegFilter(seg)}
              className={`shrink-0 px-3 py-1 text-xs font-bold ${
                tableSegFilter === seg ? 'glass-pill-active' : 'glass-pill'
              }`}
            >
              {seg === 'ALL' ? 'Tất cả' : SEGMENT_LABELS[seg]}
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200">
          {tableMode === 'SELL' ? (
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="text-left px-2.5 py-2">Mã</th>
                  <th className="text-left px-2.5 py-2">Kỳ hạn & ĐT</th>
                  <th className="text-right px-2.5 py-2">FTP</th>
                  <th className="text-right px-2.5 py-2 hidden sm:table-cell">Kỳ ĐC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredSellRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2.5 py-2 font-extrabold text-[#8B1D3B]">{row.code}</td>
                    <td className="px-2.5 py-2 text-slate-800">
                      <span className="font-semibold">{row.termLabel}</span>
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                        {SEGMENT_LABELS[row.segment]}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-extrabold text-slate-900">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={row.rate}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              sellRows: draft.sellRows.map((r) =>
                                r.id === row.id ? { ...r, rate: Number(e.target.value) || 0 } : r
                              ),
                            })
                          }
                          className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                        />
                      ) : (
                        `${formatRateVN(row.rate)}%`
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-right text-slate-500 hidden sm:table-cell">
                      {row.adjustCycle}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="text-left px-2.5 py-2">Mã</th>
                  <th className="text-left px-2.5 py-2">Kỳ hạn & ĐT</th>
                  <th className="text-right px-2.5 py-2">FTP Mua</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredBuyRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2.5 py-2 font-extrabold text-sky-800">{row.code}</td>
                    <td className="px-2.5 py-2 text-slate-800">
                      <span className="font-semibold">{row.termLabel}</span>
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                        {SEGMENT_LABELS[row.segment]}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-extrabold text-slate-900">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={row.rate}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              buyRows: draft.buyRows.map((r) =>
                                r.id === row.id ? { ...r, rate: Number(e.target.value) || 0 } : r
                              ),
                            })
                          }
                          className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                        />
                      ) : (
                        `${formatRateVN(row.rate)}%`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {editing ? (
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Quy định kỳ điều chỉnh FTP
            </label>
            <textarea
              rows={2}
              value={draft.adjustRuleNote}
              onChange={(e) => setDraft({ ...draft, adjustRuleNote: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-base"
            />
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 text-[11.5px] text-slate-700 leading-relaxed">
            {activeConfig.adjustRuleNote}
          </div>
        )}
      </section>
    </div>
  );
}
