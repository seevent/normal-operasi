// src/components/features/peralatan/UnitRiwayat.tsx
// Halaman Riwayat di detail unit: filter jenis, linimasa per bulan (terbaru di atas), item yang bisa dibuka,
// dan tabel parameter Kalibrasi X-Ray (kV, mA, Ontime). Aplikasi tidak menilai normal/tidak normal.

import React, { useMemo, useState } from 'react';
import { Activity, ChevronDown, ChevronRight, Gauge, Image as ImageIcon, Radiation, Wrench } from 'lucide-react';
import {
  RIWAYAT_JENIS,
  bulanKey,
  countHistory,
  formatBulan,
  kalibrasiParamTable,
  similarCounts,
  type LaporanRow,
  type RiwayatJenis,
  type XRayParams,
} from '../../../lib/utils/unitHistoryMatch';
import { formatTanggalPendek, type GeneratorRow } from '../../../lib/utils/generatorUnit';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';
import type { PeralatanUnit } from '../../../lib/utils/peralatanUnit';

export type RiwayatFilter = 'Semua' | RiwayatJenis;

export const JENIS_STYLE: Record<RiwayatJenis, { icon: React.ReactNode; badge: string; text: string }> = {
  Perbaikan: { icon: <Wrench className="w-3.5 h-3.5" />, badge: 'bg-rose-100 text-rose-800', text: 'text-rose-700' },
  Kegiatan: { icon: <Activity className="w-3.5 h-3.5" />, badge: 'bg-indigo-100 text-indigo-800', text: 'text-indigo-700' },
  Kalibrasi: { icon: <Gauge className="w-3.5 h-3.5" />, badge: 'bg-slate-200 text-slate-800', text: 'text-slate-700' },
};

const isVideoUrl = (url: string) => /\.(mp4|mov|webm|m4v|3gp)(\?|$)/i.test(url) || url.includes('/video/upload/');

const firstLine = (s?: string | null) =>
  String(s ?? '')
    .split('\n')
    .map(l => l.replace(/^[•\-\s]+/, '').trim())
    .find(l => l && !/^(kegiatan|catatan)\s*:?$/i.test(l)) || '-';

const fmt = (n: number | null) => (n === null ? '-' : String(n).replace('.', ','));

const PARAM_ROWS: Array<[string, keyof XRayParams, keyof XRayParams]> = [
  ['kV V / H', 'kvV', 'kvH'],
  ['mA V / H', 'maV', 'maH'],
  ['Ontime V / H (h)', 'onV', 'onH'],
];

interface Props {
  unit: PeralatanUnit;
  history: LaporanRow[];
  generatorRows: GeneratorRow[];
  loading: boolean;
  error: string | null;
  filter: RiwayatFilter;
  onFilter: (f: RiwayatFilter) => void;
  onFoto: (url: string, title: string, subtitle: string) => void;
}

