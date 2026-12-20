// src/components/features/peralatan/UnitDetailSheet.tsx
// Detail satu unit (bottom sheet). Dua halaman, Info dan Riwayat, berpindah dengan geser kiri/kanan
// (CSS scroll-snap bawaan browser, tanpa pustaka) atau ketuk judul halaman.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Copy, Image as ImageIcon, MapPin, Radiation, X } from 'lucide-react';
import { countHistory, type LaporanRow } from '../../../lib/utils/unitHistoryMatch';
import { umurTahun, type PeralatanUnit } from '../../../lib/utils/peralatanUnit';
import { activeGeneratorAt, formatTanggalPendek, type GeneratorRow } from '../../../lib/utils/generatorUnit';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';
import { GENERATOR_POSISI } from '../../../lib/utils/generatorMessage';
import { PhotoLightbox } from '../../shared/PhotoLightbox';
import { JENIS_STYLE, UnitRiwayat, type RiwayatFilter } from './UnitRiwayat';

interface Props {
  unit: PeralatanUnit;
  history: LaporanRow[];
  /** Unit lain di lokasi-titik yang sama. */
  sameTitik: PeralatanUnit[];
  generatorRows: GeneratorRow[];
  riwayatLoading: boolean;
  riwayatError: string | null;
  onClose: () => void;
  onSelectUnit: (u: PeralatanUnit) => void;
  onOpenData: () => void;
}

const Empty: React.FC<{ text: string }> = ({ text }) => <span className="italic font-normal text-slate-400">{text}</span>;

const Row: React.FC<{ k: string; children: React.ReactNode; mono?: boolean }> = ({ k, children, mono }) => (
  <div className="py-2 border-b border-slate-100 flex gap-3">
    <dt className="w-[120px] shrink-0 text-[12px] text-slate-500">{k}</dt>
    <dd className={`text-[13px] font-semibold text-slate-900 break-all min-w-0 ${mono ? 'font-mono' : ''}`}>{children}</dd>
  </div>
);

/** Foto kecil (ketuk untuk perbesar) di samping nilai baris. */
const Thumb: React.FC<{ url: string; alt: string; onClick: () => void }> = ({ url, alt, onClick }) => (
  <button type="button" onClick={onClick} aria-label={`Perbesar ${alt}`} className="shrink-0 -my-1 rounded-lg">
    <img src={cloudinaryThumbUrl(url, 96)} alt={alt} loading="lazy" className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-slate-100" />
  </button>
);

