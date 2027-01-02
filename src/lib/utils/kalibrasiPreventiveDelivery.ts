// src/lib/utils/kalibrasiPreventiveDelivery.ts
// Urutan pengiriman foto Kalibrasi ke aset Preventive MONTHLY. Foto yang sudah ada di arsip Cloudinary disalin oleh server, jadi
// ponsel tidak mengunggah ulang; hanya foto tanpa arsip yang diunggah langsung. Modul murni agar bisa diuji langsung.

import { SEND_ATTEMPTS } from './pageForeground.ts';

export interface KalibrasiPhoto<F> {
  photo: F;
  /** URL foto di arsip Cloudinary; null bila arsipnya gagal atau jatuh ke penyimpanan cadangan. */
  archiveUrl: string | null;
}

export interface DeliveryResult<A> {
  saved: A[];
  /** Bagian dari `saved` yang sebelumnya sudah berfoto. */
  added: A[];
  same: A[];
  full: A[];
  failed: A[];
}

export interface DeliveryDeps<A, F> {
  /** Salin satu foto arsip ke beberapa aset lewat server (sudah termasuk pengulangan). */
  copy: (assets: A[], photo: F, archiveUrl: string) => Promise<DeliveryResult<A>>;
  /** Unggah langsung dari perangkat; true bila foto tercatat. */
  upload: (asset: A, photo: F) => Promise<boolean>;
  beforeRetry: (retry: number) => Promise<void>;
}

/**
 * Foto ke-1 semua aset dikirim bersamaan, baru foto ke-2, dst.: server memilih nomor foto dari catatan, jadi dua foto untuk
 * satu aset tidak boleh berjalan serentak. Aset yang gagal tidak menerima foto berikutnya, agar Retry di tab Preventive tetap
 * memegang foto yang gagal itu.
 */
export const deliverKalibrasiPhotos = async <A extends { equipmentNumber: string }, F>(
  uploads: ReadonlyArray<{ asset: A; files: ReadonlyArray<KalibrasiPhoto<F>> }>,
  deps: DeliveryDeps<A, F>,
): Promise<DeliveryResult<A>> => {
  const total = { saved: new Map<string, A>(), added: new Map<string, A>(), same: new Map<string, A>(), full: new Map<string, A>(), failed: new Map<string, A>() };
  const collect = (r: DeliveryResult<A>) => {
    for (const k of ['saved', 'added', 'same', 'full', 'failed'] as const) for (const a of r[k]) total[k].set(a.equipmentNumber, a);
  };
  const uploadDirect = async (asset: A, photo: F) => {
    for (let attempt = 0; attempt < SEND_ATTEMPTS; attempt++) {
      if (attempt > 0) await deps.beforeRetry(attempt);
      if (await deps.upload(asset, photo)) return collect({ saved: [asset], added: [], same: [], full: [], failed: [] });
    }
    collect({ saved: [], added: [], same: [], full: [], failed: [asset] });
  };

  const rounds = Math.max(0, ...uploads.map((u) => u.files.length));
  for (let i = 0; i < rounds; i++) {
    const byFile = new Map<KalibrasiPhoto<F>, A[]>();
    for (const { asset, files } of uploads) {
      const file = files[i];
      if (file && !total.failed.has(asset.equipmentNumber)) byFile.set(file, [...(byFile.get(file) ?? []), asset]);
    }
    await Promise.all(
      [...byFile].flatMap(([{ photo, archiveUrl }, assets]) =>
        archiveUrl ? [deps.copy(assets, photo, archiveUrl).then(collect)] : assets.map((asset) => uploadDirect(asset, photo)),
      ),
    );
  }
  return {
    saved: [...total.saved.values()],
    added: [...total.added.values()],
    same: [...total.same.values()],
    full: [...total.full.values()],
    failed: [...total.failed.values()],
  };
};
