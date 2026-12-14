// src/lib/hooks/useGantiGenerator.ts
// State form "Ganti Generator" untuk tab Perbaikan dan Kegiatan.
// - Perbaikan: unit otomatis dari Peralatan + Lokasi bila tepat satu; selain itu teknisi memilih unit.
// - Kegiatan: sama, bila Peralatan X-Ray dipilih beserta Lokasi bertingkat; selain itu teknisi memilih unit.
// - Dua unit atau lebih dikenali dari Lokasi: mode centang, tiap unit yang dicentang punya form sendiri
//   dan disimpan terpisah (satu panggilan ganti_generator per unit).
// Penyimpanan (unggah foto + rpc ganti_generator) dijalankan setelah laporan tersimpan, di latar belakang.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMasterDataStore } from '../../store/useMasterDataStore';
import { useGeneratorStore } from '../../store/useGeneratorStore';
import { supabase } from '../supabaseClient';
import { uploadPhotoToCloudinary } from '../services/cloudinaryService';
import { compressImageFile } from '../utils/canvasUtils';
import {
  GENERATOR_POSISI,
  duplicateSnAcrossUnits,
  validateGeneratorForm,
  type GeneratorGantiInfo,
  type GeneratorPosisi,
  type KondisiLama,
} from '../utils/generatorMessage';
import {
  activeGeneratorAt,
  buildXRayUnits,
  resolveUnitFromLokasi,
  resolveUnitsFromLokasiRows,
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

/** Kunci blok generator mode satu unit (unit otomatis atau dipilih). */
const SINGLE = '__single__';

export const useGantiGenerator = ({ sumber, tipe, lokasiRows }: UseGantiGeneratorOptions) => {
  const penempatanData = useMasterDataStore(s => s.penempatanData);
  const rows = useGeneratorStore(s => s.rows);
  const fetchGenerators = useGeneratorStore(s => s.fetchGenerators);
  const defaultKondisi: KondisiLama = sumber === 'perbaikan' ? 'Rusak' : 'Normal';

  const [aktif, setAktifState] = useState(false);
  const [pickedUnitId, setPickedUnitId] = useState<string>('');
  // Blok per kunci: SINGLE untuk mode satu unit, unitId untuk mode centang (ada = dicentang).
  const [blockMap, setBlockMap] = useState<Record<string, GeneratorBlockInput[]>>({});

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

  // Mode centang: dua unit atau lebih dikenali dari baris Lokasi; tiap unit dicentang punya form sendiri.
  const lokasiKey = JSON.stringify(lokasiRows || []);
  const dariLokasi = useMemo(
    () => (lokasiRows ? resolveUnitsFromLokasiRows(units, tipe, lokasiRows) : { units: [] as XRayUnit[], tidakDikenali: [] as string[] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [units, tipe, lokasiKey],
  );
  const multi = dariLokasi.units.length >= 2;
  const lokasiUnits = multi ? dariLokasi.units : [];
  const lokasiTidakDikenali = multi ? dariLokasi.tidakDikenali : [];

  // Pilihan unit yang tidak lagi ada di daftar (tipe berubah) dikosongkan.
  useEffect(() => {
    if (pickedUnitId && !pickerUnits.some(u => u.unitId === pickedUnitId)) setPickedUnitId('');
  }, [pickerUnits, pickedUnitId]);

  const revokeAll = (list: GeneratorBlockInput[]) =>
    list.forEach(b => b.preview?.startsWith('blob:') && URL.revokeObjectURL(b.preview));

  const mapRef = useRef(blockMap);
  mapRef.current = blockMap;
  useEffect(() => () => Object.values(mapRef.current).forEach(revokeAll), []);

  // Unit yang hilang dari baris Lokasi (baris dihapus/diganti) ikut dilepas centangnya.
  const lokasiUnitIds = lokasiUnits.map(u => u.unitId).join('|');
  useEffect(() => {
    setBlockMap(prev => {
      const stale = Object.keys(prev).filter(k => k !== SINGLE && !lokasiUnits.some(u => u.unitId === k));
      if (!stale.length) return prev;
      const next = { ...prev };
      stale.forEach(k => { revokeAll(next[k]); delete next[k]; });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lokasiUnitIds]);

  // Kembali ke mode satu unit saat switch menyala: pastikan ada satu blok bawaan.
  useEffect(() => {
    if (aktif && !multi && !mapRef.current[SINGLE]) {
      setBlockMap(prev => (prev[SINGLE] ? prev : { ...prev, [SINGLE]: [emptyBlock('Vertikal', defaultKondisi)] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktif, multi]);

  const reset = () => {
    Object.values(mapRef.current).forEach(revokeAll);
    setAktifState(false);
    setPickedUnitId('');
    setBlockMap({});
  };

  const setAktif = (on: boolean) => {
    if (!on) {
      reset();
      return;
    }
    setAktifState(true);
    if (!multi) setBlockMap(prev => (prev[SINGLE]?.length ? prev : { ...prev, [SINGLE]: [emptyBlock('Vertikal', defaultKondisi)] }));
  };

  const setBlocksFor = (key: string, fn: (prev: GeneratorBlockInput[]) => GeneratorBlockInput[]) =>
    setBlockMap(prev => ({ ...prev, [key]: fn(prev[key] || []) }));

  /** Centang / lepas satu unit pada mode centang. */
  const toggleUnit = (unitId: string) =>
    setBlockMap(prev => {
      const next = { ...prev };
      if (next[unitId]) {
        revokeAll(next[unitId]);
        delete next[unitId];
      } else {
        next[unitId] = [emptyBlock('Vertikal', defaultKondisi)];
      }
      return next;
    });

  /** Pengendali form untuk satu unit (dipakai komponen form generator). */
  const entryFor = (key: string, entryUnit: XRayUnit | null) => {
    const blocks = blockMap[key] || [];
    const statusOf = (b: GeneratorBlockInput): SnStatus => snStatus(rows, units, entryUnit?.unitId || null, b.posisi, b.sn);
    const snLamaOf = (posisi: GeneratorPosisi) =>
      entryUnit ? activeGeneratorAt(rows, entryUnit.unitId, posisi)?.serial_number || '' : '';
    const togglePosisi = (posisi: GeneratorPosisi) =>
      setBlocksFor(key, prev => {
        const ada = prev.find(b => b.posisi === posisi);
        if (ada) {
          if (ada.preview?.startsWith('blob:')) URL.revokeObjectURL(ada.preview);
          return prev.filter(b => b.posisi !== posisi);
        }
        const next = [...prev, emptyBlock(posisi, defaultKondisi)];
        return next.sort((a, b) => GENERATOR_POSISI.indexOf(a.posisi) - GENERATOR_POSISI.indexOf(b.posisi));
      });
    const updateBlock = (posisi: GeneratorPosisi, patch: Partial<Omit<GeneratorBlockInput, 'posisi' | 'foto' | 'preview'>>) =>
      setBlocksFor(key, prev => prev.map(b => (b.posisi === posisi ? { ...b, ...patch } : b)));
    const setFoto = async (posisi: GeneratorPosisi, file: File | null) => {
      let next: { file: File; preview: string } | null = null;
      if (file) {
        try {
          next = await compressImageFile(file, 1600, 1600, 0.8);
        } catch {
          next = { file, preview: URL.createObjectURL(file) };
        }
      }
      setBlocksFor(key, prev =>
        prev.map(b => {
          if (b.posisi !== posisi) return b;
          if (b.preview?.startsWith('blob:')) URL.revokeObjectURL(b.preview);
          return { ...b, foto: next?.file || null, preview: next?.preview || null };
        }),
      );
    };
    const info: GeneratorGantiInfo | null = entryUnit
      ? {
          lokasiUnit: entryUnit.lokasiLabel,
          snUnit: entryUnit.snUnit,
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
    const errors = () => {
      const list = validateGeneratorForm({
        aktif: true,
        unitId: entryUnit?.unitId || null,
        blocks: blocks.map(b => ({ posisi: b.posisi, sn: b.sn, snTabung: b.snTabung, hasFoto: !!b.foto, kondisiLama: b.kondisiLama, catatan: b.catatan })),
      });
      for (const b of blocks) {
        if (statusOf(b).kind === 'sama') list.push(`S/N ${b.sn.trim()} sudah terpasang di posisi ${b.posisi.toLowerCase()} unit ini.`);
      }
      return list;
    };
    return { key, unit: entryUnit, blocks, statusOf, snLamaOf, togglePosisi, updateBlock, setFoto, info, errors };
  };

  const single = entryFor(SINGLE, unit);
  const checked = lokasiUnits.filter(u => blockMap[u.unitId]).map(u => entryFor(u.unitId, u));
  const entries = multi ? checked : [single];

  const errors = useMemo(() => {
    if (!aktif) return [] as string[];
    if (!multi) return single.errors();
    if (!checked.length) return ['Centang minimal satu unit yang generatornya diganti/dipasang.'];
    const list = checked.flatMap(e => e.errors().map(msg => `${e.unit?.lokasiLabel}: ${msg}`));
    list.push(...duplicateSnAcrossUnits(checked.map(e => ({ lokasiLabel: e.unit?.lokasiLabel || '', sns: e.blocks.map(b => b.sn) }))));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktif, multi, unit?.unitId, blockMap, rows, units, lokasiUnitIds]);

  /** Data blok WA: satu info (satu unit) atau daftar info (mode centang); null bila switch mati / belum ada unit. */
  const info: GeneratorGantiInfo | GeneratorGantiInfo[] | null = !aktif
    ? null
    : multi
      ? (checked.map(e => e.info).filter(Boolean) as GeneratorGantiInfo[])
      : single.info;

  /**
   * Snapshot data untuk disimpan setelah share, satu per unit. Diambil saat tombol ditekan agar form
   * boleh direset tanpa memengaruhi penyimpanan di latar belakang.
   */
  const snapshots = () =>
    aktif
      ? entries
          .filter(e => e.unit && e.blocks.length)
          .map(e => ({ unitId: e.unit!.unitId, lokasiLabel: e.unit!.lokasiLabel, blocks: e.blocks.map(b => ({ ...b })) }))
      : [];

  return {
    aktif,
    setAktif,
    units,
    pickerUnits,
    autoUnit,
    unit,
    pickedUnitId,
    setPickedUnitId,
    /** Mode satu unit. */
    single,
    /** Mode centang: unit dari baris Lokasi, yang dicentang, dan baris yang tidak dikenali. */
    multi,
    lokasiUnits,
    lokasiTidakDikenali,
    isChecked: (unitId: string) => Boolean(blockMap[unitId]),
    toggleUnit,
    entryFor,
    errors,
    info,
    snapshots,
    reset,
  };
};

export type GantiGeneratorController = ReturnType<typeof useGantiGenerator>;
export type GantiGeneratorEntry = ReturnType<GantiGeneratorController['entryFor']>;
export type GantiGeneratorSnapshot = ReturnType<GantiGeneratorController['snapshots']>[number];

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
