// src/components/features/TabPeralatan.tsx
// Tab Peralatan: unit milik API per lokasi lalu titik, dengan jumlah riwayat Perbaikan/Kegiatan/Kalibrasi.
// Ketuk unit → detail (Info ⇄ Riwayat). Daftar dari data penempatan yang sudah dimuat master data;
// riwayat dari laporan_operasional, dicocokkan di klien (lihat unitHistoryMatch.ts).

import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ChevronDown, ChevronRight, Gauge, MapPin, Package, RefreshCw, Search, Wrench } from 'lucide-react';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { useLaporanRiwayatStore } from '../../store/useLaporanRiwayatStore';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { useAppStore } from '../../store/useAppStore';
import {
  buildPeralatanUnits,
  countByJenis,
  countPlacementsWithoutUnit,
  groupByLokasi,
  unitMatchesQuery,
  type PeralatanUnit,
} from '../../lib/utils/peralatanUnit';
import { countHistory, historyIndex, type LaporanRow } from '../../lib/utils/unitHistoryMatch';
import { formatTanggalPendek } from '../../lib/utils/generatorUnit';
import { UnitDetailSheet } from './peralatan/UnitDetailSheet';

const JENIS_COLOR: Record<string, string> = {
  'X-Ray': 'bg-indigo-100 text-indigo-800',
  WTMD: 'bg-emerald-100 text-emerald-800',
  HHMD: 'bg-teal-100 text-teal-800',
  'Body Scanner': 'bg-purple-100 text-purple-800',
  ETD: 'bg-pink-100 text-pink-800',
  ATRS: 'bg-orange-100 text-orange-800',
  'Extension Conveyor': 'bg-amber-100 text-amber-800',
  'Access Control': 'bg-sky-100 text-sky-800',
};

const EMPTY: LaporanRow[] = [];

const Count: React.FC<{ n: number; cls: string; icon: React.ReactNode; label: string }> = ({ n, cls, icon, label }) => (
  <span className={`flex items-center gap-0.5 ${n ? cls : 'text-slate-300'}`} title={`${n} ${label}`}>
    {icon}
    {n}
  </span>
);

