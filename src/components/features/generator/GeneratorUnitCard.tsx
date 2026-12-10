// Kartu satu unit X-Ray di tab Generator: lokasi, milik, tipe, S/N unit, kode sumber, dan slot per posisi.

import React from 'react';
import { Camera, Cpu, History, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { GENERATOR_POSISI, type GeneratorPosisi } from '../../../lib/utils/generatorMessage';
import {
  activeGeneratorAt,
  formatTanggalPendek,
  isRecentReplacement,
  SUMBER_LABEL,
  type GeneratorRow,
  type XRayUnit,
} from '../../../lib/utils/generatorUnit';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';

export const MilikBadge: React.FC<{ milik: string }> = ({ milik }) => (
  <span
    className={`text-[11px] font-bold px-2 py-0.5 rounded border ${milik === 'API' ? 'bg-sky-100 text-sky-800 border-sky-200' : 'bg-amber-100 text-amber-800 border-amber-200'}`}
  >
    {milik}
  </span>
);

export const KodeSumberBadge: React.FC<{ kode: string }> = ({ kode }) => (
  <div
    className={`mt-1 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold px-2 py-0.5 rounded border ${kode ? 'text-emerald-800 bg-emerald-50 border-emerald-200' : 'text-slate-500 bg-white border-slate-300 border-dashed'}`}
  >
    <ShieldCheck className="w-3 h-3" /> Kode Sumber: {kode ? <strong className="font-mono">{kode}</strong> : <span className="italic">belum diisi</span>}
  </div>
);

interface Props {
  unit: XRayUnit;
  rows: GeneratorRow[];
  now: Date;
  isAdmin: boolean;
  onRiwayat: (unit: XRayUnit) => void;
  onFoto: (url: string, judul: string) => void;
  onIsiAwal: (unit: XRayUnit, posisi: GeneratorPosisi) => void;
}

export const GeneratorUnitCard: React.FC<Props> = ({ unit, rows, now, isAdmin, onRiwayat, onFoto, onIsiAwal }) => {
  const histCount = rows.filter(r => r.id_unit === unit.unitId).length;
  return (
    <div className="border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden">
      <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-start gap-2.5">
        <div className="bg-white border border-slate-200 p-2 rounded-lg text-slate-600">
          <Cpu className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold px-2 py-0.5 bg-slate-800 text-white rounded flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {unit.lokasiLabel}
            </span>
            <MilikBadge milik={unit.milik} />
          </div>
          <p className="text-sm font-bold text-slate-800 mt-1">{unit.tipe}</p>
          <div className="flex flex-col items-start">
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">
              S/N Unit X-Ray: {unit.snUnit ? <strong className="font-mono">{unit.snUnit}</strong> : <span className="italic text-slate-500">belum ada</span>}
            </div>
            <KodeSumberBadge kode={unit.kodeSumber} />
          </div>
        </div>
        {histCount > 0 && (
          <button
            type="button"
            onClick={() => onRiwayat(unit)}
            className="text-[11px] font-bold text-slate-600 bg-white border border-slate-300 rounded-lg px-2 py-1.5 flex items-center gap-1 hover:bg-slate-50 shrink-0"
          >
            <History className="w-3.5 h-3.5" /> Riwayat {histCount}
          </button>
        )}
      </div>
      <div className="p-2.5 grid grid-cols-1 gap-2">
        {GENERATOR_POSISI.map(posisi => {
          const g = activeGeneratorAt(rows, unit.unitId, posisi);
          if (!g) {
            return (
              <div key={posisi} className="flex gap-3 items-center p-2.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
                <div className="w-16 h-16 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-300 text-slate-700">{posisi}</span>
                  <p className="mt-1 text-sm font-semibold text-slate-500">Belum tercatat</p>
                  <p className="text-[11px] text-slate-400">Terisi otomatis saat Perbaikan / Kegiatan ganti generator</p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onIsiAwal(unit, posisi)}
                      className="mt-1.5 text-[11px] font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded-lg px-2 py-1 inline-flex items-center gap-1 hover:bg-orange-100"
                    >
                      <Plus className="w-3.5 h-3.5" /> Isi data awal
                    </button>
                  )}
                </div>
              </div>
            );
          }
          const recent = isRecentReplacement(g, now);
          return (
            <div key={posisi} className={`flex gap-3 items-start p-2.5 rounded-xl border ${recent ? 'border-orange-300 bg-orange-50/60' : 'border-slate-200 bg-white'}`}>
              <button
                type="button"
                onClick={() => onFoto(g.foto_url, `${unit.lokasiLabel} · ${posisi} · S/N ${g.serial_number}`)}
                className="w-16 h-16 rounded-lg overflow-hidden bg-slate-200 shrink-0 border border-slate-200"
                title="Perbesar foto"
              >
                <img src={cloudinaryThumbUrl(g.foto_url, 160)} alt={`Generator ${posisi} ${g.serial_number}`} className="w-full h-full object-cover" loading="lazy" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-800 text-white">{posisi}</span>
                  {recent && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-500 text-white">Baru diganti</span>}
                  {g.dipasang_kembali && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">Dipasang kembali</span>}
                </div>
                <p className="mt-1 text-sm text-slate-500">S/N Generator</p>
                <p className="font-mono font-bold text-slate-900 text-base leading-tight break-all">{g.serial_number}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  S/N tabung: {g.sn_tabung ? <b className="font-mono text-slate-800">{g.sn_tabung}</b> : <span className="text-slate-400">—</span>}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {SUMBER_LABEL[g.sumber]} · {formatTanggalPendek(g.dipasang_pada)}
                  {g.teknisi ? ` · ${g.teknisi}` : ''}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
