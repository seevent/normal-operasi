// src/lib/server/preventiveGroup.server.ts
// Foto Preventive per GROUP asset dan unggah gambar QR group. HANYA di server (API secret Cloudinary dan
// service-role key Supabase). Alur foto sama dengan peralatan (tiket -> unggah langsung ke Cloudinary -> konfirmasi),
// dengan satu syarat tambahan: group harus sudah punya QR code (preventive_groups.qr_public_id terisi).

import { MAX_PHOTO_BYTES, MAX_PHOTO_EDGE, MAX_PHOTOS_PER_ASSET, PREVENTIVE_PERIODS } from '../data/preventiveTypes.ts';
import type { ConfirmResult, PreventivePeriod, UploadTicket } from '../data/preventiveTypes.ts';
import { buildGroupFolder, buildGroupPublicId, buildGroupQrPublicId, GROUP_QR_FOLDER, isGroupQrPublicId, isValidGroupId } from '../utils/preventiveGroups.ts';
import { periodKey } from '../utils/preventivePeriod.ts';
import { callUpstream, MAX_VERSION_SKEW_SECONDS, nextFreePhotoIndex, PreventiveServerError, readConfig, signCloudinaryParams, supabaseHeaders } from './preventiveUpload.server.ts';
import type { Config, ServerDeps } from './preventiveUpload.server.ts';
import { requireLoggedIn } from './storagePurge.server.ts';

const validPeriod = (period: unknown): PreventivePeriod => {
  if (typeof period !== 'string' || !(PREVENTIVE_PERIODS as readonly string[]).includes(period)) {
    throw new PreventiveServerError('bad_request', 'Periode tidak valid.');
  }
  return period as PreventivePeriod;
};

const validGroupId = (id: unknown): string => {
  if (!isValidGroupId(id)) throw new PreventiveServerError('bad_request', 'Group tidak valid.');
  return id.toLowerCase();
};

interface GroupRow {
  name: string;
  qr_public_id: string | null;
}

const loadGroup = async (deps: ServerDeps, cfg: Config, groupId: string): Promise<GroupRow> => {
  const url = `${cfg.supabaseUrl}/rest/v1/preventive_groups?id=eq.${encodeURIComponent(groupId)}&select=name,qr_public_id&limit=1`;
  const res = await callUpstream(deps, url, { headers: supabaseHeaders(cfg.serviceKey) }, 'Database');
  if (!res.ok) throw new PreventiveServerError('upstream', 'Data group tidak dapat dibaca. Coba lagi.');
  const rows = (await res.json().catch(() => null)) as GroupRow[] | null;
  const row = Array.isArray(rows) ? rows[0] : undefined;
  if (!row) throw new PreventiveServerError('not_found', 'Group tidak ditemukan.');
  return row;
};

const requireQr = (group: GroupRow): void => {
  if (!group.qr_public_id) {
    throw new PreventiveServerError('not_scheduled', 'Group ini belum punya QR code. Unggah QR group di tab Data dulu.');
  }
};

const loadUsedIndexes = async (deps: ServerDeps, cfg: Config, period: PreventivePeriod, groupId: string, key: string): Promise<number[]> => {
  const url =
    `${cfg.supabaseUrl}/rest/v1/preventive_group_photo_log` +
    `?period=eq.${period}&group_id=eq.${encodeURIComponent(groupId)}&period_key=eq.${key}&select=photo_index`;
  const res = await callUpstream(deps, url, { headers: supabaseHeaders(cfg.serviceKey) }, 'Database');
  if (!res.ok) throw new PreventiveServerError('upstream', 'Daftar foto tidak dapat dibaca. Coba lagi.');
  const rows = (await res.json().catch(() => null)) as { photo_index?: unknown }[] | null;
  if (!Array.isArray(rows)) throw new PreventiveServerError('upstream', 'Balasan database tidak dapat dibaca.');
  return rows.map((r) => Number(r.photo_index)).filter((n) => Number.isInteger(n));
};

