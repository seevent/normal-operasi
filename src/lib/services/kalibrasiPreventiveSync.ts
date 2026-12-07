// src/lib/services/kalibrasiPreventiveSync.ts
// Foto Kalibrasi -> foto Preventive MONTHLY untuk tiap aset yang dikalibrasi.
// Setiap foto diunggah ulang lewat jalur Preventive biasa (usePreventiveStore.upload), jadi aturan, nama file,
// batas foto per aset, status, dan tombol Retry di tab Preventive sama persis dengan unggahan manual.

import { usePreventiveStore } from '../../store/usePreventiveStore';
import { countedAssetsForPeriod } from '../utils/preventiveGrouping';
import type { PreventiveAsset } from '../utils/preventiveGrouping';
import { kalibrasiMonthlyKey, matchKalibrasiToPreventive } from '../utils/kalibrasiPreventiveMatch';
import type { KalibrasiEntryLike, PenempatanLike, UnmatchedItem } from '../utils/kalibrasiPreventiveMatch';
import { rowKey } from '../utils/preventiveStatus';

export interface KalibrasiPreventiveResult {
  /** Alasan tidak ada yang dikirim; null bila pengiriman dijalankan. */
  skipped: string | null;
  assets: PreventiveAsset[];
  unmatched: UnmatchedItem[];
  /** Foto yang tercatat di Preventive / gagal (gagal bisa di-Retry dari tab Preventive). */
  saved: number;
  failed: number;
}

interface SyncInput {
  entries: readonly KalibrasiEntryLike[];
  penempatan: readonly PenempatanLike[];
  tanggal: string;
  /** Jam selesai kalibrasi (HH:MM, WIB); menentukan bulan Preventive yang dituju. */
  jam: string;
  files: readonly Blob[];
}

/** Aset Preventive MONTHLY yang dikalibrasi menurut form (tanpa unggah); untuk pratinjau di form Kalibrasi. */
export const previewKalibrasiPreventive = (
  entries: readonly KalibrasiEntryLike[],
  assets: readonly PreventiveAsset[],
  penempatan: readonly PenempatanLike[],
) => matchKalibrasiToPreventive(entries, countedAssetsForPeriod([...assets], 'MONTHLY'), penempatan);

export async function sendKalibrasiPhotosToPreventive(input: SyncInput): Promise<KalibrasiPreventiveResult> {
  const empty = (skipped: string, unmatched: UnmatchedItem[] = []): KalibrasiPreventiveResult => ({
    skipped,
    assets: [],
    unmatched,
    saved: 0,
    failed: 0,
  });
  if (input.files.length === 0) return empty('Tidak ada foto kalibrasi.');

  const store = usePreventiveStore.getState();
  await store.refresh({ reloadAssets: store.assets.length === 0 });
  const { keys, assets } = usePreventiveStore.getState();
  if (!keys) return empty('Data Preventive tidak dapat dimuat.');

  const { assets: matched, unmatched } = previewKalibrasiPreventive(input.entries, assets, input.penempatan);
  if (matched.length === 0) return empty('Tidak ada aset Preventive yang cocok.', unmatched);

  // Server selalu mencatat ke periode yang sedang berjalan; kalibrasi bulan lalu tidak boleh masuk ke bulan ini.
  const kalKey = kalibrasiMonthlyKey(input.tanggal, input.jam);
  if (kalKey !== keys.MONTHLY) {
    return {
      ...empty(`Tanggal kalibrasi di luar periode Monthly yang berjalan (mulai ${keys.MONTHLY}).`, unmatched),
      assets: matched,
    };
  }

  let saved = 0;
  let failed = 0;
  // Antar aset berjalan bersamaan (store membatasi 2 unggahan sekaligus); foto untuk satu aset berurutan
  // karena store menolak unggahan kedua untuk baris yang sedang mengunggah.
  await Promise.all(
    matched.map(async (asset) => {
      const k = rowKey('MONTHLY', asset.equipmentNumber);
      const photoCount = () => {
        const s = usePreventiveStore.getState().saved[k];
        return s && s.periodKey === keys.MONTHLY ? s.photos.length : 0;
      };
      for (const file of input.files) {
        const before = photoCount();
        await usePreventiveStore.getState().upload('MONTHLY', asset, file);
        // Dihitung tersimpan hanya bila jumlah foto aset ini benar-benar bertambah (store bisa batal tanpa status).
        if (photoCount() <= before) {
          failed += 1;
          break; // foto berikutnya kemungkinan gagal dengan sebab yang sama (mis. batas foto); Retry di tab Preventive
        }
        saved += 1;
      }
    }),
  );
  return { skipped: null, assets: matched, unmatched, saved, failed };
}
