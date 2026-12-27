// src/components/features/unit-form/UnitMediaFields.tsx
// Tampilan bagian form edit unit yang dipakai bersama oleh Data › Unit Peralatan dan Data › Penempatan
// Mesin (modal Edit Unit): foto unit, foto label S/N (X-Ray), serta S/N, S/N tabung, dan foto generator (X-Ray).
// State dan penyimpanan ada di useUnitMediaForm.ts.

import React from 'react';
import { Camera, Radiation, Tag, Trash2 } from 'lucide-react';
import { cloudinaryThumbUrl } from '../../../lib/utils/cloudinaryThumb';
import { GENERATOR_POSISI } from '../../../lib/utils/generatorMessage';
import { activeGeneratorAt, type GeneratorRow } from '../../../lib/utils/generatorUnit';
import { PhotoLightbox } from '../../shared/PhotoLightbox';
import type { UnitMediaForm } from './useUnitMediaForm';

/** Kotak foto form: pratinjau (ketuk untuk perbesar), pilih/ganti, dan hapus (bila diizinkan). */
const PhotoPicker: React.FC<{
  label: React.ReactNode;
  alt: string;
  previewUrl: string;
  storedUrl: string;
  hint?: React.ReactNode;
  onPick: (file: File) => void;
  onClear?: () => void;
  clearLabel?: string;
  onView: (url: string) => void;
}> = ({ label, alt, previewUrl, storedUrl, hint, onPick, onClear, clearLabel = 'Hapus foto', onView }) => {
  const ada = !!(previewUrl || storedUrl);
  return (
    <div>
      <div className="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">{label}</div>
      <div className="flex items-center gap-3">
        {ada ? (
          <button type="button" onClick={() => onView(previewUrl || storedUrl)} aria-label={`Perbesar ${alt}`} className="shrink-0 rounded-xl">
            <img
              src={previewUrl || cloudinaryThumbUrl(storedUrl, 192)}
              alt={alt}
              className="w-24 h-24 rounded-xl object-cover border border-blue-200 bg-white"
            />
          </button>
        ) : (
          <div className="w-24 h-24 rounded-xl border-2 border-dashed border-blue-200 bg-white flex items-center justify-center text-slate-300 shrink-0">
            <Camera className="w-7 h-7" />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-white border border-blue-300 text-sm font-bold text-blue-700 cursor-pointer hover:bg-blue-50">
            <Camera className="w-4 h-4" /> {ada ? 'Ganti foto' : 'Ambil / pilih foto'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                if (f) onPick(f);
                e.target.value = '';
              }}
            />
          </label>
          {ada && onClear && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-[44px] px-4 inline-flex items-center gap-1.5 rounded-xl text-sm font-bold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="w-4 h-4" /> {clearLabel}
            </button>
          )}
        </div>
      </div>
      {hint && <p className="text-[11px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
};

/** Foto unit, foto S/N (X-Ray), dan generator (X-Ray) beserta lightbox-nya. */
export const UnitMediaFields: React.FC<{
  media: UnitMediaForm;
  isXRay: boolean;
  /** id unit tersimpan; null untuk unit baru (generator baru bisa diisi setelah unit tersimpan). */
  unitId: string | null;
  generatorRows: GeneratorRow[];
}> = ({ media, isXRay, unitId, generatorRows }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <PhotoPicker
        label={<><Camera className="w-3.5 h-3.5 text-blue-600" /> Foto Unit (Opsional)</>}
        alt="Foto unit"
        previewUrl={media.fotoPreview}
        storedUrl={media.fotoUrl}
        hint="1 foto per unit. Diunggah saat Simpan; tampil di detail unit pada tab Peralatan."
        onPick={media.setFotoFile}
        onClear={media.clearFoto}
        onView={url => media.setLightbox({ url, title: 'Foto unit' })}
      />
      {isXRay && (
        <PhotoPicker
          label={<><Tag className="w-3.5 h-3.5 text-blue-600" /> Foto S/N X-Ray <span className="text-slate-400 font-normal">(Opsional)</span></>}
          alt="Foto label S/N"
          previewUrl={media.fotoSnPreview}
          storedUrl={media.fotoSnUrl}
          hint="Foto label/plat serial number unit. Diunggah saat Simpan."
          onPick={media.setFotoSnFile}
          onClear={media.clearFotoSn}
          onView={url => media.setLightbox({ url, title: 'Foto S/N unit' })}
        />
      )}
    </div>

    {isXRay && (
      <div className="bg-amber-50/70 p-3 sm:p-4 rounded-xl border border-amber-200/70">
        <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5 mb-1">
          <Radiation className="w-3.5 h-3.5" /> Generator
        </p>
        {!unitId ? (
          <p className="text-[11px] text-slate-600">Simpan unit dulu; S/N dan foto generator bisa diisi lewat Edit setelah unit tersimpan.</p>
        ) : (
          <>
            <p className="text-[11px] text-slate-600 mb-3">
              Untuk <b>koreksi data</b> (salah ketik S/N, S/N tabung, foto kurang jelas). Penggantian generator tetap lewat tab Perbaikan / Kegiatan agar riwayat lepas-pasang tercatat.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {GENERATOR_POSISI.map(posisi => {
                const aktif = activeGeneratorAt(generatorRows, unitId, posisi);
                const label = posisi.toLowerCase();
                return (
                  <div key={posisi} className="bg-white/70 rounded-xl border border-amber-200/70 p-3 space-y-2">
                    <p className="text-xs font-black text-slate-700">
                      {posisi}{' '}
                      {!aktif && <span className="font-normal italic text-slate-400">· belum tercatat</span>}
                    </p>
                    <div>
                      <label htmlFor={`gen-sn-${posisi}`} className="block text-xs font-bold text-blue-900 mb-1">
                        S/N generator {label} <span className="text-rose-600 font-normal">(Wajib)</span>
                      </label>
                      <input
                        id={`gen-sn-${posisi}`}
                        type="text"
                        value={media.genDrafts[posisi].sn}
                        onChange={(e) => media.setGenDraft(posisi, { sn: e.target.value })}
                        placeholder="Wajib diisi"
                        aria-required="true"
                        className="w-full p-2.5 border border-blue-200 rounded-xl text-sm font-mono bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor={`gen-tabung-${posisi}`} className="block text-xs font-bold text-blue-900 mb-1">
                        S/N tabung {label} <span className="text-slate-400 font-normal">(Opsional)</span>
                      </label>
                      <input
                        id={`gen-tabung-${posisi}`}
                        type="text"
                        value={media.genDrafts[posisi].snTabung}
                        onChange={(e) => media.setGenDraft(posisi, { snTabung: e.target.value })}
                        placeholder="Boleh kosong"
                        className="w-full p-2.5 border border-blue-200 rounded-xl text-sm font-mono bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <PhotoPicker
                      label={<><Camera className="w-3.5 h-3.5 text-blue-600" /> Foto generator {label} {!aktif && <span className="text-rose-600 font-normal">(Wajib)</span>}</>}
                      alt={`Foto generator ${label}`}
                      previewUrl={media.genPreview[posisi]}
                      storedUrl={aktif?.foto_url || ''}
                      onPick={file => media.setGenDraft(posisi, { file })}
                      onClear={media.genDrafts[posisi].file ? () => media.setGenDraft(posisi, { file: null }) : undefined}
                      clearLabel="Batalkan foto baru"
                      onView={url => media.setLightbox({ url, title: `Foto generator ${label}` })}
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    )}

    {media.lightbox && <PhotoLightbox url={media.lightbox.url} title={media.lightbox.title} onClose={() => media.setLightbox(null)} />}
  </div>
);
