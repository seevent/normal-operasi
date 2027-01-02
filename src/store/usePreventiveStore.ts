import { create } from 'zustand';
import { sayPet } from './useAppStore';
import { fetchPhotoLog, fetchPreventiveAssets, fetchPreventiveGroups, fetchServerClock } from '../lib/services/preventiveDataService';
import { deletePreventivePhotosClient } from '../lib/services/preventivePhotoDelete';
import { SEND_ATTEMPTS, waitBeforeRetry } from '../lib/utils/pageForeground';
import { copyInChunks } from '../lib/utils/storingPreventiveCopy';
import { PreventiveUploadError, uploadPreventivePhoto } from '../lib/services/preventivePhotoService';
import type { CopyItem, PreventivePeriod } from '../lib/data/preventiveTypes';
import type { PreventiveAsset, RowStatus } from '../lib/utils/preventiveGrouping';
import type { PreventiveGroup } from '../lib/utils/preventiveGroups';
import { createLimiter, isHeicLike } from '../lib/utils/preventiveImage';
import { EXIF_READ_BYTES, exifStrippedFor, isAppleMobile, photoDateWarning, readExifTakenAt, whatsappNameRange } from '../lib/utils/photoExif';
import { nextResetAt } from '../lib/utils/preventivePeriod';
import { buildSavedMap, deletedMarkKey, deriveAssetStatus, dropDeletedPhotos, mergeSavedEntries, pruneStaleLocals, removeSavedPhotos, rowKey } from '../lib/utils/preventiveStatus';
import type { DeletedPhotoMarks, LocalEntry, PeriodKeys, SavedEntry, SavedVia } from '../lib/utils/preventiveStatus';
import { groupRowId } from '../lib/utils/preventiveGroups';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

export interface ArchiveCopyResult {
  saved: PreventiveAsset[];
  /** Bagian dari `saved` yang sebelumnya sudah berfoto pada periode ini. */
  added: PreventiveAsset[];
  /** Foto yang sama persis sudah ada, tidak digandakan. */
  same: PreventiveAsset[];
  /** Batas foto per aset tercapai. */
  full: PreventiveAsset[];
  /** Gagal; bisa di-Retry dari tab Preventive. */
  failed: PreventiveAsset[];
}

interface PreventiveState {
  assets: PreventiveAsset[];
  /** Group asset (preventive_groups); kosong bila belum ada atau gagal dimuat. */
  groups: PreventiveGroup[];
  keys: PeriodKeys | null;
  /** server = perangkat + clockOffsetMs. Dipakai menghitung kapan reset 07.00 berikutnya. */
  clockOffsetMs: number;
  saved: Record<string, SavedEntry>;
  locals: Record<string, LocalEntry>;
  /** Peringatan tanggal foto per baris (tidak memblokir); hanya di memori halaman. */
  warnings: Record<string, string>;
  loadState: LoadState;
  loadError: string | null;

  refresh: (opts?: { reloadAssets?: boolean }) => Promise<void>;
  upload: (period: PreventivePeriod, asset: PreventiveAsset, file: Blob) => Promise<void>;
  /**
   * Salin satu foto arsip (sudah/sedang diunggah ke Cloudinary) ke banyak aset lewat server. Aset yang sudah berfoto pada periode ini
   * mendapat foto tambahan. Yang gagal berstatus "gagal" dan bisa di-Retry dari baris asetnya. Tanpa pesan maskot: pemanggil memberi satu ringkasan.
   */
  copyFromArchive: (
    period: PreventivePeriod,
    assets: readonly PreventiveAsset[],
    photo: Blob,
    archiveUrl: Promise<string | null>,
  ) => Promise<ArchiveCopyResult>;
  /** false bila berkasnya sudah tidak ada di memori (mis. halaman dimuat ulang): UI lalu meminta foto lagi. */
  retry: (period: PreventivePeriod, asset: PreventiveAsset) => Promise<boolean>;
  /** Hapus foto (nomor foto = SavedPhoto.index) dari peralatan pada periode berjalan. true bila semua yang dipilih terhapus. Wajib login. */
  deletePhotos: (period: PreventivePeriod, asset: PreventiveAsset, indexes: number[]) => Promise<boolean>;
}