/** Langkah 1 foto group: tanda tangan unggah untuk periode berjalan. */
export const createGroupUploadTicket = async (input: { period: unknown; groupId: unknown }, deps: ServerDeps): Promise<UploadTicket> => {
  const period = validPeriod(input.period);
  const groupId = validGroupId(input.groupId);
  const cfg = readConfig(deps.env);
  requireQr(await loadGroup(deps, cfg, groupId));

  const now = deps.now();
  const key = periodKey(period, now);
  // Server yang memilih nomor foto agar foto yang sudah ada, termasuk dari perangkat lain, tidak tertimpa.
  const photoIndex = nextFreePhotoIndex(await loadUsedIndexes(deps, cfg, period, groupId, key));
  if (photoIndex === null) {
    throw new PreventiveServerError('photo_limit', `Batas ${MAX_PHOTOS_PER_ASSET} foto per group pada periode ini sudah tercapai.`);
  }
  const publicId = buildGroupPublicId(period, groupId, key, photoIndex);
  const assetFolder = buildGroupFolder(period);
  const timestamp = Math.floor(now.getTime() / 1000);
  const signature = signCloudinaryParams({ asset_folder: assetFolder, invalidate: true, overwrite: true, public_id: publicId, timestamp }, cfg.apiSecret);

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`,
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    signature,
    publicId,
    assetFolder,
    periodKey: key,
    photoIndex,
    overwrite: true,
    invalidate: true,
  };
};

interface CloudinaryResource {
  public_id?: unknown;
  version?: unknown;
  asset_folder?: unknown;
  secure_url?: unknown;
  format?: unknown;
  width?: unknown;
  height?: unknown;
  bytes?: unknown;
}

/** Langkah 2 foto group: verifikasi berkas di Cloudinary (termasuk bukti kompresi), lalu catat lewat RPC. */
export const confirmGroupUpload = async (
  input: { period: unknown; groupId: unknown; version: unknown; photoIndex?: unknown },
  deps: ServerDeps,
): Promise<ConfirmResult> => {
  const period = validPeriod(input.period);
  const groupId = validGroupId(input.groupId);
  const version = input.version;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version <= 0) {
    throw new PreventiveServerError('bad_request', 'Versi foto tidak valid.');
  }
  const photoIndex = input.photoIndex === undefined ? 1 : input.photoIndex;
  if (typeof photoIndex !== 'number' || !Number.isInteger(photoIndex) || photoIndex < 1 || photoIndex > MAX_PHOTOS_PER_ASSET) {
    throw new PreventiveServerError('bad_request', 'Nomor foto tidak valid.');
  }
  const cfg = readConfig(deps.env);
  requireQr(await loadGroup(deps, cfg, groupId));

  // Kunci periode dihitung ulang di server: bila periode berganti antara unggah dan konfirmasi, public_id tidak ada.
  const now = deps.now();
  const key = periodKey(period, now);
  const publicId = buildGroupPublicId(period, groupId, key, photoIndex);
  const assetFolder = buildGroupFolder(period);
  const encodedPath = publicId.split('/').map(encodeURIComponent).join('/');
  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
  const res = await callUpstream(
    deps,
    `https://api.cloudinary.com/v1_1/${cfg.cloudName}/resources/image/upload/${encodedPath}`,
    { headers: { Authorization: `Basic ${basic}` } },
    'Cloudinary',
  );
  if (res.status === 404) throw new PreventiveServerError('verify_failed', 'Foto belum ditemukan di Cloudinary. Coba unggah ulang.');
  if (!res.ok) throw new PreventiveServerError('upstream', 'Cloudinary tidak dapat memverifikasi foto. Coba lagi.');
  const resource = (await res.json().catch(() => null)) as CloudinaryResource | null;
  if (!resource) throw new PreventiveServerError('upstream', 'Balasan Cloudinary tidak dapat dibaca.');

  const nowSeconds = Math.floor(now.getTime() / 1000);
  const verified =
    resource.public_id === publicId &&
    resource.asset_folder === assetFolder &&
    resource.version === version &&
    Math.abs(nowSeconds - version) <= MAX_VERSION_SKEW_SECONDS &&
    typeof resource.secure_url === 'string';
  const compressed =
    (resource.format === 'jpg' || resource.format === 'jpeg') &&
    typeof resource.width === 'number' &&
    typeof resource.height === 'number' &&
    Math.max(resource.width, resource.height) <= MAX_PHOTO_EDGE &&
    typeof resource.bytes === 'number' &&
    resource.bytes > 0 &&
    resource.bytes <= MAX_PHOTO_BYTES;
  if (verified && !compressed) throw new PreventiveServerError('verify_failed', 'Foto belum terkompresi dengan benar. Coba unggah ulang.');
  if (!verified) throw new PreventiveServerError('verify_failed', 'Foto di Cloudinary tidak cocok dengan unggahan ini. Coba unggah ulang.');
  const secureUrl = resource.secure_url as string;

  const rpc = await callUpstream(
    deps,
    `${cfg.supabaseUrl}/rest/v1/rpc/record_preventive_group_photo`,
    {
      method: 'POST',
      headers: { ...supabaseHeaders(cfg.serviceKey), 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_period: period, p_group: groupId, p_version: version, p_secure_url: secureUrl, p_index: photoIndex }),
    },
    'Database',
  );
  if (!rpc.ok) throw new PreventiveServerError('record_failed', 'Foto terunggah tetapi gagal dicatat. Coba lagi.');
  return { ok: true, periodKey: key, photoIndex, version, secureUrl };
};

export interface GroupQrUploadTicket {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  assetFolder: string;
}

/**
 * Tanda tangan unggah gambar QR group (tab Data). Wajib login. Bila group sudah punya QR, public_id-nya dipakai lagi
 * (ditimpa) sehingga tidak ada dua berkas QR untuk satu group; bila belum, dibuat dari nama + awalan id group.
 */
export const createGroupQrUploadTicket = async (input: { accessToken: unknown; groupId: unknown }, deps: ServerDeps): Promise<GroupQrUploadTicket> => {
  await requireLoggedIn(input.accessToken, deps);
  const groupId = validGroupId(input.groupId);
  const cfg = readConfig(deps.env);
  const group = await loadGroup(deps, cfg, groupId);
  const publicId = isGroupQrPublicId(group.qr_public_id) ? group.qr_public_id : buildGroupQrPublicId(group.name, groupId);
  const timestamp = Math.floor(deps.now().getTime() / 1000);
  const signature = signCloudinaryParams({ asset_folder: GROUP_QR_FOLDER, invalidate: true, overwrite: true, public_id: publicId, timestamp }, cfg.apiSecret);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`,
    apiKey: cfg.apiKey,
    timestamp,
    signature,
    publicId,
    assetFolder: GROUP_QR_FOLDER,
  };
};