export const UnitDetailSheet: React.FC<Props> = ({ unit, history, sameTitik, generatorRows, riwayatLoading, riwayatError, onClose, onSelectUnit, onOpenData }) => {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<RiwayatFilter>('Semua');
  const [foto, setFoto] = useState<{ url: string; title: string; subtitle: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const pagerRef = useRef<HTMLDivElement>(null);
  const counts = useMemo(() => countHistory(history), [history]);
  const umur = umurTahun(unit.tahunInstalasi, new Date());

  // Kunci gulir halaman di belakang selama sheet terbuka.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !foto) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose, foto]);

  // Unit lain dipilih dari sheet ini: kembali ke Info, filter Semua.
  useEffect(() => {
    setFilter('Semua');
    goTo(0, 'auto');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.unitId]);

  const goTo = (p: number, behavior: ScrollBehavior = 'smooth') => {
    setPage(p);
    const el = pagerRef.current;
    if (el) el.scrollTo({ left: p * el.clientWidth, behavior });
  };

  const onScroll = () => {
    const el = pagerRef.current;
    if (!el || !el.clientWidth) return;
    const p = Math.round(el.scrollLeft / el.clientWidth);
    if (p !== page) setPage(p);
  };

  const copySn = async () => {
    try {
      await navigator.clipboard.writeText(unit.sn);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard ditolak browser: tidak ada yang perlu dilakukan */
    }
  };

  const bukaRiwayat = (f: RiwayatFilter) => {
    setFilter(f);
    goTo(1);
  };

  const isXRay = unit.jenis === 'X-Ray';

  return (
    <>
    <div className="fixed inset-0 z-40 bg-slate-900/50 flex items-end justify-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detail ${unit.tipe} ${unit.lokasiLabel}`}
        className="w-full max-w-lg bg-white rounded-t-2xl shadow-2xl flex flex-col h-[92dvh]"
        onClick={e => e.stopPropagation()}
      >
        <div className="pt-2 shrink-0">
          <div className="mx-auto w-10 h-1.5 rounded-full bg-slate-300" />
          <div className="px-4 pt-2 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold px-2 py-0.5 bg-slate-800 text-white rounded flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {unit.lokasiLabel || '-'}
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">{unit.milik}</span>
                {unit.status && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                      unit.status === 'operasi' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                  >
                    {unit.status}
                  </span>
                )}
              </div>
              <p className="text-base font-black text-slate-900 mt-1">{unit.tipe}</p>
              <p className="text-xs text-slate-500 font-mono">{unit.sn ? `S/N ${unit.sn}` : <Empty text="S/N belum ada" />}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Tutup" className="w-11 h-11 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 px-4" role="tablist">
            {['Info', 'Riwayat'].map((label, i) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={page === i}
                onClick={() => goTo(i)}
                className={`min-h-[44px] text-sm font-bold ${page === i ? 'text-blue-700 border-b-2 border-blue-700' : 'text-slate-500 border-b border-slate-200'}`}
              >
                {label}
                {i === 1 && <span className={`ml-1 text-[11px] px-1.5 py-0.5 rounded-full ${page === 1 ? 'bg-blue-100' : 'bg-slate-100'}`}>{counts.total}</span>}
              </button>
            ))}
          </div>
        </div>

        <div ref={pagerRef} onScroll={onScroll} className="flex-1 min-h-0 flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none]">
          {/* ---------- Info ---------- */}
          <section className="w-full shrink-0 snap-start overflow-y-auto overscroll-contain px-4 pb-8" aria-label="Info">
            {unit.fotoUrl ? (
              <button type="button" onClick={() => setFoto({ url: unit.fotoUrl, title: `${unit.tipe} · ${unit.lokasiLabel}`, subtitle: unit.sn ? `S/N ${unit.sn}` : 'Foto unit' })} className="mt-3 relative w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block">
                <img src={unit.fotoUrl} alt={`Foto ${unit.tipe} ${unit.lokasiLabel}`} className="w-full h-48 object-cover" />
                <span className="absolute top-2 right-2 bg-black/60 text-white text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" /> ketuk untuk perbesar
                </span>
              </button>
            ) : (
              <div className="mt-3 flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
                <div className="w-14 h-14 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-600">Foto unit belum ada</p>
                  <p className="text-[11px] text-slate-500">
                    Tambahkan di <b>Data › Manajemen Aset › Unit Peralatan</b> (wajib login)
                  </p>
                </div>
                <button type="button" onClick={onOpenData} className="shrink-0 min-h-[44px] px-3 rounded-lg bg-white border border-slate-300 text-xs font-bold text-blue-700">
                  Buka Data ›
                </button>
              </div>
            )}

            <div className="mt-3 grid grid-cols-3 gap-2">
              {(['Perbaikan', 'Kegiatan', 'Kalibrasi'] as const).map(j => (
                <button key={j} type="button" onClick={() => bukaRiwayat(j)} className="rounded-xl border border-slate-200 p-2 min-h-[56px] text-left hover:bg-slate-50">
                  <span className={`text-[10px] font-bold uppercase flex items-center gap-1 ${JENIS_STYLE[j].text}`}>
                    {JENIS_STYLE[j].icon} {j}
                  </span>
                  <span className="block text-xl font-black text-slate-900">{counts[j]}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {counts.terakhir ? `Laporan terakhir ${formatTanggalPendek(counts.terakhir)} · geser ke kiri untuk Riwayat` : 'Geser ke kiri untuk Riwayat'}
            </p>

            <h3 className="mt-4 text-[11px] font-black text-slate-500 uppercase">Identitas</h3>
            <dl>
              <Row k="Jenis">{unit.jenis || <Empty text="-" />}</Row>
              <Row k="Tipe">{unit.tipe || <Empty text="-" />}</Row>
              <Row k="Varian">{unit.varian || <Empty text="-" />}</Row>
              <Row k="Serial number" mono>
                {unit.sn ? (
                  <span className="flex items-center gap-2">
                    {unit.sn}
                    <button type="button" onClick={copySn} aria-label="Salin S/N" className="w-9 h-9 -my-1.5 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
                      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    </button>
                    {unit.fotoSnUrl && (
                      <Thumb url={unit.fotoSnUrl} alt={`Foto S/N ${unit.sn}`} onClick={() => setFoto({ url: unit.fotoSnUrl, title: `Foto S/N · ${unit.tipe}`, subtitle: `S/N ${unit.sn} · ${unit.lokasiLabel}` })} />
                    )}
                  </span>
                ) : (
                  <Empty text="belum diisi" />
                )}
              </Row>
              <Row k="No. sertifikasi" mono>{unit.noSertifikasi || <Empty text="belum diisi" />}</Row>
              {isXRay && <Row k="Kode sumber" mono>{unit.kodeSumber || <Empty text="belum diisi" />}</Row>}
              <Row k="Milik">{unit.milik}</Row>
            </dl>

            <h3 className="mt-4 text-[11px] font-black text-slate-500 uppercase">Penempatan &amp; teknis</h3>
            <dl>
              <Row k="Lokasi">{unit.lokasiLabel || <Empty text="-" />}</Row>
              <Row k="Status">{unit.status || <Empty text="-" />}</Row>
              <Row k="Tahun instalasi">
                {unit.tahunInstalasi ? `${unit.tahunInstalasi}${umur !== null ? ` · ${umur} tahun` : ''}` : <Empty text="belum diisi" />}
              </Row>
              <Row k="Ampere">{unit.ampere || <Empty text="belum diisi" />}</Row>
              <Row k="Catatan">{unit.catatan ? <span className="whitespace-pre-wrap font-normal">{unit.catatan}</span> : <Empty text="-" />}</Row>
            </dl>

            {isXRay && (
              <>
                <h3 className="mt-4 text-[11px] font-black text-slate-500 uppercase flex items-center gap-1">
                  <Radiation className="w-3.5 h-3.5 text-amber-800" /> Generator terpasang
                </h3>
                <dl>
                  {GENERATOR_POSISI.map(p => {
                    const g = activeGeneratorAt(generatorRows, unit.unitId, p);
                    return (
                      <Row key={p} k={p} mono>
                        {g ? (
                          <span className="flex items-start gap-2">
                            <span className="min-w-0 flex-1">
                              {g.serial_number}
                              <span className="block font-sans font-normal text-[11px] text-slate-500">sejak {formatTanggalPendek(g.dipasang_pada)}</span>
                            </span>
                            {g.foto_url && (
                              <Thumb url={g.foto_url} alt={`Foto generator ${p.toLowerCase()} ${g.serial_number}`} onClick={() => setFoto({ url: g.foto_url, title: `Generator ${p.toLowerCase()} · ${unit.lokasiLabel}`, subtitle: `S/N ${g.serial_number}` })} />
                            )}
                          </span>
                        ) : (
                          <Empty text="belum tercatat" />
                        )}
                      </Row>
                    );
                  })}
                </dl>
              </>
            )}

            {sameTitik.length > 0 && (
              <>
                <h3 className="mt-4 text-[11px] font-black text-slate-500 uppercase">Unit lain di {unit.lokasiLabel}</h3>
                <div className="mt-1 space-y-1.5">
                  {sameTitik.map(u => (
                    <button key={u.unitId} type="button" onClick={() => onSelectUnit(u)} className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 text-left flex items-center gap-2 hover:bg-slate-50">
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">{u.jenis}</span>
                      <span className="text-[13px] font-semibold text-slate-800 truncate flex-1">{u.tipe}</span>
                      <span className="text-[11px] font-mono text-slate-500">{u.sn || '-'}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* ---------- Riwayat ---------- */}
          <section className="w-full shrink-0 snap-start overflow-y-auto overscroll-contain" aria-label="Riwayat">
            <UnitRiwayat
              unit={unit}
              history={history}
              generatorRows={generatorRows}
              loading={riwayatLoading}
              error={riwayatError}
              filter={filter}
              onFilter={setFilter}
              onFoto={(url, title, subtitle) => setFoto({ url, title, subtitle })}
            />
          </section>
        </div>
      </div>
    </div>
    {/* Di luar latar sheet: klik di dalam portal lightbox tidak ikut menutup sheet. */}
    {foto && <PhotoLightbox url={foto.url} title={foto.title} subtitle={foto.subtitle} onClose={() => setFoto(null)} />}
    </>
  );
};
