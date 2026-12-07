// src/lib/server/preventiveDelete.server.ts
// Hapus foto Preventive yang sudah tersimpan. HANYA di server (memegang API secret Cloudinary dan
// service-role key Supabase). Wajib akun login: unggah foto terbuka untuk petugas lapangan, tetapi menghapus
// bukti foto tidak boleh bisa dilakukan oleh siapa pun yang mengetahui alamat server function.
//
// Alur: baca log foto periode BERJALAN (kunci periode dihitung di server) -> hapus berkas di Cloudinary ->
// hapus baris log HANYA untuk foto yang berkasnya benar-benar sudah hilang. Foto yang gagal dihapus di Cloudinary
// tetap tercatat, jadi status di UI tidak pernah bilang "terhapus" untuk berkas yang masih ada.

import { MAX_PHOTOS_PER_ASSET, PREVENTIVE_PERIODS } from '../data/preventiveTypes.ts';
import type { PreventivePeriod } from '../data/preventiveTypes.ts';
import { isValidGroupId } from '../utils/preventiveGroups.ts';
import { isValidEquipmentNumber, periodKey } from '../utils/preventivePeriod.ts';
import { PreventiveServerError } from './preventiveUpload.server.ts';
import type { ServerDeps } from './preventiveUpload.server.ts';
import { requireLoggedIn } from './storagePurge.server.ts';

export interface DeletePhotosResult {
  /** Nomor foto yang kini sudah tidak ada (berkas dan catatan). */
  deleted: number[];
  /** Nomor foto yang gagal dihapus; masih tercatat dan bisa dicoba lagi. */
  failed: number[];
  periodKey: string;
}

const REQUEST_TIMEOUT_MS = 20_000;

const pick = (env: ServerDeps['env'], ...names: string[]): string => {
  for (const n of names) {
    const v = env[n]?.trim();
    if (v) return v;
  }
  return '';
};

const call = async (deps: ServerDeps, url: string, init: RequestInit, what: string): Promise<Response> => {
  try {
    return await deps.fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new PreventiveServerError('upstream', `${what} tidak dapat dijangkau. Coba lagi.`);
  }
};

/** Nomor foto unik, bilangan bulat 1..MAX_PHOTOS_PER_ASSET, terurut. */
export const normalizePhotoIndexes = (value: unknown): number[] => {
  if (!Array.isArray(value) || value.length === 0) throw new PreventiveServerError('bad_request', 'Pilih foto yang akan dihapus.');
  const out = new Set<number>();
  for (const v of value) {
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > MAX_PHOTOS_PER_ASSET) {
      throw new PreventiveServerError('bad_request', 'Nomor foto tidak valid.');
    }
    out.add(v);
  }
  return [...out].sort((a, b) => a - b);
};

/** Tabel log foto yang dihapus: per peralatan atau per group. */
interface DeleteTarget {
  table: 'preventive_photo_log' | 'preventive_group_photo_log';
  idColumn: 'equipment_number' | 'group_id';
  id: string;
}

