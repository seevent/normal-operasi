// src/lib/services/storingPreventiveSync.ts
// Foto tiap peralatan di laporan Storing -> foto setiap aset Preventive DAILY yang jenis dan lokasinya cocok.
// Browser mengunggah satu foto arsip; server menyalinnya ke tiap aset (preventiveCopy.server.ts). Aset yang sudah punya foto sendiri
// pada periode berjalan tidak ditimpa. Yang gagal ditandai di tab Preventive dengan tombol Retry, sama seperti unggahan manual.

import { usePreventiveStore } from '../../store/usePreventiveStore';
import type { PreventiveAsset } from '../utils/preventiveGrouping';
import type { PenempatanLike } from '../utils/kalibrasiPreventiveMatch';
import { planStoringAssets, storingDailyKey } from '../utils/storingPreventiveAssets';
import type { StoringFormLike, StoringAssetPlan } from '../utils/storingPreventiveAssets';

export interface StoringPreventiveResult {
  /** Alasan tidak ada yang dikirim; null bila pengiriman dijalankan. */
  skipped: string | null;
  plan: StoringAssetPlan | null;
  saved: PreventiveAsset[];
  /** Sudah berfoto pada periode ini, tidak ditimpa. */
  already: PreventiveAsset[];
  /** Gagal; bisa di-Retry dari tab Preventive. */
  failed: PreventiveAsset[];
}

interface SyncInput {
  /** Form Storing dengan satu peralatan. */
  form: StoringFormLike;
  penempatan: readonly PenempatanLike[];
  /** Tanggal form Storing (tanggal dinas, YYYY-MM-DD). */
  tanggal: string;
  /** Pukul selesai Storing (HH:MM WIB); menentukan hari Preventive Daily yang dituju. */
  jam: string;
  /** Kolase Storing (atau satu-satunya foto); disimpan untuk Retry. */
  photo: Blob;
  /** URL foto arsip yang sedang diunggah; null bila unggahannya gagal. */
  archiveUrl: Promise<string | null>;
}

export async function sendStoringPhotoToPreventive(input: SyncInput): Promise<StoringPreventiveResult> {
  const empty = (skipped: string, plan: StoringAssetPlan | null = null): StoringPreventiveResult => ({ skipped, plan, saved: [], already: [], failed: [] });

  const store = usePreventiveStore.getState();
  await store.refresh({ reloadAssets: store.assets.length === 0 });
  const { keys, assets, clockOffsetMs } = usePreventiveStore.getState();
  if (!keys) return empty('Data Preventive tidak dapat dimuat.');

  const plan = planStoringAssets(input.form, assets, input.penempatan);
  if (plan.assets.length === 0) return empty('Tidak ada aset Preventive yang cocok.', plan);

  // Server selalu mencatat ke periode yang sedang berjalan; Storing dari hari Daily yang sudah tutup tidak boleh masuk hari ini.
  const storingKey = storingDailyKey(input.tanggal, input.jam, Date.now() + clockOffsetMs);
  if (storingKey !== keys.DAILY) return empty(`Waktu Storing di luar periode Daily yang berjalan (mulai ${keys.DAILY} 07.00).`, plan);

  const result = await usePreventiveStore.getState().copyFromArchive('DAILY', plan.assets, input.photo, input.archiveUrl);
  return { skipped: null, plan, ...result };
}
