// src/components/features/TabGenerator.tsx
// Tab Generator: S/N & foto generator per unit X-Ray (dikelompokkan per lokasi), riwayat, isi data awal
// (admin), dan export PDF/Excel. Data dibaca dari generator_unit; penulisan hanya lewat fungsi server.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, FileSpreadsheet, FileText, MapPin, Radiation, RefreshCw, Search } from 'lucide-react';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { useAuthStore } from '../../store/useAuthStore';
import { GENERATOR_POSISI, type GeneratorPosisi } from '../../lib/utils/generatorMessage';
import {
  activeGeneratorAt,
  buildXRayUnits,
  isRecentReplacement,
  unitMatchesSearch,
  type XRayUnit,
} from '../../lib/utils/generatorUnit';
import { buildGeneratorExportRows, generatorExportFileName, type GeneratorExportRow } from '../../lib/utils/generatorExport';
import { createGeneratorXlsx } from '../../lib/services/generatorExportService';
import { generatePdfBlob } from '../../lib/services/pdfService';
import { triggerFileDownload } from '../../lib/services/shareService';
import { GeneratorUnitCard } from './generator/GeneratorUnitCard';
import { ExportDialog, FotoModal, IsiDataAwalModal, RiwayatModal, type ExportPilihan } from './generator/GeneratorModals';
import { GeneratorPdfTable } from './generator/GeneratorPdfTable';

type StatusFilter = 'semua' | 'belum' | 'baru';
const STATUS_FILTERS: Array<[StatusFilter, string]> = [
  ['semua', 'Semua'],
  ['belum', 'Belum tercatat'],
  ['baru', 'Diganti 30 hari'],
];

const waitForImages = async (root: HTMLElement, timeoutMs = 15000) => {
  const imgs = Array.from(root.querySelectorAll('img'));
  await Promise.race([
    Promise.all(imgs.map(img => (img.complete ? Promise.resolve() : new Promise<void>(res => { img.onload = () => res(); img.onerror = () => res(); })))),
    new Promise<void>(res => setTimeout(res, timeoutMs)),
  ]);
};

