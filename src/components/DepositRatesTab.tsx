import { useMemo, useState } from 'react';
import { Check, Copy, Edit3, Lock, Save, Star, X } from 'lucide-react';
import type { DepositRateConfig, RateCustomerSegment } from '../types/rates';
import {
  buildDepositListedZaloText,
  getBenchmark12MDepositRate,
} from '../utils/ratesEngine';
import { formatDateVN } from '../utils/vn';
import { formatRateVN } from '../utils/workflowEngine';

interface DepositRatesTabProps {
  readOnly?: boolean;
  config: DepositRateConfig;
  onSave: (next: DepositRateConfig) => Promise<void>;
  onToast: (msg: string) => void;
}

export function DepositRatesTab({
  readOnly = false,
  config,
  onSave,
  onToast,
}: DepositRatesTabProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DepositRateConfig>(config);
  const [capMode, setCapMode] = useState<'LARGE' | 'VIP'>('LARGE');
  const [copiedSeg, setCopiedSeg] = useState<RateCustomerSegment | null>(null);

  const activeConfig = editing ? draft : config;
  const bench12M = useMemo(() => getBenchmark12MDepositRate(activeConfig), [activeConfig]);
  const floatRefRate = useMemo(() => Number((bench12M + 3).toFixed(2)), [bench12M]);

  const startEdit = () => {
    setDraft(JSON.parse(JSON.stringify(config)) as DepositRateConfig);
    setEditing(true);
  };

  const handleSave = async () => {
    const next: DepositRateConfig = {
      ...draft,
      docRef: draft.docRef.trim(),
      isDraftOldData: false,
      updatedAt: new Date().toISOString(),
    };
    await onSave(next);
    setEditing(false);
    onToast('Đã lưu biểu lãi suất huy động.');
  };

  const handleCopyZalo = async (segment: RateCustomerSegment) => {
    try {
      await navigator.clipboard.writeText(buildDepositListedZaloText(config, segment));
      setCopiedSeg(segment);
      setTimeout(() => setCopiedSeg(null), 1800);
      onToast(
        segment === 'CA_NHAN'
          ? 'Đã copy biểu LS huy động Cá nhân gửi Zalo.'
          : 'Đã copy biểu LS huy động Tổ chức gửi Zalo.'
      );
    } catch {
      onToast('Không thể copy tự động trên trình duyệt.');
    }
  };

  return (
    <div className="space-y-3.5">
      {activeConfig.isDraftOldData && !editing && (
        <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-2xl p-3 text-xs leading-relaxed">
          ⏳ Đang hiển thị số liệu mẫu mốc{' '}
          <b>{formatDateVN(activeConfig.effectiveDate)}</b> ({activeConfig.docRef}) để xem trước
          khung — chờ bổ sung văn bản mới nhất{readOnly ? '.' : (
            <>
              {' '}(hoặc bấm <b>Sửa biểu LS</b> để nhập ngay).
            </>
          )}
        </div>
      )}

      {/* Thẻ 1: Biểu LS Huy động Niêm yết (Công khai) */}
      <section className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base text-slate-900">
              Biểu LS Huy động Niêm yết VND
            </h2>
            <div className="text-xs text-slate-500">
              {activeConfig.docRef ? `CV: ${activeConfig.docRef}` : 'Chưa ghi số CV'}
              {activeConfig.effectiveDate
                ? ` • Hiệu lực: ${formatDateVN(activeConfig.effectiveDate)}`
                : ''}
            </div>
          </div>

          {!readOnly &&
            (!editing ? (
              <button
                type="button"
                onClick={startEdit}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sửa biểu LS
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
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
                Số công văn áp dụng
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

        {/* Mốc TK 12T cuối kỳ tham chiếu cho lãi suất vay thả nổi */}
        <div className="bg-rose-50/80 border border-rose-200/80 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#8B1D3B]">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
            <span>Mốc TK 12T cuối kỳ (Cá nhân): {formatRateVN(bench12M)}%/năm</span>
          </div>
          <div className="text-[11px] font-semibold text-rose-900">
            Tham chiếu LS thả nổi (TK 12T + 3,0% = <b>{formatRateVN(floatRefRate)}%/năm</b>)
          </div>
        </div>

        {/* Bảng LS niêm yết 3 cột */}
        <div className="overflow-hidden rounded-2xl border border-slate-200">
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700 font-bold">
              <tr>
                <th className="text-left px-3 py-2.5">Kỳ hạn (lĩnh cuối kỳ)</th>
                <th className="text-right px-3 py-2.5">Cá nhân</th>
                <th className="text-right px-3 py-2.5">Tổ chức</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {activeConfig.listedRows.map((row) => (
                <tr
                  key={row.id}
                  className={row.isBenchmark12M ? 'bg-rose-50/70 font-bold' : 'bg-white'}
                >
                  <td className="px-3 py-2.5 text-slate-800">
                    {row.termLabel}
                    {row.isBenchmark12M && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-[#8B1D3B] text-[10px] font-extrabold">
                        Mốc 12T
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-slate-900">
                    {editing ? (
                      <input
                        type="number"
                        step="0.1"
                        value={row.individualRate}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            listedRows: draft.listedRows.map((r) =>
                              r.id === row.id
                                ? { ...r, individualRate: Number(e.target.value) || 0 }
                                : r
                            ),
                          })
                        }
                        className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                      />
                    ) : (
                      `${formatRateVN(row.individualRate)}%`
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-slate-700">
                    {editing ? (
                      <input
                        type="number"
                        step="0.1"
                        value={row.orgRate}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            listedRows: draft.listedRows.map((r) =>
                              r.id === row.id ? { ...r, orgRate: Number(e.target.value) || 0 } : r
                            ),
                          })
                        }
                        className="w-20 text-right px-2 py-1 rounded-lg border border-slate-300 bg-white text-base"
                      />
                    ) : (
                      `${formatRateVN(row.orgRate)}%`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!editing && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleCopyZalo('CA_NHAN')}
              className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-sky-700 flex items-center justify-center gap-1.5"
            >
              {copiedSeg === 'CA_NHAN' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              Copy Zalo (Cá nhân)
            </button>
            <button
              type="button"
              onClick={() => handleCopyZalo('TO_CHUC')}
              className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-sky-700 flex items-center justify-center gap-1.5"
            >
              {copiedSeg === 'TO_CHUC' ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              Copy Zalo (Tổ chức)
            </button>
          </div>
        )}
      </section>

      {/* Thẻ 2: Hộp khóa Nội bộ CBTD — Trần LS huy động KH lớn & VIP */}
      <section className="bg-amber-50/90 border border-dashed border-amber-300/90 rounded-3xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-1.5 font-extrabold text-xs uppercase tracking-wide text-amber-900">
            <Lock className="w-4 h-4 shrink-0" />
            <span>Nội bộ CBTD — Trần LS KH lớn & VIP (không copy Zalo)</span>
          </div>
          <div className="inline-flex rounded-xl bg-amber-100/90 p-1 self-start">
            <button
              type="button"
              onClick={() => setCapMode('LARGE')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                capMode === 'LARGE' ? 'bg-amber-700 text-white shadow-sm' : 'text-amber-900'
              }`}
            >
              KH lớn (≥500tr / ≥5 tỷ)
            </button>
            <button
              type="button"
              onClick={() => setCapMode('VIP')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                capMode === 'VIP' ? 'bg-amber-700 text-white shadow-sm' : 'text-amber-900'
              }`}
            >
              VIP Gold / Platinum
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-amber-200 bg-white">
          <table className="w-full text-xs">
            <thead className="bg-amber-100/70 text-amber-950 font-bold">
              <tr>
                <th className="text-left px-3 py-2">Kỳ hạn</th>
                <th className="text-right px-3 py-2">Cá nhân</th>
                <th className="text-right px-3 py-2">Tổ chức</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-100 tabular-nums">
              {activeConfig.vipCapRows.map((row) => {
                const indVal = capMode === 'LARGE' ? row.largeIndMax : row.vipIndMax;
                const orgVal = capMode === 'LARGE' ? row.largeOrgMax : row.vipOrgMax;
                return (
                  <tr key={row.id}>
                    <td className="px-3 py-2 text-slate-800 font-medium">{row.termLabel}</td>
                    <td className="px-3 py-1.5 text-right font-bold text-amber-950">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={indVal}
                          onChange={(e) => {
                            const num = Number(e.target.value) || 0;
                            setDraft({
                              ...draft,
                              vipCapRows: draft.vipCapRows.map((r) =>
                                r.id === row.id
                                  ? capMode === 'LARGE'
                                    ? { ...r, largeIndMax: num }
                                    : { ...r, vipIndMax: num }
                                  : r
                              ),
                            });
                          }}
                          className="w-20 text-right px-2 py-1 rounded-lg border border-amber-300 bg-white text-base"
                        />
                      ) : (
                        `${formatRateVN(indVal)}%`
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-right font-bold text-amber-900">
                      {editing ? (
                        <input
                          type="number"
                          step="0.1"
                          value={orgVal}
                          onChange={(e) => {
                            const num = Number(e.target.value) || 0;
                            setDraft({
                              ...draft,
                              vipCapRows: draft.vipCapRows.map((r) =>
                                r.id === row.id
                                  ? capMode === 'LARGE'
                                    ? { ...r, largeOrgMax: num }
                                    : { ...r, vipOrgMax: num }
                                  : r
                              ),
                            });
                          }}
                          className="w-20 text-right px-2 py-1 rounded-lg border border-amber-300 bg-white text-base"
                        />
                      ) : (
                        `${formatRateVN(orgVal)}%`
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {editing ? (
          <div>
            <label className="block text-[11px] font-bold text-amber-900 mb-1">
              Ghi chú điều kiện trần huy động nội bộ
            </label>
            <textarea
              rows={2}
              value={draft.vipCapNote}
              onChange={(e) => setDraft({ ...draft, vipCapNote: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-base"
            />
          </div>
        ) : (
          <div className="text-[11.5px] text-amber-950 leading-relaxed">
            {activeConfig.vipCapNote}
          </div>
        )}
      </section>
    </div>
  );
}
