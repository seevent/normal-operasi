// Modal tab Generator: foto besar, riwayat per unit, isi data awal (admin), dan pilihan export.

import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle, Download, FileText, History, Lock, Plus, Tag, X } from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { GENERATOR_POSISI, type GeneratorPosisi } from '../../../lib/utils/generatorMessage';
import {
  formatTanggalPendek,
  SUMBER_LABEL,
  unitHistory,
  type GeneratorRow,
  type XRayUnit,
} from '../../../lib/utils/generatorUnit';
import { sumberText } from '../../../lib/utils/generatorExport';
import { compressImageFile } from '../../../lib/utils/canvasUtils';
import { uploadPhotoToCloudinary } from '../../../lib/services/cloudinaryService';
import { useGeneratorStore } from '../../../store/useGeneratorStore';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';

const Shell: React.FC<{ title: React.ReactNode; subtitle?: React.ReactNode; onClose: () => void; children: React.ReactNode }> = ({ title, subtitle, onClose, children }) => (
  <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-start justify-center p-2 sm:p-6 overflow-y-auto" onClick={onClose}>
    <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden mt-4" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between p-4 border-b border-slate-100">
        <div className="min-w-0">
          <h4 className="font-bold text-slate-800 flex items-center gap-2">{title}</h4>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600" aria-label="Tutup">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-4 space-y-4">{children}</div>
    </div>
  </div>
);

const unitSubtitle = (u: XRayUnit) => (
  <>
    {u.lokasiLabel} · {u.tipe} · S/N unit {u.snUnit ? <b className="font-mono">{u.snUnit}</b> : <i>belum ada</i>}
  </>
);

export const FotoModal: React.FC<{ url: string; judul: string; onClose: () => void }> = ({ url, judul, onClose }) => (
  <div className="fixed inset-0 z-[70] bg-slate-950/85 flex flex-col items-center justify-center p-3" onClick={onClose}>
    <img src={url} alt={judul} className="max-w-full max-h-[80vh] rounded-lg shadow-2xl object-contain" />
    <p className="mt-3 text-sm text-white font-semibold text-center">{judul}</p>
    <a href={url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} className="mt-1 text-xs text-sky-300 underline">
      Buka foto asli
    </a>
  </div>
);

interface LaporanInfo {
  id: string;
  tanggal: string;
  shift: string;
  jenis: string;
  status: string;
  tindak_lanjut: string;
}

