// src/lib/utils/preventiveStatus.ts
// Status baris Preventive dihitung dari DATA (log di database + percobaan lokal), bukan dari jam/cron.
// "Reset 07.00" terjadi dengan sendirinya: kunci periode berganti, log lama tak lagi cocok.
// Modul murni agar bisa diuji.

import type { PreventivePeriod } from '../data/preventiveTypes.ts';
import type { RowStatus } from './preventiveGrouping.ts';

export type PeriodKeys = Record<PreventivePeriod, string>;

/** Percobaan unggah yang sedang berjalan/gagal di perangkat ini (tidak disimpan ke mana pun). */
export interface LocalEntry {
  status: 'uploading' | 'failed';
  /** Kunci periode saat percobaan dimulai; dipakai membuang entri yang periodenya sudah berganti. */
  periodKey: string;
  error?: string;
}

/** Satu foto yang sudah tercatat; `index` = nomor foto pada peralatan itu (1 = foto pertama). */
export interface SavedPhoto {
  index: number;
  version: number;
  secureUrl: string;
  uploadedAt: string;
}

/**
 * Foto peralatan yang sudah tercatat di database untuk periode berjalan. `photos` berurutan menurut nomor;
 * version/secureUrl/uploadedAt di tingkat atas adalah foto pertama (sampul).
 */
export interface SavedEntry {
  periodKey: string;
  version: number;
  secureUrl: string;
  uploadedAt: string;
  photos: SavedPhoto[];
}

export interface PhotoLogRow {
  period: string;
  equipment_number: string;
  period_key: string;
  /** Nomor foto; baris lama tanpa kolom ini dianggap foto ke-1. */
  photo_index?: number | string | null;
  secure_url: string;
  cloudinary_version: number | string;
  uploaded_at: string;
}

export const rowKey = (period: PreventivePeriod, equipmentNumber: string): string => `${period}:${equipmentNumber}`;

export const deriveStatus = (
  local: LocalEntry | undefined,
  saved: SavedEntry | undefined,
  currentKey: string,
): RowStatus => {
  // Satu foto tersimpan sudah cukup: foto tambahan yang sedang diunggah atau gagal tidak mengubah status "Tersimpan".
  if (saved && saved.periodKey === currentKey) return 'saved';
  if (local && local.periodKey === currentKey) return local.status;
  return 'idle';
};

/** Dari mana status "Tersimpan" sebuah aset: foto aset itu sendiri, atau foto group asset tempat ia menjadi anggota. */
export type SavedVia = 'self' | 'group' | null;

/**
 * Status aset anggota group asset. Foto sendiri selalu didahulukan; bila tidak ada, foto group periode berjalan
 * menjadikan aset "Tersimpan" (via 'group'). Foto group dihapus atau periode berganti -> kembali ke status sendiri.
 */
export const deriveAssetStatus = (
  local: LocalEntry | undefined,
  own: SavedEntry | undefined,
  group: SavedEntry | undefined,
  currentKey: string,
): { status: RowStatus; via: SavedVia } => {
  const status = deriveStatus(local, own, currentKey);
  if (status === 'saved') return { status, via: 'self' };
  if (group && group.periodKey === currentKey) return { status: 'saved', via: 'group' };
  return { status, via: null };
};

/**
 * Buang percobaan lokal milik periode yang sudah berganti. Foto yang gagal kemarin tidak boleh
 * di-Retry otomatis menjadi foto hari ini.
 */
export const pruneStaleLocals = (locals: Record<string, LocalEntry>, keys: PeriodKeys): Record<string, LocalEntry> => {
  const out: Record<string, LocalEntry> = {};
  for (const [k, entry] of Object.entries(locals)) {
    const period = k.slice(0, k.indexOf(':')) as PreventivePeriod;
    if (keys[period] === entry.periodKey) out[k] = entry;
  }
  return out;
};

const entryOf = (periodKey: string, photos: SavedPhoto[]): SavedEntry => {
  const sorted = [...photos].sort((x, y) => x.index - y.index);
  const cover = sorted[0];
  return { periodKey, version: cover.version, secureUrl: cover.secureUrl, uploadedAt: cover.uploadedAt, photos: sorted };
};

/** Gabungkan dua catatan foto peralatan yang sama (periode sama): per nomor foto, versi terbaru menang. */
export const mergeSavedEntries = (a: SavedEntry | undefined, b: SavedEntry): SavedEntry => {
  if (!a || a.periodKey !== b.periodKey) return b;
  const byIndex = new Map<number, SavedPhoto>();
  for (const p of [...a.photos, ...b.photos]) {
    const prev = byIndex.get(p.index);
    if (!prev || prev.version < p.version) byIndex.set(p.index, p);
  }
  return entryOf(b.periodKey, [...byIndex.values()]);
};

/** Ubah baris log menjadi peta rowKey -> foto tersimpan, hanya untuk kunci periode berjalan. */
export const buildSavedMap = (rows: PhotoLogRow[], keys: PeriodKeys): Record<string, SavedEntry> => {
  const out: Record<string, SavedEntry> = {};
  for (const row of rows) {
    const period = row.period as PreventivePeriod;
    if (keys[period] !== row.period_key) continue;
    const index = row.photo_index == null ? 1 : Number(row.photo_index);
    if (!Number.isInteger(index) || index < 1) continue;
    const photo: SavedPhoto = { index, version: Number(row.cloudinary_version), secureUrl: row.secure_url, uploadedAt: row.uploaded_at };
    const k = rowKey(period, row.equipment_number);
    out[k] = mergeSavedEntries(out[k], entryOf(row.period_key, [photo]));
  }
  return out;
};

/**
 * Buang foto dengan nomor tertentu dari catatan satu peralatan. Mengembalikan undefined bila tidak ada foto tersisa
 * (peralatan kembali "Belum"). Foto yang tersisa tidak dinomori ulang: nomor foto = nama berkas di Cloudinary.
 */
export const removeSavedPhotos = (entry: SavedEntry | undefined, indexes: readonly number[]): SavedEntry | undefined => {
  if (!entry) return undefined;
  const drop = new Set(indexes);
  const rest = entry.photos.filter((p) => !drop.has(p.index));
  if (rest.length === 0) return undefined;
  if (rest.length === entry.photos.length) return entry;
  return entryOf(entry.periodKey, rest);
};

/**
 * Catatan foto yang baru dihapus di perangkat ini: `${rowKey}#${nomor foto}` -> versi foto yang dihapus.
 * Dipakai agar pembacaan log yang sudah berjalan SEBELUM penghapusan tidak menghidupkan lagi foto itu.
 * Foto yang diunggah ulang ke nomor yang sama punya versi lebih baru, jadi tidak ikut tersaring.
 */
export type DeletedPhotoMarks = Record<string, number>;

export const deletedMarkKey = (key: string, index: number): string => `${key}#${index}`;

export const dropDeletedPhotos = (saved: Record<string, SavedEntry>, marks: DeletedPhotoMarks): Record<string, SavedEntry> => {
  const out: Record<string, SavedEntry> = {};
  for (const [k, entry] of Object.entries(saved)) {
    const rest = entry.photos.filter((p) => {
      const mark = marks[deletedMarkKey(k, p.index)];
      return mark === undefined || p.version > mark;
    });
    if (rest.length === 0) continue;
    out[k] = rest.length === entry.photos.length ? entry : entryOf(entry.periodKey, rest);
  }
  return out;
};