export const TabGenerator: React.FC = () => {
  const penempatanData = useMasterDataStore(s => s.penempatanData);
  const { rows, loading, loaded, error, fetchGenerators } = useGeneratorStore();
  const isAdmin = !!useAuthStore(s => s.user);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('semua');
  const [milik, setMilik] = useState('Semua');
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [riwayatUnit, setRiwayatUnit] = useState<XRayUnit | null>(null);
  const [foto, setFoto] = useState<{ url: string; judul: string } | null>(null);
  const [isiAwal, setIsiAwal] = useState<{ unit: XRayUnit; posisi: GeneratorPosisi } | null>(null);
  const [exportJenis, setExportJenis] = useState<'pdf' | 'xlsx' | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [pdfData, setPdfData] = useState<{ rows: GeneratorExportRow[]; foto: boolean } | null>(null);
  const pdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchGenerators(true);
  }, [fetchGenerators]);

  // Waktu acuan "30 hari" diperbarui setiap data generator dimuat ulang.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => new Date(), [rows]);
  const units = useMemo(() => buildXRayUnits(penempatanData as any[]), [penempatanData]);

  const milikOptions = useMemo(() => {
    const counts = new Map<string, number>();
    units.forEach(u => counts.set(u.milik, (counts.get(u.milik) || 0) + 1));
    return [['Semua', units.length] as [string, number], ...Array.from(counts.entries()).sort((a, b) => (a[0] === 'API' ? -1 : b[0] === 'API' ? 1 : a[0].localeCompare(b[0])))];
  }, [units]);

  const filtered = useMemo(
    () =>
      units.filter(u => {
        if (milik !== 'Semua' && u.milik !== milik) return false;
        if (!unitMatchesSearch(u, rows, query)) return false;
        if (status === 'belum') return GENERATOR_POSISI.some(p => !activeGeneratorAt(rows, u.unitId, p));
        if (status === 'baru') return rows.some(r => r.id_unit === u.unitId && !r.dilepas_pada && isRecentReplacement(r, now));
        return true;
      }),
    [units, rows, query, status, milik, now],
  );

  const groups = useMemo(() => {
    const map = new Map<string, XRayUnit[]>();
    filtered.forEach(u => map.set(u.lokasi || '-', [...(map.get(u.lokasi || '-') || []), u]));
    return Array.from(map.entries());
  }, [filtered]);

  const totalSlot = units.length * GENERATOR_POSISI.length;
  const tercatat = units.reduce((n, u) => n + GENERATOR_POSISI.filter(p => activeGeneratorAt(rows, u.unitId, p)).length, 0);
  const diganti30 = rows.filter(r => !r.dilepas_pada && isRecentReplacement(r, now) && units.some(u => u.unitId === r.id_unit)).length;
  const filterAktif = !!query.trim() || status !== 'semua' || milik !== 'Semua';

  const keterangan = [
    query.trim() ? `Cari "${query.trim()}"` : null,
    STATUS_FILTERS.find(([k]) => k === status)?.[1],
    `Milik: ${milik}`,
    `${filtered.length} unit`,
  ]
    .filter(Boolean)
    .join(' · ');

  const toggleGroup = (name: string) =>
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const judul = 'Data Generator X-Ray · SSES T2';
  const dicetak = () => `Dicetak ${new Date().toLocaleString('id-ID')} · ${keterangan}`;

  const handleExport = async (p: ExportPilihan) => {
    const exportRows = buildGeneratorExportRows(filtered, rows, { riwayat: p.riwayat });
    setExportBusy(true);
    try {
      if (exportJenis === 'xlsx') {
        const { file, failedPhotos } = await createGeneratorXlsx(exportRows, { foto: p.foto, judul, keterangan: dicetak() });
        triggerFileDownload(file);
        if (failedPhotos > 0) alert(`${failedPhotos} foto tidak dapat dimuat; selnya berisi tautan "Foto gagal dimuat".`);
      } else {
        setPdfData({ rows: exportRows, foto: p.foto });
        // Tunggu tabel dirender dan fotonya termuat.
        await new Promise(res => setTimeout(res, 50));
        const el = pdfRef.current;
        if (!el) throw new Error('Tabel PDF belum siap.');
        await waitForImages(el);
        const filename = generatorExportFileName('pdf');
        const blob = await generatePdfBlob(el, {
          margin: [8, 10, 8, 10],
          filename,
          image: { type: 'jpeg', quality: 0.92 },
          html2canvas: { scale: 2, useCORS: true, logging: false, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          pagebreak: { mode: ['css', 'legacy'], avoid: 'tr' },
        });
        triggerFileDownload(new File([blob], filename, { type: 'application/pdf' }));
      }
      setExportJenis(null);
    } catch (err) {
      console.error('Export generator gagal:', err);
      alert(`Export gagal: ${(err as Error).message}`);
    } finally {
      setExportBusy(false);
      setPdfData(null);
    }
  };

  return (
    <div className="p-3 sm:p-6 space-y-4">
      <div className="flex items-start justify-between border-b pb-3 gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Radiation className="w-5 h-5 text-amber-800" /> Generator X-Ray
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">S/N &amp; foto generator per unit X-Ray. Diperbarui otomatis dari laporan Perbaikan / Kegiatan yang mengganti generator.</p>
        </div>
        <button type="button" onClick={() => fetchGenerators(true)} className="p-2 text-slate-500 hover:text-slate-800 shrink-0" title="Muat ulang" aria-label="Muat ulang">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={() => setExportJenis('pdf')} disabled={!filtered.length} className="flex-1 flex justify-center items-center gap-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3.5 py-2.5 rounded-xl text-sm font-bold shadow-md">
          <FileText className="w-4 h-4" /> Export PDF
        </button>
        <button type="button" onClick={() => setExportJenis('xlsx')} disabled={!filtered.length} className="flex-1 flex justify-center items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3.5 py-2.5 rounded-xl text-sm font-bold shadow-md">
          <FileSpreadsheet className="w-4 h-4" /> Export Excel
        </button>
      </div>
      <p className="-mt-2 text-[11px] text-slate-500">Export mengikuti pencarian &amp; filter yang aktif.</p>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
          <p className="text-[10px] font-bold text-slate-500 uppercase">Unit X-Ray</p>
          <p className="text-2xl font-black text-slate-800">{units.length}</p>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
          <p className="text-[10px] font-bold text-emerald-700 uppercase">Generator tercatat</p>
          <p className="text-2xl font-black text-emerald-700">
            {tercatat}
            <span className="text-sm font-bold text-emerald-600">/{totalSlot}</span>
          </p>
        </div>
        <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5">
          <p className="text-[10px] font-bold text-orange-700 uppercase">Diganti 30 hari</p>
          <p className="text-2xl font-black text-orange-600">{diganti30}</p>
        </div>
      </div>

      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Cari S/N unit, S/N generator, kode sumber, lokasi…"
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-base bg-white outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {STATUS_FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatus(k)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${status === k ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] font-bold text-slate-500 uppercase whitespace-nowrap flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" /> Milik
          </span>
          {milikOptions.map(([m, n]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMilik(m)}
              className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${milik === m ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}
            >
              {m} <span className={milik === m ? 'text-slate-300' : 'text-slate-400'}>{n}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
          Gagal memuat data generator: {error}
        </p>
      )}
      {!loaded && loading && <p className="text-sm text-slate-500 text-center py-6">Memuat data generator…</p>}
      {units.length === 0 && loaded && <p className="text-sm text-slate-500 text-center py-6">Belum ada unit X-Ray di data Penempatan.</p>}
      {units.length > 0 && filtered.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Tidak ada unit yang cocok dengan pencarian / filter.</p>}

      <div className="space-y-2.5">
        {groups.map(([nama, list]) => {
          const open = filterAktif || openGroups.has(nama);
          const filled = list.reduce((n, u) => n + GENERATOR_POSISI.filter(p => activeGeneratorAt(rows, u.unitId, p)).length, 0);
          const total = list.length * GENERATOR_POSISI.length;
          return (
            <div key={nama} className="space-y-2.5">
              <button
                type="button"
                onClick={() => toggleGroup(nama)}
                className={`w-full flex items-center justify-between px-3 py-3 rounded-xl border shadow-sm ${open ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'}`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span className="font-bold truncate">{nama}</span>
                  <span className={`text-xs font-semibold ${open ? 'text-blue-100' : 'text-slate-500'}`}>{list.length} unit</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${open ? 'bg-white/20' : filled === total ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                    {filled}/{total} generator
                  </span>
                  {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </span>
              </button>
              {open && (
                <div className="space-y-2.5 pl-1">
                  {list.map(u => (
                    <GeneratorUnitCard
                      key={u.unitId}
                      unit={u}
                      rows={rows}
                      now={now}
                      isAdmin={isAdmin}
                      onRiwayat={setRiwayatUnit}
                      onFoto={(url, j) => setFoto({ url, judul: j })}
                      onIsiAwal={(unit, posisi) => setIsiAwal({ unit, posisi })}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {riwayatUnit && <RiwayatModal unit={riwayatUnit} rows={rows} units={units} onClose={() => setRiwayatUnit(null)} onFoto={(url, j) => setFoto({ url, judul: j })} />}
      {isiAwal && <IsiDataAwalModal unit={isiAwal.unit} rows={rows} posisiAwal={isiAwal.posisi} onClose={() => setIsiAwal(null)} />}
      {exportJenis && <ExportDialog jenis={exportJenis} keterangan={keterangan} busy={exportBusy} onClose={() => setExportJenis(null)} onExport={handleExport} />}
      {foto && <FotoModal url={foto.url} judul={foto.judul} onClose={() => setFoto(null)} />}

      {pdfData && (
        <div style={{ position: 'fixed', left: '-10000px', top: 0 }} aria-hidden="true">
          <GeneratorPdfTable ref={pdfRef} rows={pdfData.rows} foto={pdfData.foto} judul={judul} keterangan={dicetak()} />
        </div>
      )}
    </div>
  );
};
