// src/lib/utils/preventiveGroups.ts
// Group asset Preventive (tab Data > Peralatan Preventive; tab Preventive): validasi isian, nama berkas QR dan foto
// di Cloudinary, dan id baris foto group. Modul murni agar bisa diuji dan dipakai bersama oleh browser dan server.

import { PREVENTIVE_PERIODS } from '../data/preventiveTypes.ts';
import { compactKey } from './preventivePeriod.ts';

/** Folder Cloudinary gambar QR kartu group. */
export const GROUP_QR_FOLDER = 'PRIMA/QR CODE/GROUP ASSET';

export interface PreventiveGroup {
  id: string;
  name: string;
  sortOrder: number;
  /** public_id gambar QR group di Cloudinary; null = belum ada QR, foto group belum boleh diunggah. */
  qrPublicId: string | null;
  /** Isi QR (tautan) hasil decode saat QR diunggah lewat tab Data; null untuk QR bawaan yang belum diperiksa. */
  qrTarget: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isValidGroupId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim();

export const MAX_GROUP_NAME = 80;

/** Nama group: spasi dirapikan, 1-80 karakter, unik tanpa membedakan huruf besar/kecil. `others` = nama group lain. */
export const validateGroupName = (name: string, others: readonly string[]): { ok: true; name: string } | { ok: false; error: string } => {
  const clean = squash(name);
  if (!clean) return { ok: false, error: 'Nama group wajib diisi.' };
  if (clean.length > MAX_GROUP_NAME) return { ok: false, error: `Nama group maksimal ${MAX_GROUP_NAME} karakter.` };
  if (others.some((o) => squash(o).toUpperCase() === clean.toUpperCase())) return { ok: false, error: 'Nama group ini sudah ada.' };
  return { ok: true, name: clean };
};

/** "ACCESS CONTROL SYSTEM BREAKDOWN & LIFT" -> "ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT" (gaya berkas QR bawaan). */
export const groupQrSlug = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/&/g, ' DAN ')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80)
    .replace(/_+$/, '');

/** public_id QR group baru. Akhiran dari id group menjaga nama tetap unik walau dua nama menghasilkan slug sama. */
export const buildGroupQrPublicId = (name: string, groupId: string): string => {
  const slug = groupQrSlug(name) || 'GROUP';
  return `${GROUP_QR_FOLDER}/${slug}_${groupId.slice(0, 8)}`;
};

export const isGroupQrPublicId = (publicId: unknown): publicId is string =>
  typeof publicId === 'string' && publicId.startsWith(`${GROUP_QR_FOLDER}/`) && publicId.length > GROUP_QR_FOLDER.length + 1;

/** Folder foto group: PRIMA/PREVENTIVE/MAINTENANCE/{PERIODE}/GROUP ASSET. */
export const buildGroupFolder = (period: string): string => {
  if (!(PREVENTIVE_PERIODS as readonly string[]).includes(period)) throw new Error(`periode tidak valid: ${period}`);
  return `PRIMA/PREVENTIVE/MAINTENANCE/${period}/GROUP ASSET`;
};

/** Harus sama dengan public.preventive_group_public_id() di Supabase. Foto ke-1 tanpa akhiran, foto ke-N diberi _N. */
export const buildGroupPublicId = (period: string, groupId: string, key: string, photoIndex = 1): string =>
  `${buildGroupFolder(period)}/${groupId}_${compactKey(key)}${photoIndex > 1 ? `_${photoIndex}` : ''}`;

/**
 * Baris foto group di tab Preventive memakai kunci baris yang sama dengan peralatan, dengan "nomor equipment"
 * semu GRP:{id}. Nomor equipment asli selalu ESE + 12 angka, jadi keduanya tidak pernah bertabrakan.
 */
export const GROUP_ROW_PREFIX = 'GRP:';
export const groupRowId = (groupId: string): string => `${GROUP_ROW_PREFIX}${groupId}`;
export const isGroupRowId = (value: string): boolean => value.startsWith(GROUP_ROW_PREFIX);
export const groupIdFromRowId = (value: string): string | null => {
  if (!isGroupRowId(value)) return null;
  const id = value.slice(GROUP_ROW_PREFIX.length);
  return isValidGroupId(id) ? id : null;
};

/**
 * Baris foto group sebagai pseudo-peralatan (nomor equipment GRP:{id}), agar unggah, Retry, batas foto, dan hapus foto
 * sama persis dengan peralatan. Dipakai kartu group di tab Preventive dan kiriman kolase Storing.
 */
/**
 * Tautan "Link Group" di tab Preventive: isi QR group (tautan Group Asset OPTIMA) bila berupa tautan http(s);
 * null bila QR belum diunggah lewat tab Data atau isinya belum diperiksa (QR bawaan).
 */
export const groupLinkUrl = (group: Pick<PreventiveGroup, 'qrTarget'>): string | null => {
  const target = String(group.qrTarget ?? '').trim();
  return /^https?:\/\/\S+$/i.test(target) ? target : null;
};

export const groupPseudoAsset = (group: Pick<PreventiveGroup, 'id' | 'name'>) => ({
  equipmentNumber: groupRowId(group.id),
  name: `Foto group ${group.name}`,
  assetType: 'GROUP',
  locationGroup: group.name,
  periods: [] as string[],
  active: true,
});
