// src/lib/hooks/useGantiGenerator.ts
// State form "Ganti Generator" untuk tab Perbaikan dan Kegiatan.
// - Perbaikan: unit otomatis dari Peralatan + Lokasi bila tepat satu; selain itu teknisi memilih unit.
// - Kegiatan: sama, bila Peralatan X-Ray dipilih beserta Lokasi bertingkat; selain itu teknisi memilih unit.
// Penyimpanan (unggah foto + rpc ganti_generator) dijalankan setelah laporan tersimpan, di latar belakang.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { supabase } from '../supabaseClient';
import { uploadPhotoToCloudinary } from '../services/cloudinaryService';
import { compressImageFile } from '../utils/canvasUtils';
import {
  GENERATOR_POSISI,
  validateGeneratorForm,
  type GeneratorGantiInfo,
  type GeneratorPosisi,
  type KondisiLama,
} from '../utils/generatorMessage';
import {
  activeGeneratorAt,
  buildXRayUnits,
  resolveUnitFromLokasi,
  snStatus,
  unitsForTipe,
  type SnStatus,
  type XRayUnit,
} from '../utils/generatorUnit';

export interface GeneratorBlockInput {
  posisi: GeneratorPosisi;
  sn: string;
  snTabung: string;
  foto: File | null;
  preview: string | null;
  kondisiLama: KondisiLama;
  catatan: string;
}

export interface UseGantiGeneratorOptions {
  sumber: 'perbaikan' | 'kegiatan';
  /** Nama tipe pada Pilihan Peralatan. */
  tipe: string;
  /** Baris lokasi form (lokasi1 = nama lokasi, lokasi2 = titik). Tanpa baris lokasi, unit selalu dipilih manual. */
  lokasiRows?: Array<{ lokasi1?: string; lokasi2?: string; isManual?: boolean }>;
}

const emptyBlock = (posisi: GeneratorPosisi, kondisiLama: KondisiLama): GeneratorBlockInput => ({
  posisi,
  sn: '',
  snTabung: '',
  foto: null,
  preview: null,
  kondisiLama,
  catatan: '',
});

