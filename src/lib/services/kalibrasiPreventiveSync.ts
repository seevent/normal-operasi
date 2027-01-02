// src/lib/services/kalibrasiPreventiveSync.ts
// Foto Kalibrasi -> foto Preventive MONTHLY. Foto tiap lampiran (satu per peralatan; Access Control satu per lokasi)
// hanya masuk ke aset peralatan dan lokasi lampiran itu (lihat kalibrasiAttachments.ts).
// Foto yang sudah ada di arsip Kalibrasi disalin server ke tiap aset (preventiveCopy.server.ts) dan diulang bila terputus; ponsel
// tidak mengunggah ulang. Foto tanpa arsip Cloudinary diunggah lewat jalur Preventive biasa. Yang tetap gagal bisa di-Retry di tab Preventive.

import { usePreventiveStore } from '../../store/usePreventiveStore';
import { countedAssetsForPeriod } from '../utils/preventiveGrouping';
import type { PreventiveAsset } from '../utils/preventiveGrouping';
import { kalibrasiMonthlyKey, matchKalibrasiToPreventive } from '../utils/kalibrasiPreventiveMatch';
import type { KalibrasiEntryLike, PenempatanLike, UnmatchedItem } from '../utils/kalibrasiPreventiveMatch';
import { rowKey } from '../utils/preventiveStatus';
import { planAttachmentUploads } from '../utils/kalibrasiAttachments';
import type { AttachmentJob } from '../utils/kalibrasiAttachments';
import { deliverKalibrasiPhotos } from '../utils/kalibrasiPreventiveDelivery';
import type { DeliveryResult, KalibrasiPhoto } from '../utils/kalibrasiPreventiveDelivery';
import { waitBeforeRetry } from '../utils/pageForeground';

export interface KalibrasiPreventiveResult extends DeliveryResult<PreventiveAsset> {
  /** Alasan tidak ada yang dikirim; null bila pengiriman dijalankan. */
  skipped: string | null;
  assets: PreventiveAsset[];
  unmatched: UnmatchedItem[];
}

interface SyncInput {
  /** Lampiran foto per peralatan (Access Control: per lokasi) beserta berkas gambar dan URL arsipnya. */
  jobs: readonly AttachmentJob<KalibrasiPhoto<Blob>>[];
  penempatan: readonly PenempatanLike[];
  tanggal: string;
  /** Jam selesai kalibrasi (HH:MM, WIB); menentukan bulan Preventive yang dituju. */
  jam: string;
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
    saved: [],
    added: [],
    same: [],
    full: [],
    failed: [],
  });
  if (!input.jobs.some((j) => j.files.length > 0)) return empty('Tidak ada foto kalibrasi.');

  const store = usePreventiveStore.getState();
  await store.refresh({ reloadAssets: store.assets.length === 0 });
  const { keys, assets } = usePreventiveStore.getState();
  if (!keys) return empty('Data Preventive tidak dapat dimuat.');

  // Foto tiap lampiran hanya untuk aset peralatan (dan lokasi Access Control) lampiran itu.
  const { uploads, unmatched } = planAttachmentUploads(input.jobs, countedAssetsForPeriod([...assets], 'MONTHLY'), input.penempatan);
  const matched = uploads.map((u) => u.asset);
  if (matched.length === 0) return empty('Tidak ada aset Preventive yang cocok.', unmatched);

  // Server selalu mencatat ke periode yang sedang berjalan; kalibrasi bulan lalu tidak boleh masuk ke bulan ini.
  const kalKey = kalibrasiMonthlyKey(input.tanggal, input.jam);
  if (kalKey !== keys.MONTHLY) {
    return {
      ...empty(`Tanggal kalibrasi di luar periode Monthly yang berjalan (mulai ${keys.MONTHLY}).`, unmatched),
      assets: matched,
    };
  }

  const photoCount = (asset: PreventiveAsset) => {
    const s = usePreventiveStore.getState().saved[rowKey('MONTHLY', asset.equipmentNumber)];
    return s && s.periodKey === keys.MONTHLY ? s.photos.length : 0;
  };
  const result = await deliverKalibrasiPhotos(uploads, {
    copy: (list, photo, url) => usePreventiveStore.getState().copyFromArchive('MONTHLY', list, photo, Promise.resolve(url)),
    upload: async (asset, photo) => {
      const before = photoCount(asset);
      await usePreventiveStore.getState().upload('MONTHLY', asset, photo);
      // Dihitung tersimpan hanya bila jumlah foto aset ini benar-benar bertambah (store bisa batal tanpa status).
      return photoCount(asset) > before;
    },
    beforeRetry: waitBeforeRetry,
  });
  return { skipped: null, assets: matched, unmatched, ...result };
}