/**
 * Berkas yang gagal diunggah disimpan HANYA di memori halaman agar Retry tidak meminta foto lagi.
 * Sengaja tidak disimpan ke localStorage/antrean: tanpa fallback, muat ulang halaman = kembali ke Upload.
 */
const pendingFiles = new Map<string, Blob>();
/** Foto yang baru dihapus di perangkat ini; mencegah refresh yang sedang berjalan menghidupkannya lagi. */
const deletedMarks: DeletedPhotoMarks = {};
let refreshInFlight: Promise<void> | null = null;
/** Kompresi foto berat di memori ponsel dan jaringan lapangan tidak stabil: maksimal 2 foto diproses bersamaan. */
const limitUploads = createLimiter(2);
/** Permintaan salin foto ringan bagi ponsel (hanya URL), tetapi tiap permintaan mengunggah beberapa foto di server. */
const limitCopies = createLimiter(3);
/** Batas tunggu unggahan lain pada aset yang sama sebelum menyalin foto arsip ke sana. */
const BUSY_WAIT_MS = 60_000;

/**
 * Status satu baris. Untuk aset anggota group asset (`groupId`), foto group periode berjalan juga menjadikannya
 * "Tersimpan" (lihat deriveAssetStatus); baris foto group sendiri (GRP:{id}) dipanggil tanpa groupId.
 */
export const assetStatusOf = (
  s: Pick<PreventiveState, 'keys' | 'saved' | 'locals'>,
  period: PreventivePeriod,
  equipmentNumber: string,
  groupId?: string | null,
): { status: RowStatus; via: SavedVia } => {
  if (!s.keys) return { status: 'idle', via: null };
  const k = rowKey(period, equipmentNumber);
  const group = groupId ? s.saved[rowKey(period, groupRowId(groupId))] : undefined;
  return deriveAssetStatus(s.locals[k], s.saved[k], group, s.keys[period]);
};

export const statusOf = (s: Pick<PreventiveState, 'keys' | 'saved' | 'locals'>, period: PreventivePeriod, equipmentNumber: string, groupId?: string | null): RowStatus =>
  assetStatusOf(s, period, equipmentNumber, groupId).status;