export const useGantiGenerator = ({ sumber, tipe, lokasiRows }: UseGantiGeneratorOptions) => {
  const penempatanData = useMasterDataStore(s => s.penempatanData);
  const rows = useGeneratorStore(s => s.rows);
  const fetchGenerators = useGeneratorStore(s => s.fetchGenerators);
  const defaultKondisi: KondisiLama = sumber === 'perbaikan' ? 'Rusak' : 'Normal';

  const [aktif, setAktifState] = useState(false);
  const [pickedUnitId, setPickedUnitId] = useState<string>('');
  const [blocks, setBlocks] = useState<GeneratorBlockInput[]>([]);

  useEffect(() => {
    if (aktif) fetchGenerators();
  }, [aktif, fetchGenerators]);

  const units = useMemo(() => buildXRayUnits(penempatanData as any[]), [penempatanData]);
  const pickerUnits = useMemo(() => unitsForTipe(units, tipe), [units, tipe]);

  const filledLokasi = (lokasiRows || []).filter(r => String(r.lokasi1 || '').trim());
  const autoUnit =
    lokasiRows && filledLokasi.length === 1 && !filledLokasi[0].isManual
      ? resolveUnitFromLokasi(units, tipe, filledLokasi[0].lokasi1, filledLokasi[0].lokasi2)
      : null;
  const pickedUnit = pickerUnits.find(u => u.unitId === pickedUnitId) || null;
  const unit: XRayUnit | null = autoUnit || pickedUnit;

  // Pilihan unit yang tidak lagi ada di daftar (tipe berubah) dikosongkan.
  useEffect(() => {
    if (pickedUnitId && !pickerUnits.some(u => u.unitId === pickedUnitId)) setPickedUnitId('');
  }, [pickerUnits, pickedUnitId]);

  const revokeAll = (list: GeneratorBlockInput[]) =>
    list.forEach(b => b.preview?.startsWith('blob:') && URL.revokeObjectURL(b.preview));

  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  useEffect(() => () => revokeAll(blocksRef.current), []);

  const reset = () => {
    revokeAll(blocksRef.current);
    setAktifState(false);
    setPickedUnitId('');
    setBlocks([]);
  };

  const setAktif = (on: boolean) => {
    if (!on) {
      reset();
      return;
    }
    setAktifState(true);
    setBlocks(prev => (prev.length ? prev : [emptyBlock('Vertikal', defaultKondisi)]));
  };

  const togglePosisi = (posisi: GeneratorPosisi) => {
    setBlocks(prev => {
      const ada = prev.find(b => b.posisi === posisi);
      if (ada) {
        if (ada.preview?.startsWith('blob:')) URL.revokeObjectURL(ada.preview);
        return prev.filter(b => b.posisi !== posisi);
      }
      const next = [...prev, emptyBlock(posisi, defaultKondisi)];
      return next.sort((a, b) => GENERATOR_POSISI.indexOf(a.posisi) - GENERATOR_POSISI.indexOf(b.posisi));
    });
  };

  const updateBlock = (posisi: GeneratorPosisi, patch: Partial<Omit<GeneratorBlockInput, 'posisi' | 'foto' | 'preview'>>) =>
    setBlocks(prev => prev.map(b => (b.posisi === posisi ? { ...b, ...patch } : b)));

  const setFoto = async (posisi: GeneratorPosisi, file: File | null) => {
    let next: { file: File; preview: string } | null = null;
    if (file) {
      try {
        next = await compressImageFile(file, 1600, 1600, 0.8);
      } catch {
        next = { file, preview: URL.createObjectURL(file) };
      }
    }
    setBlocks(prev =>
      prev.map(b => {
        if (b.posisi !== posisi) return b;
        if (b.preview?.startsWith('blob:')) URL.revokeObjectURL(b.preview);
        return { ...b, foto: next?.file || null, preview: next?.preview || null };
      }),
    );
  };

  const statusOf = (b: GeneratorBlockInput): SnStatus => snStatus(rows, units, unit?.unitId || null, b.posisi, b.sn);
  const snLamaOf = (posisi: GeneratorPosisi) => (unit ? activeGeneratorAt(rows, unit.unitId, posisi)?.serial_number || '' : '');

  const errors = useMemo(() => {
    if (!aktif) return [] as string[];
    const list = validateGeneratorForm({
      aktif,
      unitId: unit?.unitId || null,
      blocks: blocks.map(b => ({ posisi: b.posisi, sn: b.sn, snTabung: b.snTabung, hasFoto: !!b.foto, kondisiLama: b.kondisiLama, catatan: b.catatan })),
    });
    for (const b of blocks) {
      if (statusOf(b).kind === 'sama') list.push(`S/N ${b.sn.trim()} sudah terpasang di posisi ${b.posisi.toLowerCase()} unit ini.`);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktif, unit?.unitId, blocks, rows, units]);

  /** Data blok WA; null bila switch mati atau unit belum dipilih. */
  const info: GeneratorGantiInfo | null =
    aktif && unit
      ? {
          lokasiUnit: unit.lokasiLabel,
          snUnit: unit.snUnit,
          items: blocks.map(b => {
            const st = statusOf(b);
            return {
              posisi: b.posisi,
              snLama: snLamaOf(b.posisi),
              snBaru: b.sn.trim(),
              kondisiLama: b.kondisiLama,
              catatan: b.catatan.trim(),
              dipasangKembali: st.kind === 'dipasang_kembali',
              dipindahDari: st.kind === 'dipindah' ? st.dari?.lokasiLabel || 'unit lain' : null,
            };
          }),
        }
      : null;

  /**
   * Snapshot data untuk disimpan setelah share. Diambil saat tombol ditekan agar form boleh
   * direset tanpa memengaruhi penyimpanan di latar belakang.
   */
  const snapshot = () =>
    aktif && unit && blocks.length
      ? { unitId: unit.unitId, lokasiLabel: unit.lokasiLabel, blocks: blocks.map(b => ({ ...b })) }
      : null;

  return {
    aktif,
    setAktif,
    units,
    pickerUnits,
    autoUnit,
    unit,
    pickedUnitId,
    setPickedUnitId,
    blocks,
    togglePosisi,
    updateBlock,
    setFoto,
    statusOf,
    snLamaOf,
    errors,
    info,
    snapshot,
    reset,
  };
};

export type GantiGeneratorController = ReturnType<typeof useGantiGenerator>;
export type GantiGeneratorSnapshot = NonNullable<ReturnType<GantiGeneratorController['snapshot']>>;

/**
 * Unggah foto generator lalu panggil ganti_generator dalam satu transaksi.
 * Gagal → alert, supaya teknisi tahu S/N generator belum tercatat.
 */
export const persistGantiGenerator = async (
  snap: GantiGeneratorSnapshot,
  opts: { sumber: 'perbaikan' | 'kegiatan'; idLaporan?: string | null; teknisi?: string | null },
): Promise<boolean> => {
  try {
    const items = [];
    for (const b of snap.blocks) {
      if (!b.foto) throw new Error(`Foto generator ${b.posisi.toLowerCase()} tidak ada.`);
      const res = await uploadPhotoToCloudinary(b.foto, undefined, { category: 'Generator' });
      if (!res || res.status !== 'success' || !res.url || !res.url.startsWith('https://')) {
        throw new Error(`Foto generator ${b.posisi.toLowerCase()} gagal diunggah${res?.message ? `: ${res.message}` : ''}.`);
      }
      items.push({
        posisi: b.posisi,
        sn: b.sn.trim(),
        sn_tabung: b.snTabung.trim() || null,
        foto_url: res.url,
        kondisi_lama: b.kondisiLama,
        catatan: b.catatan.trim() || null,
      });
    }
    const { error } = await supabase.rpc('ganti_generator', {
      p_unit: snap.unitId,
      p_items: items,
      p_id_laporan: opts.idLaporan || null,
      p_teknisi: opts.teknisi || null,
      p_sumber: opts.sumber,
    });
    if (error) throw new Error(error.message);
    await useGeneratorStore.getState().fetchGenerators(true);
    return true;
  } catch (err) {
    console.error('Gagal mencatat penggantian generator:', err);
    alert(
      `⚠️ Laporan sudah dibagikan, tetapi penggantian generator ${snap.lokasiLabel} GAGAL tercatat:\n${(err as Error).message}\n\nMohon catat ulang lewat tab Perbaikan/Kegiatan saat koneksi membaik.`,
    );
    return false;
  }
};
