// src/components/features/unit-form/useUnitMediaForm.ts
// State dan penyimpanan bagian form edit unit yang dipakai bersama oleh Data › Unit Peralatan dan
// Data › Penempatan Mesin (modal Edit Unit): foto unit, foto label S/N (X-Ray), serta S/N, S/N tabung,
// dan foto generator per posisi (X-Ray). Tampilan ada di UnitMediaFields.tsx.
//
// Generator: baris yang sedang terpasang dikoreksi lewat rpc koreksi_generator, posisi yang belum
// tercatat diisi lewat rpc isi_generator_awal. Penggantian generator tetap lewat Perbaikan / Kegiatan.

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { uploadPhotoToCloudinary } from '../../../lib/services/cloudinaryService';
import { getErrorMessage } from '../../../lib/utils/errorUtils';
import type { GeneratorPosisi } from '../../../lib/utils/generatorMessage';
import type { GeneratorRow } from '../../../lib/utils/generatorUnit';
import {
  initialGeneratorDrafts,
  planGeneratorEdits,
  type GeneratorAction,
  type GeneratorDraft,
  type GeneratorDrafts,
} from '../../../lib/utils/generatorKoreksi';
import { useGeneratorStore } from '../../../store/useGeneratorStore';

/** URL pratinjau untuk file yang baru dipilih; dilepas otomatis saat file berganti atau komponen ditutup. */
const useObjectUrl = (file: File | null) => {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  return url;
};

const uploadOrThrow = async (file: File, category: 'Unit' | 'Generator', label: string) => {
  const res = await uploadPhotoToCloudinary(file, undefined, { category });
  if (res.status !== 'success' || !res.url?.startsWith('https://')) {
    throw new Error(`${label} gagal diunggah: ${res.message || 'tanpa keterangan'}`);
  }
  return res.url;
};

/** Simpan langkah generator berurutan. Gagal di tengah → Error dengan pesan per posisi. */
const saveGeneratorActions = async (unitId: string, actions: GeneratorAction<File>[]) => {
  for (const a of actions) {
    let fotoUrl = a.kind === 'koreksi' ? a.fotoUrl : '';
    if (a.file) fotoUrl = await uploadOrThrow(a.file, 'Generator', `Foto generator ${a.posisi.toLowerCase()}`);
    const { error } = a.kind === 'koreksi'
      ? await supabase.rpc('koreksi_generator', { p_id: a.id, p_sn: a.sn, p_foto_url: fotoUrl, p_sn_tabung: a.snTabung })
      : await supabase.rpc('isi_generator_awal', { p_unit: unitId, p_posisi: a.posisi, p_sn: a.sn, p_foto_url: fotoUrl, p_sn_tabung: a.snTabung || null });
    if (error) throw new Error(`${a.posisi}: ${error.message}`);
  }
};

export interface UnitMediaForm {
  fotoUrl: string;
  fotoFile: File | null;
  fotoPreview: string;
  fotoSnUrl: string;
  fotoSnFile: File | null;
  fotoSnPreview: string;
  genDrafts: GeneratorDrafts<File>;
  genPreview: Record<GeneratorPosisi, string>;
  lightbox: { url: string; title: string } | null;
  setFotoFile: (f: File | null) => void;
  clearFoto: () => void;
  setFotoSnFile: (f: File | null) => void;
  clearFotoSn: () => void;
  setGenDraft: (posisi: GeneratorPosisi, patch: Partial<GeneratorDraft<File>>) => void;
  setLightbox: (v: { url: string; title: string } | null) => void;
  /** Isi form dari unit tersimpan (null = form kosong untuk unit baru). */
  load: (unit: { id?: string; foto_url?: string | null; foto_sn_url?: string | null } | null, generatorRows: GeneratorRow[]) => void;
  /** Cek isian generator sebelum apa pun disimpan. Hanya untuk unit X-Ray yang sudah tersimpan. */
  planGenerators: (isXRay: boolean, unitId: string | null, generatorRows: GeneratorRow[]) => { actions: GeneratorAction<File>[]; error: string | null };
  /** Unggah foto baru lalu isi kolom foto_url (dan foto_sn_url untuk X-Ray) pada payload update/insert. */
  applyPhotos: (payload: Record<string, unknown>, isXRay: boolean) => Promise<void>;
  /**
   * Simpan generator setelah data unit tersimpan. Gagal → Error berisi pesan lengkap
   * ("Data unit tersimpan, tetapi generator gagal ..."). Data generator dimuat ulang dalam kedua kasus.
   */
  saveGenerators: (unitId: string, actions: GeneratorAction<File>[]) => Promise<void>;
}