export const TabPeralatan: React.FC = () => {
  const penempatanData = useMasterDataStore(s => s.penempatanData);
  const { rows, loading, loaded, error, fetchLaporan } = useLaporanRiwayatStore();
  const { rows: generatorRows, fetchGenerators } = useGeneratorStore();
  const openDataUnit = useAppStore(s => s.openDataUnit);

  const [query, setQuery] = useState('');
  const [jenis, setJenis] = useState('Semua');
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    fetchLaporan(true);
    fetchGenerators();
  }, [fetchLaporan, fetchGenerators]);

  const units = useMemo(() => buildPeralatanUnits(penempatanData as any[]), [penempatanData]);
  const tanpaUnit = useMemo(() => countPlacementsWithoutUnit(penempatanData as any[]), [penempatanData]);
  const index = useMemo(() => historyIndex(rows, units), [rows, units]);
  const counts = useMemo(() => new Map(units.map(u => [u.unitId, countHistory(index.get(u.unitId) || EMPTY)])), [units, index]);
  const jenisOptions = useMemo(() => [{ jenis: 'Semua', count: units.length }, ...countByJenis(units)], [units]);

  const filtered = useMemo(() => units.filter(u => (jenis === 'Semua' || u.jenis === jenis) && unitMatchesQuery(u, query)), [units, jenis, query]);
  const groups = useMemo(() => groupByLokasi(filtered), [filtered]);
  const lokasiCount = useMemo(() => new Set(units.map(u => u.lokasi)).size, [units]);
  const snKosong = units.filter(u => !u.sn).length;
  const filterAktif = !!query.trim() || jenis !== 'Semua';

  const selected = selectedId ? units.find(u => u.unitId === selectedId) || null : null;
  const sameTitik = selected ? units.filter(u => u.unitId !== selected.unitId && u.lokasiLabel === selected.lokasiLabel) : [];

  const toggleGroup = (name: string) =>
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const unitRow = (u: PeralatanUnit) => {
    const c = counts.get(u.unitId);
    return (
      <button
        key={u.unitId}
        type="button"
        onClick={() => setSelectedId(u.unitId)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[56px] bg-white hover:bg-slate-50 border-t border-slate-100 text-left"
      >
        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded w-[72px] text-center shrink-0 leading-tight ${JENIS_COLOR[u.jenis] || 'bg-slate-100 text-slate-700'}`}>{u.jenis}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-bold text-slate-800 truncate">{u.tipe}</span>
          <span className="block text-[11px] text-slate-500 font-mono truncate">{u.sn ? `S/N ${u.sn}` : <span className="font-sans italic">S/N belum ada</span>}</span>
        </span>
        <span className="flex flex-col items-end gap-0.5 shrink-0">
          <span className="flex items-center gap-1.5 text-[11px] font-bold">
            <Count n={c?.Perbaikan || 0} cls="text-rose-700" icon={<Wrench className="w-3 h-3" />} label="Perbaikan" />
            <Count n={c?.Kegiatan || 0} cls="text-indigo-700" icon={<Activity className="w-3 h-3" />} label="Kegiatan" />
            <Count n={c?.Kalibrasi || 0} cls="text-slate-700" icon={<Gauge className="w-3 h-3" />} label="Kalibrasi" />
          </span>
          {c?.terakhir && <span className="text-[10px] text-slate-400">terakhir {formatTanggalPendek(c.terakhir)}</span>}
        </span>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
      </button>
    );
  };

  return (
    <div className="p-3 sm:p-6 space-y-3">
      <div className="flex items-start justify-between border-b pb-3 gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Package className="w-5 h-5 text-stone-600" /> Peralatan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">Peralatan milik API per lokasi. Ketuk unit untuk detail; geser ke kiri untuk riwayat Perbaikan, Kegiatan, Kalibrasi.</p>
        </div>
        <button type="button" onClick={() => fetchLaporan(true)} className="w-11 h-11 flex items-center justify-center text-slate-500 hover:text-slate-800 shrink-0" title="Muat ulang riwayat" aria-label="Muat ulang riwayat">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-200 p-2.5">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Unit milik API</p>
          <p className="text-xl font-black text-slate-900">{units.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-2.5">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Lokasi</p>
          <p className="text-xl font-black text-slate-900">{lokasiCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-2.5">
          <p className="text-[10px] font-bold text-slate-500 uppercase">S/N kosong</p>
          <p className={`text-xl font-black ${snKosong ? 'text-amber-600' : 'text-slate-900'}`}>{snKosong}</p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Cari lokasi, tipe, S/N, no. sertifikasi…"
          className="w-full pl-9 pr-3 min-h-[44px] border border-slate-300 rounded-xl text-base bg-white outline-none focus:ring-2 focus:ring-stone-500"
        />
      </div>
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
        {jenisOptions.map(o => (
          <button
            key={o.jenis}
            type="button"
            onClick={() => setJenis(o.jenis)}
            className={`whitespace-nowrap min-h-[36px] px-3 rounded-full text-xs font-bold ${jenis === o.jenis ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}
          >
            {o.jenis} <span className={jenis === o.jenis ? 'text-slate-300' : 'text-slate-400'}>{o.count}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 text-[11px] text-slate-500">
        <span className="flex items-center gap-1 text-rose-700">
          <Wrench className="w-3 h-3" /> Perbaikan
        </span>
        <span className="flex items-center gap-1 text-indigo-700">
          <Activity className="w-3 h-3" /> Kegiatan
        </span>
        <span className="flex items-center gap-1 text-slate-700">
          <Gauge className="w-3 h-3" /> Kalibrasi
        </span>
        <span className="ml-auto">{loading && !loaded ? 'memuat riwayat…' : 'jumlah riwayat'}</span>
      </div>

      {error && <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">Gagal memuat riwayat laporan: {error}. Daftar unit tetap tampil.</p>}
      {units.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Belum ada unit milik API di data Penempatan.</p>}
      {units.length > 0 && filtered.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Tidak ada unit yang cocok dengan pencarian / filter.</p>}

      <div className="space-y-2">
        {groups.map(g => {
          const open = filterAktif || openGroups.has(g.lokasi);
          return (
            <div key={g.lokasi}>
              <button
                type="button"
                onClick={() => toggleGroup(g.lokasi)}
                aria-expanded={open}
                className={`w-full flex items-center justify-between px-3 py-3 min-h-[48px] border ${open ? 'bg-slate-800 text-white border-slate-800 rounded-t-xl' : 'bg-white text-slate-800 border-slate-200 rounded-xl hover:bg-slate-50'}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="font-bold text-sm truncate">{g.lokasi || '-'}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${open ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}`}>{g.units.length} unit</span>
                  {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </span>
              </button>
              {open && (
                <div className="border-x border-b border-slate-200 rounded-b-xl overflow-hidden">
                  {g.titik.map(t => (
                    <div key={t.titik || '-'}>
                      <div className="px-3 py-1.5 bg-slate-100 text-[11px] font-black text-slate-600 uppercase tracking-wide border-t border-slate-200">
                        {t.titik ? `Titik ${t.titik} · ${t.units[0].lokasiLabel}` : 'Tanpa titik'}
                      </div>
                      {t.units.map(unitRow)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {tanpaUnit > 0 && (
        <p className="text-[11px] text-slate-500">
          {tanpaUnit} titik penempatan belum punya data unit (S/N &amp; milik belum tercatat, mis. Access Control), jadi tidak ditampilkan. Data unit diisi di Data › Manajemen Aset.
        </p>
      )}

      {selected && (
        <UnitDetailSheet
          unit={selected}
          history={index.get(selected.unitId) || EMPTY}
          sameTitik={sameTitik}
          generatorRows={generatorRows}
          riwayatLoading={loading}
          riwayatError={error}
          onClose={() => setSelectedId(null)}
          onSelectUnit={u => setSelectedId(u.unitId)}
          onOpenData={() => {
            setSelectedId(null);
            openDataUnit(selected.sn || '');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </div>
  );
};