const statusBadge = (r: GeneratorRow, units: XRayUnit[]) => {
  if (!r.dilepas_pada) return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">TERPASANG</span>;
  if (r.kondisi_dilepas === 'Dipindah') {
    const ke = units.find(u => u.unitId === r.dipindah_ke_unit);
    return <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 uppercase">Dipindah ke {ke?.lokasiLabel || 'unit lain'}</span>;
  }
  return (
    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${r.kondisi_dilepas === 'Rusak' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-700'}`}>
      DILEPAS · {String(r.kondisi_dilepas).toUpperCase()}
    </span>
  );
};

export const RiwayatModal: React.FC<{
  unit: XRayUnit;
  rows: GeneratorRow[];
  units: XRayUnit[];
  onClose: () => void;
  onFoto: (url: string, judul: string) => void;
}> = ({ unit, rows, units, onClose, onFoto }) => {
  const hist = unitHistory(rows, unit.unitId);
  const [laporan, setLaporan] = useState<Record<string, LaporanInfo>>({});
  const [terbuka, setTerbuka] = useState<string | null>(null);

  useEffect(() => {
    const ids = Array.from(new Set(rows.filter(r => r.id_unit === unit.unitId).flatMap(r => [r.id_laporan, r.dilepas_oleh_laporan]).filter(Boolean))) as string[];
    if (!ids.length) return;
    let batal = false;
    supabase
      .from('laporan_operasional')
      .select('id, tanggal, shift, jenis, status, tindak_lanjut')
      .in('id', ids)
      .then(({ data, error }) => {
        if (error) console.warn('Gagal memuat laporan generator:', error.message);
        if (!batal && data) setLaporan(Object.fromEntries((data as LaporanInfo[]).map(l => [l.id, l])));
      });
    return () => {
      batal = true;
    };
  }, [rows, unit.unitId]);

  const LaporanLink: React.FC<{ id?: string | null; label: string }> = ({ id, label }) => {
    if (!id) return null;
    const l = laporan[id];
    const key = `${label}-${id}`;
    return (
      <div className="mt-0.5">
        <button type="button" onClick={() => setTerbuka(terbuka === key ? null : key)} className="text-[11px] font-semibold text-blue-600 flex items-center gap-1 hover:underline">
          <FileText className="w-3 h-3" /> {label}
          {l ? ` ${l.jenis} ${formatTanggalPendek(l.tanggal)} · ${l.shift}` : ''}
        </button>
        {terbuka === key && (
          <div className="mt-1 text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 whitespace-pre-wrap">
            {l ? (
              <>
                <b>Status:</b> {l.status}
                {'\n'}
                <b>Tindak lanjut:</b>
                {'\n'}
                {l.tindak_lanjut}
              </>
            ) : (
              'Laporan tidak ditemukan (mungkin sudah dihapus).'
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Shell title={<><History className="w-5 h-5 text-orange-500" /> Riwayat Generator</>} subtitle={unitSubtitle(unit)} onClose={onClose}>
      {GENERATOR_POSISI.map(posisi => (
        <div key={posisi}>
          <p className="text-xs font-black uppercase tracking-wide text-slate-500 mb-2">{posisi}</p>
          {hist[posisi].length === 0 ? (
            <p className="text-sm text-slate-400">Belum tercatat · belum ada riwayat</p>
          ) : (
            <ol className="relative border-l-2 border-slate-200 ml-2 space-y-3">
              {hist[posisi].map(r => (
                <li key={r.id} className="ml-4 relative">
                  <span className={`absolute -left-[23px] top-1 w-3 h-3 rounded-full ${r.dilepas_pada ? 'bg-slate-400' : 'bg-orange-500 ring-4 ring-orange-100'}`} />
                  <div className="flex gap-2.5">
                    <button type="button" onClick={() => onFoto(r.foto_url, `${unit.lokasiLabel} · ${posisi} · S/N ${r.serial_number}`)} className="w-12 h-12 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                      <img src={cloudinaryThumbUrl(r.foto_url, 120)} alt={`S/N ${r.serial_number}`} className="w-full h-full object-cover" loading="lazy" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-mono font-bold break-all ${r.dilepas_pada ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{r.serial_number}</span>
                        {statusBadge(r, units)}
                        {r.dipasang_kembali && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">DIPASANG KEMBALI</span>}
                      </div>
                      <p className="text-[11px] text-slate-600">
                        S/N tabung: {r.sn_tabung ? <b className="font-mono">{r.sn_tabung}</b> : <span className="text-slate-400">—</span>}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {r.dilepas_pada
                          ? `${formatTanggalPendek(r.dipasang_pada)} – ${formatTanggalPendek(r.dilepas_pada)}`
                          : `Sejak ${formatTanggalPendek(r.dipasang_pada)}`}{' '}
                        · {sumberText(r, rows, units)}
                      </p>
                      {r.catatan_dilepas && (
                        <p className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 mt-0.5 w-fit">
                          <b>Catatan:</b> {r.catatan_dilepas}
                        </p>
                      )}
                      <LaporanLink id={r.id_laporan} label={`Laporan pemasangan (${SUMBER_LABEL[r.sumber]})`} />
                      <LaporanLink id={r.dilepas_oleh_laporan} label="Laporan pelepasan" />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </Shell>
  );
};

export const IsiDataAwalModal: React.FC<{
  unit: XRayUnit;
  rows: GeneratorRow[];
  posisiAwal: GeneratorPosisi;
  onClose: () => void;
}> = ({ unit, rows, posisiAwal, onClose }) => {
  const kosong = GENERATOR_POSISI.filter(p => !rows.some(r => r.id_unit === unit.unitId && r.posisi === p && !r.dilepas_pada));
  const [posisi, setPosisi] = useState<GeneratorPosisi>(kosong.includes(posisiAwal) ? posisiAwal : kosong[0]);
  const [sn, setSn] = useState('');
  const [tabung, setTabung] = useState('');
  const [foto, setFoto] = useState<{ file: File; preview: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (foto?.preview.startsWith('blob:')) URL.revokeObjectURL(foto.preview);
  }, [foto]);

  const simpan = async () => {
    setError(null);
    if (!posisi) return setError('Semua posisi unit ini sudah tercatat.');
    if (!sn.trim()) return setError('S/N generator wajib diisi.');
    if (!foto) return setError('Foto generator wajib diunggah.');
    setSaving(true);
    try {
      const res = await uploadPhotoToCloudinary(foto.file, undefined, { category: 'Generator' });
      if (!res || res.status !== 'success' || !res.url?.startsWith('https://')) throw new Error(`Foto gagal diunggah${res?.message ? `: ${res.message}` : ''}.`);
      const { error: rpcError } = await supabase.rpc('isi_generator_awal', {
        p_unit: unit.unitId,
        p_posisi: posisi,
        p_sn: sn.trim(),
        p_foto_url: res.url,
        p_sn_tabung: tabung.trim() || null,
      });
      if (rpcError) throw new Error(rpcError.message);
      await useGeneratorStore.getState().fetchGenerators(true);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Shell title={<><Plus className="w-5 h-5 text-orange-500" /> Isi Data Awal Generator</>} subtitle={unitSubtitle(unit)} onClose={onClose}>
      <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 flex gap-2">
        <Lock className="w-4 h-4 shrink-0" />
        <span>
          Hanya untuk admin (login di tab Data). Dipakai sekali untuk mencatat generator yang <b>sudah terpasang</b> sebelum fitur ini ada. Penggantian berikutnya wajib lewat tab Perbaikan / Kegiatan.
        </span>
      </div>
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">Posisi</p>
        <div className="grid grid-cols-2 gap-2">
          {GENERATOR_POSISI.map(p => {
            const bisa = kosong.includes(p);
            return (
              <button
                key={p}
                type="button"
                disabled={!bisa}
                onClick={() => setPosisi(p)}
                className={`py-2.5 rounded-xl font-bold text-sm ${p === posisi ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-700'} disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {p} {p === posisi ? '✓' : !bisa ? '(sudah ada)' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          S/N generator <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={sn} onChange={e => setSn(e.target.value)} placeholder="Ketik S/N sesuai label" className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono outline-none focus:ring-2 focus:ring-amber-500" />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          S/N tabung <span className="text-slate-400 text-xs font-normal">(Opsional)</span>
        </label>
        <input value={tabung} onChange={e => setTabung(e.target.value)} placeholder="Boleh kosong" className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono outline-none focus:ring-2 focus:ring-amber-500" />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Foto generator <span className="text-rose-500">*</span>
        </label>
        <input
          id="gen-awal-foto"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              setFoto(await compressImageFile(file, 1600, 1600, 0.8));
            } catch {
              setFoto({ file, preview: URL.createObjectURL(file) });
            }
          }}
        />
        {foto ? (
          <div className="flex items-center gap-3">
            <img src={foto.preview} alt="Foto generator" className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-emerald-600 flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> 1 foto siap
              </p>
              <label htmlFor="gen-awal-foto" className="font-bold text-blue-600 cursor-pointer hover:underline">
                Ganti foto
              </label>
            </div>
          </div>
        ) : (
          <label htmlFor="gen-awal-foto" className="h-24 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100">
            <Camera className="w-7 h-7" />
            <span className="text-xs font-bold mt-1">Ambil / pilih foto</span>
          </label>
        )}
      </div>
      {error && <p className="text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2">{error}</p>}
      <button type="button" disabled={saving} onClick={simpan} className="w-full py-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-bold rounded-xl">
        {saving ? 'Menyimpan…' : 'Simpan Data Awal'}
      </button>
    </Shell>
  );
};

export interface ExportPilihan {
  riwayat: boolean;
  foto: boolean;
}

export const ExportDialog: React.FC<{
  jenis: 'pdf' | 'xlsx';
  keterangan: string;
  busy: boolean;
  onClose: () => void;
  onExport: (p: ExportPilihan) => void;
}> = ({ jenis, keterangan, busy, onClose, onExport }) => {
  const [riwayat, setRiwayat] = useState(false);
  const [foto, setFoto] = useState(true);
  const Opsi: React.FC<{ checked: boolean; disabled?: boolean; onChange?: (v: boolean) => void; children: React.ReactNode }> = ({ checked, disabled, onChange, children }) => (
    <label className={`flex items-center gap-2 text-sm text-slate-700 ${disabled ? 'opacity-70' : 'cursor-pointer'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange?.(e.target.checked)} className="w-5 h-5 rounded border-slate-400 text-blue-600" />
      {children}
    </label>
  );
  return (
    <Shell
      title={<><Download className="w-5 h-5 text-orange-500" /> Export Data Generator ({jenis === 'pdf' ? 'PDF' : 'Excel'})</>}
      subtitle={<>Mengikuti pencarian &amp; filter aktif: <b>{keterangan}</b></>}
      onClose={busy ? () => {} : onClose}
    >
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">Isi</p>
        <div className="space-y-2">
          <Opsi checked disabled>Generator terpasang saat ini (1 baris per posisi)</Opsi>
          <Opsi checked={riwayat} onChange={setRiwayat}>Sertakan riwayat penggantian</Opsi>
          <Opsi checked={foto} onChange={setFoto}>Sertakan foto generator</Opsi>
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        Foto ditanam di sel Excel / halaman PDF (diperkecil, seperti export Laporan Shift). Posisi yang belum tercatat tetap muncul sebagai baris "Belum tercatat".
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="py-2.5 rounded-xl border border-slate-300 font-bold text-slate-600 disabled:opacity-50">
          Batal
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onExport({ riwayat, foto })}
          className={`py-2.5 rounded-xl font-bold text-white disabled:opacity-60 ${jenis === 'pdf' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-blue-600 hover:bg-blue-700'}`}
        >
          {busy ? 'Menyiapkan…' : `Unduh ${jenis === 'pdf' ? 'PDF' : 'Excel'}`}
        </button>
      </div>
    </Shell>
  );
};