export const UnitRiwayat: React.FC<Props> = ({ unit, history, generatorRows, loading, error, filter, onFilter, onFoto }) => {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const counts = useMemo(() => countHistory(history), [history]);
  const mirip = useMemo(() => similarCounts(history), [history]);
  const params = useMemo(() => (unit.jenis === 'X-Ray' ? kalibrasiParamTable(history, unit.tipe) : []), [history, unit]);
  const gantiGenerator = useMemo(() => {
    const ids = new Set<string>();
    for (const g of generatorRows) if (g.id_unit === unit.unitId && g.id_laporan) ids.add(g.id_laporan);
    return ids;
  }, [generatorRows, unit.unitId]);

  const shown = filter === 'Semua' ? history : history.filter(r => r.jenis === filter);
  const months = useMemo(() => {
    const map = new Map<string, LaporanRow[]>();
    for (const r of shown) map.set(bulanKey(r.tanggal), [...(map.get(bulanKey(r.tanggal)) || []), r]);
    return [...map.entries()];
  }, [shown]);

  const toggle = (id: string) =>
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const chips: Array<[RiwayatFilter, number]> = [['Semua', counts.total], ...RIWAYAT_JENIS.map(j => [j, counts[j]] as [RiwayatFilter, number])];

  return (
    <div className="px-4 pb-8 pt-3 space-y-3">
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
        {chips.map(([k, n]) => (
          <button
            key={k}
            type="button"
            onClick={() => onFilter(k)}
            className={`whitespace-nowrap min-h-[36px] px-3 rounded-full text-xs font-bold ${
              filter === k ? 'bg-slate-800 text-white' : n === 0 ? 'bg-white border border-slate-200 text-slate-300' : 'bg-white border border-slate-300 text-slate-600'
            }`}
          >
            {k} <span className={filter === k ? 'text-slate-300' : 'text-slate-400'}>{n}</span>
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">Gagal memuat riwayat: {error}</p>}
      {loading && history.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Memuat riwayat…</p>}

      {filter === 'Kalibrasi' && params.length > 0 && (
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <p className="px-3 py-2 bg-slate-50 text-[11px] font-black text-slate-600 uppercase">Parameter X-Ray per kalibrasi (lama → baru)</p>
          <div className="overflow-x-auto">
            <table className="text-[12px] w-full">
              <thead>
                <tr className="bg-slate-50 text-slate-500">
                  <th className="text-left font-bold px-3 py-1.5 sticky left-0 bg-slate-50">Parameter</th>
                  {params.map(p => (
                    <th key={p.id} className="font-bold px-2 py-1.5 whitespace-nowrap">
                      {formatTanggalPendek(p.tanggal)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PARAM_ROWS.map(([label, v, h]) => (
                  <tr key={label} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-slate-500 whitespace-nowrap sticky left-0 bg-white">{label}</td>
                    {params.map(p => (
                      <td key={p.id} className="px-2 py-1.5 text-center font-mono whitespace-nowrap">
                        <span className={p.tanda[v] ? 'bg-amber-200 rounded px-0.5' : ''}>{fmt(p.params[v])}</span>
                        {' / '}
                        <span className={p.tanda[h] ? 'bg-amber-200 rounded px-0.5' : ''}>{fmt(p.params[h])}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-3 py-2 text-[11px] text-slate-500 border-t border-slate-100">
            <span className="bg-amber-200 rounded px-1">Kuning</span> = kV/mA berubah atau Ontime turun dibanding kalibrasi sebelumnya. Dibaca dari teks catatan laporan; aplikasi tidak menilai normal/tidak normal.
          </p>
        </div>
      )}

      {!loading && !error && shown.length === 0 && (
        <p className="text-sm text-slate-500 text-center py-6">Belum ada laporan {filter === 'Semua' ? '' : filter + ' '}yang cocok dengan unit ini.</p>
      )}

      {months.map(([key, list]) => (
        <div key={key} className="space-y-2">
          <p className="text-[11px] font-black text-slate-500 uppercase tracking-wide">
            {formatBulan(key)} <span className="font-bold text-slate-400">· {list.length}</span>
          </p>
          {list.map(r => {
            const j = r.jenis as RiwayatJenis;
            const st = JENIS_STYLE[j];
            const isOpen = open.has(r.id);
            const fotos = (r.foto_urls || []).filter(u => typeof u === 'string' && u);
            return (
              <div key={r.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <button type="button" onClick={() => toggle(r.id)} className="w-full text-left px-3 py-2.5 min-h-[56px] flex gap-2.5 items-start">
                  <span className={`mt-0.5 shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${st?.badge || 'bg-slate-100'}`}>{st?.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 flex-wrap text-[11px]">
                      <span className={`font-black ${st?.text || ''}`}>{r.jenis}</span>
                      <span className="text-slate-500">
                        {formatTanggalPendek(r.tanggal)}
                        {r.waktu ? ` · ${r.waktu}` : ''}
                      </span>
                      {r.status && <span className="px-1.5 rounded bg-slate-100 text-slate-600 font-bold">{r.status}</span>}
                      {gantiGenerator.has(r.id) && (
                        <span className="px-1.5 rounded bg-amber-100 text-amber-800 font-bold flex items-center gap-0.5">
                          <Radiation className="w-3 h-3" /> ganti generator
                        </span>
                      )}
                      {mirip.has(r.id) && <span className="px-1.5 rounded bg-yellow-100 text-yellow-800 font-bold">{mirip.get(r.id)} laporan mirip</span>}
                      {fotos.length > 0 && (
                        <span className="text-slate-400 flex items-center gap-0.5">
                          <ImageIcon className="w-3 h-3" />
                          {fotos.length}
                        </span>
                      )}
                    </span>
                    <span className={`block text-[13px] font-semibold text-slate-800 ${isOpen ? '' : 'truncate'}`}>{firstLine(r.uraian)}</span>
                  </span>
                  {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />}
                </button>
                {isOpen && (
                  <div className="px-3 pb-3 pt-1 border-t border-slate-100 space-y-2 text-[13px]">
                    <dl className="grid grid-cols-[96px_1fr] gap-x-2 gap-y-1 text-[12px]">
                      <dt className="text-slate-500">Lokasi</dt>
                      <dd className="text-slate-800">{r.lokasi || '-'}</dd>
                      <dt className="text-slate-500">Peralatan</dt>
                      <dd className="text-slate-800">{r.peralatan || '-'}</dd>
                      <dt className="text-slate-500">Teknisi</dt>
                      <dd className="text-slate-800">{r.teknisi || '-'}</dd>
                      <dt className="text-slate-500">Shift</dt>
                      <dd className="text-slate-800">{r.shift || '-'}</dd>
                      {r.kategori_maintenance && (
                        <>
                          <dt className="text-slate-500">Kategori</dt>
                          <dd className="text-slate-800">{r.kategori_maintenance}</dd>
                        </>
                      )}
                    </dl>
                    <div>
                      <p className="text-[11px] font-bold text-slate-500 uppercase">Uraian</p>
                      <p className="whitespace-pre-wrap text-slate-800">{r.uraian || '-'}</p>
                    </div>
                    {r.tindak_lanjut && (
                      <div>
                        <p className="text-[11px] font-bold text-slate-500 uppercase">Tindak lanjut</p>
                        <p className="whitespace-pre-wrap text-slate-800">{r.tindak_lanjut}</p>
                      </div>
                    )}
                    {fotos.length > 0 && (
                      <div className="flex gap-2 flex-wrap">
                        {fotos.map((u, i) =>
                          isVideoUrl(u) ? (
                            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="w-16 h-16 rounded-lg bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center">
                              Video
                            </a>
                          ) : (
                            <button
                              key={u}
                              type="button"
                              onClick={() => onFoto(u, `${r.jenis} · ${formatTanggalPendek(r.tanggal)}`, `${unit.lokasiLabel} · ${unit.tipe} · foto ${i + 1}/${fotos.length}`)}
                              className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                            >
                              <img src={cloudinaryThumbUrl(u, 128)} alt={`Foto ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}

      <p className="text-[11px] text-slate-400 pt-2">
        Riwayat dicocokkan dari teks Lokasi dan Peralatan laporan: lokasi harus sama persis dengan {unit.lokasiLabel || 'lokasi unit'}, peralatan harus sama dengan jenis atau tipe unit.
        Laporan tanpa nomor titik, dengan beberapa lokasi digabung "&amp;", atau nama peralatan lain tidak dimasukkan. Storing tidak ditampilkan.
      </p>
    </div>
  );
};