export const usePreventiveStore = create<PreventiveState>((set, get) => ({
  assets: [],
  groups: [],
  keys: null,
  clockOffsetMs: 0,
  saved: {},
  locals: {},
  warnings: {},
  loadState: 'idle',
  loadError: null,

  refresh: async (opts) => {
    if (refreshInFlight) return refreshInFlight;
    const run = async () => {
      if (get().loadState !== 'ready') set({ loadState: 'loading', loadError: null });
      try {
        const needAssets = opts?.reloadAssets || get().assets.length === 0;
        const clock = await fetchServerClock();
        // Group dimuat ulang bersama daftar aset (keanggotaan ada di aset). Gagal memuat group tidak boleh menggagalkan tab:
        // daftar aset tetap tampil per jenis dan lokasi, tanpa kartu group.
        const [rows, assets, groups] = await Promise.all([
          fetchPhotoLog(clock.keys),
          needAssets ? fetchPreventiveAssets() : Promise.resolve(get().assets),
          needAssets
            ? fetchPreventiveGroups().catch((err: unknown) => {
                console.warn('Group asset tidak dapat dimuat:', err);
                return null;
              })
            : Promise.resolve(get().groups),
        ]);
        const fresh = dropDeletedPhotos(buildSavedMap(rows, clock.keys), deletedMarks);
        set((s) => {
          // Foto yang baru saja tersimpan di perangkat ini mungkin belum terbaca pada pembacaan log di atas.
          const merged = { ...fresh };
          for (const [k, prev] of Object.entries(s.saved)) {
            const period = k.slice(0, k.indexOf(':')) as PreventivePeriod;
            if (prev.periodKey !== clock.keys[period]) continue;
            merged[k] = mergeSavedEntries(prev, merged[k] ?? prev);
          }
          const locals = pruneStaleLocals(s.locals, clock.keys);
          for (const k of [...pendingFiles.keys()]) if (!locals[k]) pendingFiles.delete(k);
          return { assets, groups: groups ?? s.groups, keys: clock.keys, clockOffsetMs: clock.offsetMs, saved: merged, locals, loadState: 'ready', loadError: null };
        });
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Data Preventive tidak dapat dimuat.';
        // Data lama tetap ditampilkan bila sudah pernah berhasil dimuat; galat hanya ditandai.
        set((s) => ({ loadState: s.keys ? 'ready' : 'error', loadError: message }));
      }
    };
    refreshInFlight = run().finally(() => {
      refreshInFlight = null;
    });
    return refreshInFlight;
  },

  upload: async (period, asset, file) => {
    const { keys } = get();
    if (!keys) return;
    const k = rowKey(period, asset.equipmentNumber);
    if (get().locals[k]?.status === 'uploading') return;
    const startKey = keys[period];

    pendingFiles.set(k, file);
    set((s) => ({ locals: { ...s.locals, [k]: { status: 'uploading', periodKey: startKey } } }));

    // Hanya peringatan: tanggal EXIF dibaca dari berkas asli sebelum kompresi membuangnya. Gagal membaca tidak menghalangi unggahan.
    let warning: string | null = null;
    try {
      const head = await file.slice(0, EXIF_READ_BYTES).arrayBuffer();
      const nextReset = nextResetAt(period, new Date(Date.now() + get().clockOffsetMs)).getTime();
      warning = photoDateWarning(readExifTakenAt(head), startKey, nextReset, {
        heic: isHeicLike({ type: file.type, name: (file as File).name ?? '' }),
        nameRange: whatsappNameRange((file as File).name ?? ''),
        exifStripped: exifStrippedFor({ type: file.type, name: (file as File).name ?? '' }, isAppleMobile(navigator)),
      });
    } catch {
      warning = null;
    }
    set((s) => {
      const { [k]: _old, ...rest } = s.warnings;
      return { warnings: warning ? { ...rest, [k]: warning } : rest };
    });

    try {
      const result = await limitUploads(() => uploadPreventivePhoto(period, asset.equipmentNumber, file));
      pendingFiles.delete(k);
      set((s) => {
        const { [k]: _done, ...rest } = s.locals;
        const uploadedAt = new Date().toISOString();
        const added = {
          periodKey: result.periodKey,
          version: result.version,
          secureUrl: result.secureUrl,
          uploadedAt,
          photos: [{ index: result.photoIndex, version: result.version, secureUrl: result.secureUrl, uploadedAt }],
        };
        return { locals: rest, saved: { ...s.saved, [k]: mergeSavedEntries(s.saved[k], added) } };
      });
      sayPet(`Foto ${asset.name} tersimpan.`, 'success');
    } catch (e) {
      const base = e instanceof PreventiveUploadError || e instanceof Error ? e.message : 'Foto gagal tersimpan.';
      const hadPhoto = get().saved[k]?.periodKey === startKey;
      const error = hadPhoto ? `${base} Foto yang sudah tersimpan tetap aman.` : base;
      set((s) => ({ locals: { ...s.locals, [k]: { status: 'failed', periodKey: startKey, error } } }));
      sayPet(`Foto ${asset.name} gagal tersimpan. ${error}`, 'error');
    }
  },

  copyFromArchive: async (period, assets, photo, archiveUrl) => {
    const { keys } = get();
    if (!keys) return { saved: [], added: [], same: [], full: [], failed: [...assets] };
    const startKey = keys[period];
    const keyOf = (a: PreventiveAsset) => rowKey(period, a.equipmentNumber);
    const targets = [...assets];
    // Nomor foto dipilih server dari log: dua unggahan serentak ke aset yang sama bisa mendapat nomor yang sama dan saling menimpa.
    const waitUntil = Date.now() + BUSY_WAIT_MS;
    while (targets.some((a) => get().locals[keyOf(a)]?.status === 'uploading') && Date.now() < waitUntil) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const hadPhoto = new Set(targets.filter((a) => get().saved[keyOf(a)]?.periodKey === startKey).map((a) => a.equipmentNumber));

    for (const a of targets) pendingFiles.set(keyOf(a), photo);
    set((s) => ({ locals: { ...s.locals, ...Object.fromEntries(targets.map((a) => [keyOf(a), { status: 'uploading' as const, periodKey: startKey }])) } }));

    let items: CopyItem[];
    try {
      const sourceUrl = await archiveUrl;
      if (!sourceUrl) throw new Error('Foto arsip gagal diunggah ke Cloudinary.');
      const { copyPreventivePhotoFn } = await import('../lib/server/preventive.functions');
      items = await copyInChunks(
        targets.map((a) => a.equipmentNumber),
        async (equipmentNumbers) => (await copyPreventivePhotoFn({ data: { period, expectedKey: startKey, sourceUrl, equipmentNumbers } })).results,
        limitCopies,
        { attempts: SEND_ATTEMPTS, beforeRetry: waitBeforeRetry },
      );
    } catch (e) {
      const error = e instanceof Error && e.message ? e.message : 'Foto gagal disalin.';
      items = targets.map((a) => ({ equipmentNumber: a.equipmentNumber, status: 'failed', error }));
    }

    const byNumber = new Map(items.map((x) => [x.equipmentNumber, x]));
    const statusOfItem = (a: PreventiveAsset) => byNumber.get(a.equipmentNumber)?.status;
    const uploadedAt = new Date().toISOString();
    set((s) => {
      const locals = { ...s.locals };
      const saved = { ...s.saved };
      for (const a of targets) {
        const k = keyOf(a);
        const item = byNumber.get(a.equipmentNumber);
        if (item?.status === 'failed') {
          const error = hadPhoto.has(a.equipmentNumber) ? `${item.error} Foto yang sudah tersimpan tetap aman.` : item.error;
          locals[k] = { status: 'failed', periodKey: startKey, error };
          continue;
        }
        delete locals[k];
        pendingFiles.delete(k);
        if (item?.status === 'saved') {
          const photoEntry = { version: item.version, secureUrl: item.secureUrl, uploadedAt };
          saved[k] = mergeSavedEntries(saved[k], { periodKey: startKey, ...photoEntry, photos: [{ index: item.photoIndex, ...photoEntry }] });
        }
      }
      return { locals, saved };
    });
    const skippedFor = (reason: 'same' | 'full') =>
      targets.filter((a) => {
        const item = byNumber.get(a.equipmentNumber);
        return item?.status === 'skipped' && item.reason === reason;
      });
    const saved = targets.filter((a) => statusOfItem(a) === 'saved');
    const same = skippedFor('same');
    const full = skippedFor('full');
    // Fotonya mungkin tercatat lewat perangkat lain atau permintaan yang balasannya hilang: muat ulang log agar tampil di sini.
    if (same.length + full.length > 0) void get().refresh();
    return {
      saved,
      added: saved.filter((a) => hadPhoto.has(a.equipmentNumber)),
      same,
      full,
      failed: targets.filter((a) => statusOfItem(a) === 'failed'),
    };
  },

  retry: async (period, asset) => {
    const k = rowKey(period, asset.equipmentNumber);
    const file = pendingFiles.get(k);
    if (!file) return false;
    await get().upload(period, asset, file);
    return true;
  },

  deletePhotos: async (period, asset, indexes) => {
    const { keys } = get();
    if (!keys || indexes.length === 0) return false;
    const k = rowKey(period, asset.equipmentNumber);
    if (get().locals[k]?.status === 'uploading') {
      sayPet(`Foto ${asset.name} sedang diunggah. Tunggu selesai sebelum menghapus.`, 'error');
      return false;
    }
    const before = get().saved[k];
    const versions = new Map((before?.photos ?? []).map((p) => [p.index, p.version]));
    try {
      const result = await deletePreventivePhotosClient(period, asset.equipmentNumber, indexes);
      if (result.deleted.length > 0) {
        for (const i of result.deleted) deletedMarks[deletedMarkKey(k, i)] = versions.get(i) ?? Number.MAX_SAFE_INTEGER;
        set((s) => {
          const left = removeSavedPhotos(s.saved[k], result.deleted);
          const { [k]: _gone, ...rest } = s.saved;
          return { saved: left ? { ...rest, [k]: left } : rest };
        });
      }
      if (result.failed.length > 0) {
        sayPet(`${result.failed.length} foto ${asset.name} gagal dihapus. Coba lagi.`, 'error');
        return false;
      }
      sayPet(`${result.deleted.length} foto ${asset.name} dihapus.`, 'success');
      return true;
    } catch (e) {
      sayPet(e instanceof Error ? e.message : 'Foto gagal dihapus.', 'error');
      return false;
    }
  },
}));