export const useUnitMediaForm = (): UnitMediaForm => {
  const [fotoUrl, setFotoUrl] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoSnUrl, setFotoSnUrl] = useState('');
  const [fotoSnFile, setFotoSnFile] = useState<File | null>(null);
  const [genDrafts, setGenDrafts] = useState<GeneratorDrafts<File>>(() => initialGeneratorDrafts<File>([], null));
  // S/N generator wajib: tanpa data generator yang termuat, form akan salah menganggap semuanya belum diisi.
  const [generatorsReady, setGeneratorsReady] = useState(false);
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);
  const fotoPreview = useObjectUrl(fotoFile);
  const fotoSnPreview = useObjectUrl(fotoSnFile);
  const genPreviewVertikal = useObjectUrl(genDrafts.Vertikal.file);
  const genPreviewHorizontal = useObjectUrl(genDrafts.Horizontal.file);

  return {
    fotoUrl,
    fotoFile,
    fotoPreview,
    fotoSnUrl,
    fotoSnFile,
    fotoSnPreview,
    genDrafts,
    genPreview: { Vertikal: genPreviewVertikal, Horizontal: genPreviewHorizontal },
    lightbox,
    setFotoFile,
    clearFoto: () => { setFotoFile(null); setFotoUrl(''); },
    setFotoSnFile,
    clearFotoSn: () => { setFotoSnFile(null); setFotoSnUrl(''); },
    setGenDraft: (posisi, patch) => setGenDrafts(prev => ({ ...prev, [posisi]: { ...prev[posisi], ...patch } })),
    setLightbox,
    load: (unit, generatorRows) => {
      setFotoFile(null);
      setFotoUrl(unit?.foto_url || '');
      setFotoSnFile(null);
      setFotoSnUrl(unit?.foto_sn_url || '');
      setGenDrafts(initialGeneratorDrafts<File>(generatorRows, unit?.id || null));
      setGeneratorsReady(useGeneratorStore.getState().loaded);
      setLightbox(null);
    },
    planGenerators: (isXRay, unitId, generatorRows) => {
      if (!isXRay || !unitId) return { actions: [], error: null };
      if (!generatorsReady) return { actions: [], error: 'Data generator belum termuat saat form dibuka. Tutup form ini, tunggu sebentar, lalu buka lagi.' };
      return planGeneratorEdits(generatorRows, unitId, genDrafts);
    },
    applyPhotos: async (payload, isXRay) => {
      payload.foto_url = fotoFile ? await uploadOrThrow(fotoFile, 'Unit', 'Foto unit') : fotoUrl || null;
      // Unit non X-Ray tidak menyentuh kolom foto_sn_url (field tidak tampil).
      if (isXRay) payload.foto_sn_url = fotoSnFile ? await uploadOrThrow(fotoSnFile, 'Unit', 'Foto S/N') : fotoSnUrl || null;
    },
    saveGenerators: async (unitId, actions) => {
      if (actions.length === 0) return;
      try {
        await saveGeneratorActions(unitId, actions);
      } catch (err) {
        await useGeneratorStore.getState().fetchGenerators(true);
        throw new Error(`Data unit tersimpan, tetapi generator gagal disimpan (${getErrorMessage(err, 'tanpa keterangan')}). Periksa lalu Simpan lagi.`);
      }
      await useGeneratorStore.getState().fetchGenerators(true);
    },
  };
};