const deletePhotosFrom = async (
  target: DeleteTarget,
  period: PreventivePeriod,
  indexes: number[],
  deps: ServerDeps,
): Promise<DeletePhotosResult> => {
  const cfg = {
    cloudName: pick(deps.env, 'CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_CLOUD_NAME'),
    apiKey: pick(deps.env, 'CLOUDINARY_API_KEY'),
    apiSecret: pick(deps.env, 'CLOUDINARY_API_SECRET'),
    supabaseUrl: pick(deps.env, 'SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, ''),
    serviceKey: pick(deps.env, 'SUPABASE_SERVICE_ROLE_KEY'),
  };
  const missing = Object.entries({
    CLOUDINARY_CLOUD_NAME: cfg.cloudName,
    CLOUDINARY_API_KEY: cfg.apiKey,
    CLOUDINARY_API_SECRET: cfg.apiSecret,
    SUPABASE_URL: cfg.supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: cfg.serviceKey,
  })
    .filter(([, v]) => !v)
    .map(([name]) => name);
  // Hanya NAMA variabel yang disebut, tidak pernah nilainya.
  if (missing.length > 0) throw new PreventiveServerError('config', `Konfigurasi server belum lengkap: ${missing.join(', ')}.`);

  // Hanya periode yang sedang berjalan; foto periode lama tidak bisa dihapus dari sini.
  const key = periodKey(period, deps.now());
  const headers = { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}` };
  const rowScope = `period=eq.${period}&${target.idColumn}=eq.${encodeURIComponent(target.id)}&period_key=eq.${key}`;
  const logUrl = `${cfg.supabaseUrl}/rest/v1/${target.table}`;

  const read = await call(deps, `${logUrl}?${rowScope}&photo_index=in.(${indexes.join(',')})&select=photo_index,public_id`, { headers }, 'Database');
  if (!read.ok) throw new PreventiveServerError('upstream', 'Daftar foto tidak dapat dibaca. Coba lagi.');
  const rows = (await read.json().catch(() => null)) as { photo_index?: unknown; public_id?: unknown }[] | null;
  if (!Array.isArray(rows)) throw new PreventiveServerError('upstream', 'Balasan database tidak dapat dibaca.');

  const known = new Map<number, string>();
  for (const r of rows) {
    const idx = Number(r.photo_index);
    if (Number.isInteger(idx) && typeof r.public_id === 'string' && r.public_id) known.set(idx, r.public_id);
  }
  // Nomor yang tidak tercatat dianggap sudah terhapus (mis. dihapus dari perangkat lain).
  const alreadyGone = indexes.filter((i) => !known.has(i));
  if (known.size === 0) return { deleted: alreadyGone, failed: [], periodKey: key };

  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
  const idByPublicId = new Map([...known].map(([idx, pid]) => [pid, idx]));
  const query = [...known.values()].map((pid) => `public_ids[]=${encodeURIComponent(pid)}`).join('&');
  const del = await call(
    deps,
    `https://api.cloudinary.com/v1_1/${cfg.cloudName}/resources/image/upload?${query}&invalidate=true`,
    { method: 'DELETE', headers: { Authorization: `Basic ${basic}` } },
    'Cloudinary',
  );
  if (!del.ok) throw new PreventiveServerError('upstream', `Cloudinary menolak penghapusan (HTTP ${del.status}). Foto tidak dihapus.`);
  const body = (await del.json().catch(() => null)) as { deleted?: Record<string, string> } | null;

  const removed: number[] = [];
  const failed: number[] = [];
  for (const [pid, idx] of idByPublicId) {
    const outcome = body?.deleted?.[pid];
    // not_found = berkas memang sudah tidak ada; catatannya boleh dibersihkan.
    if (outcome === 'deleted' || outcome === 'not_found') removed.push(idx);
    else failed.push(idx);
  }

  if (removed.length > 0) {
    const rm = await call(deps, `${logUrl}?${rowScope}&photo_index=in.(${removed.join(',')})`, { method: 'DELETE', headers }, 'Database');
    if (!rm.ok) {
      // Berkas sudah terhapus tetapi catatan masih ada: jangan dilaporkan sukses agar UI tidak keliru.
      throw new PreventiveServerError('record_failed', 'Foto terhapus di Cloudinary tetapi catatannya gagal dihapus. Coba hapus lagi.');
    }
  }

  return { deleted: [...alreadyGone, ...removed].sort((a, b) => a - b), failed: failed.sort((a, b) => a - b), periodKey: key };
};

const validatePeriod = (period: unknown): PreventivePeriod => {
  if (typeof period !== 'string' || !(PREVENTIVE_PERIODS as readonly string[]).includes(period)) {
    throw new PreventiveServerError('bad_request', 'Periode tidak valid.');
  }
  return period as PreventivePeriod;
};

export const deletePreventivePhotos = async (
  input: { accessToken: unknown; period: unknown; equipmentNumber: unknown; photoIndexes: unknown },
  deps: ServerDeps,
): Promise<DeletePhotosResult> => {
  await requireLoggedIn(input.accessToken, deps);
  const period = validatePeriod(input.period);
  if (typeof input.equipmentNumber !== 'string' || !isValidEquipmentNumber(input.equipmentNumber)) {
    throw new PreventiveServerError('bad_request', 'Nomor equipment tidak valid.');
  }
  const indexes = normalizePhotoIndexes(input.photoIndexes);
  return deletePhotosFrom({ table: 'preventive_photo_log', idColumn: 'equipment_number', id: input.equipmentNumber }, period, indexes, deps);
};

/** Hapus foto group (log preventive_group_photo_log). Aturan sama dengan foto peralatan. Wajib login. */
export const deletePreventiveGroupPhotos = async (
  input: { accessToken: unknown; period: unknown; groupId: unknown; photoIndexes: unknown },
  deps: ServerDeps,
): Promise<DeletePhotosResult> => {
  await requireLoggedIn(input.accessToken, deps);
  const period = validatePeriod(input.period);
  if (!isValidGroupId(input.groupId)) throw new PreventiveServerError('bad_request', 'Group tidak valid.');
  const indexes = normalizePhotoIndexes(input.photoIndexes);
  return deletePhotosFrom({ table: 'preventive_group_photo_log', idColumn: 'group_id', id: input.groupId }, period, indexes, deps);
};
