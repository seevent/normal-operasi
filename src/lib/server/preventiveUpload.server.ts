// src/lib/server/preventiveUpload.server.ts
// Logika sisi server untuk unggah foto Preventive. HANYA dijalankan di server (memegang API secret
// Cloudinary dan service-role key Supabase). Tidak mengimpor React/TanStack agar bisa diuji dengan
// `fetch` palsu; pembungkus createServerFn ada di preventive.functions.ts.
//
// Alur dua langkah, tanpa fallback:
//   1) createUploadTicket : validasi aset + periode, hitung public_id, tanda tangani parameter unggah.
//   2) confirmUpload      : setelah browser mengunggah langsung ke Cloudinary, verifikasi fotonya benar-benar
//                           ada (Admin API), lalu catat log lewat RPC record_preventive_photo.
// Status "tersimpan" di UI hanya berasal dari hasil langkah 2.

import { createHash } from 'node:crypto';
import { MAX_PHOTO_BYTES, MAX_PHOTO_EDGE, MAX_PHOTOS_PER_ASSET, PERIOD_CODE, PREVENTIVE_PERIODS } from '../data/preventiveTypes.ts';
import type { ConfirmResult, PreventivePeriod, UploadTicket } from '../data/preventiveTypes.ts';
import { buildFolder, buildPublicId, isValidEquipmentNumber, periodKey } from '../utils/preventivePeriod.ts';

export type PreventiveErrorCode =
  | 'bad_request'
  | 'config'
  | 'not_found'
  | 'not_scheduled'
  | 'upstream'
  | 'verify_failed'
  | 'record_failed'
  | 'photo_limit'
  | 'period_changed';

export class PreventiveServerError extends Error {
  readonly code: PreventiveErrorCode;
  constructor(code: PreventiveErrorCode, message: string) {
    super(message);
    this.name = 'PreventiveServerError';
    this.code = code;
  }
}

export interface ServerDeps {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  now: () => Date;
}

/** Foto dianggap unggahan baru bila versinya (detik epoch) berselisih paling banyak 15 menit dari sekarang. */
export const MAX_VERSION_SKEW_SECONDS = 900;
const REQUEST_TIMEOUT_MS = 15_000;

type SignParams = Record<string, string | number | boolean>;

/**
 * Tanda tangan unggah Cloudinary: SHA-1 dari "k=v&k=v" (kunci terurut) + API secret.
 * Dicocokkan dengan dua contoh resmi di dokumentasi Cloudinary pada tes.
 */
export const signCloudinaryParams = (params: SignParams, apiSecret: string): string => {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${String(params[k])}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
};

export interface Config {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  supabaseUrl: string;
  serviceKey: string;
}

export const readConfig = (env: ServerDeps['env']): Config => {
  const pick = (...names: string[]): string => {
    for (const n of names) {
      const v = env[n]?.trim();
      if (v) return v;
    }
    return '';
  };
  const cfg: Config = {
    cloudName: pick('CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_CLOUD_NAME'),
    apiKey: pick('CLOUDINARY_API_KEY'),
    apiSecret: pick('CLOUDINARY_API_SECRET'),
    supabaseUrl: pick('SUPABASE_URL', 'VITE_SUPABASE_URL').replace(/\/+$/, ''),
    serviceKey: pick('SUPABASE_SERVICE_ROLE_KEY'),
  };
  const labels: Array<[keyof Config, string]> = [
    ['cloudName', 'CLOUDINARY_CLOUD_NAME'],
    ['apiKey', 'CLOUDINARY_API_KEY'],
    ['apiSecret', 'CLOUDINARY_API_SECRET'],
    ['supabaseUrl', 'SUPABASE_URL'],
    ['serviceKey', 'SUPABASE_SERVICE_ROLE_KEY'],
  ];
  const missing = labels.filter(([k]) => !cfg[k]).map(([, name]) => name);
  if (missing.length > 0) {
    // Hanya NAMA variabel yang disebut, tidak pernah nilainya.
    throw new PreventiveServerError('config', `Konfigurasi server belum lengkap: ${missing.join(', ')}.`);
  }
  return cfg;
};

const validateInput = (period: unknown, equipmentNumber: unknown): { period: PreventivePeriod; equipmentNumber: string } => {
  if (typeof period !== 'string' || !(PREVENTIVE_PERIODS as readonly string[]).includes(period)) {
    throw new PreventiveServerError('bad_request', 'Periode tidak valid.');
  }
  if (typeof equipmentNumber !== 'string' || !isValidEquipmentNumber(equipmentNumber)) {
    throw new PreventiveServerError('bad_request', 'Nomor equipment tidak valid.');
  }
  return { period: period as PreventivePeriod, equipmentNumber };
};

export const callUpstream = async (deps: ServerDeps, url: string, init: RequestInit, what: string): Promise<Response> => {
  try {
    return await deps.fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new PreventiveServerError('upstream', `${what} tidak dapat dijangkau. Coba lagi.`);
  }
};

export const supabaseHeaders = (serviceKey: string): Record<string, string> => ({
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
});

interface AssetRow {
  asset_type: string;
  periods: string[];
  active: boolean;
}

/** Aset harus ada di daftar PRIMA (tabel prima_assets), aktif, dan terjadwal pada periode ini. */
const loadAsset = async (deps: ServerDeps, cfg: Config, period: PreventivePeriod, equipmentNumber: string): Promise<string> => {
  const url =
    `${cfg.supabaseUrl}/rest/v1/prima_assets` +
    `?equipment_number=eq.${encodeURIComponent(equipmentNumber)}&select=asset_type,periods,active&limit=1`;
  const res = await callUpstream(deps, url, { headers: supabaseHeaders(cfg.serviceKey) }, 'Database');
  if (!res.ok) throw new PreventiveServerError('upstream', 'Daftar peralatan tidak dapat dibaca. Coba lagi.');
  let rows: unknown;
  try {
    rows = await res.json();
  } catch {
    throw new PreventiveServerError('upstream', 'Balasan database tidak dapat dibaca.');
  }
  const row = Array.isArray(rows) ? (rows[0] as AssetRow | undefined) : undefined;
  if (!row || row.active !== true) {
    throw new PreventiveServerError('not_found', 'Peralatan tidak ada di daftar PRIMA atau sudah nonaktif.');
  }
  if (!Array.isArray(row.periods) || !row.periods.includes(PERIOD_CODE[period])) {
    throw new PreventiveServerError('not_scheduled', 'Peralatan ini tidak terjadwal pada periode tersebut di PRIMA.');
  }
  return row.asset_type;
};

/** Nomor foto yang sudah tercatat untuk peralatan ini pada periode berjalan. */
const loadUsedIndexes = async (deps: ServerDeps, cfg: Config, period: PreventivePeriod, equipmentNumber: string, key: string): Promise<number[]> => {
  const url =
    `${cfg.supabaseUrl}/rest/v1/preventive_photo_log` +
    `?period=eq.${period}&equipment_number=eq.${encodeURIComponent(equipmentNumber)}&period_key=eq.${key}&select=photo_index`;
  const res = await callUpstream(deps, url, { headers: supabaseHeaders(cfg.serviceKey) }, 'Database');
  if (!res.ok) throw new PreventiveServerError('upstream', 'Daftar foto tidak dapat dibaca. Coba lagi.');
  let rows: unknown;
  try {
    rows = await res.json();
  } catch {
    throw new PreventiveServerError('upstream', 'Balasan database tidak dapat dibaca.');
  }
  if (!Array.isArray(rows)) throw new PreventiveServerError('upstream', 'Balasan database tidak dapat dibaca.');
  return rows.map((r) => Number((r as { photo_index?: unknown }).photo_index)).filter((n) => Number.isInteger(n));
};

/** Nomor foto terkecil yang belum terpakai; null bila batas tercapai. */
export const nextFreePhotoIndex = (used: number[]): number | null => {
  for (let i = 1; i <= MAX_PHOTOS_PER_ASSET; i++) if (!used.includes(i)) return i;
  return null;
};

export const createUploadTicket = async (
  input: { period: unknown; equipmentNumber: unknown },
  deps: ServerDeps,
): Promise<UploadTicket> => {
  const { period, equipmentNumber } = validateInput(input.period, input.equipmentNumber);
  const cfg = readConfig(deps.env);
  const assetType = await loadAsset(deps, cfg, period, equipmentNumber);

  const now = deps.now();
  const key = periodKey(period, now);
  // Server yang memilih nomor foto (bukan klien) agar foto yang sudah ada, termasuk dari perangkat lain, tidak tertimpa.
  const photoIndex = nextFreePhotoIndex(await loadUsedIndexes(deps, cfg, period, equipmentNumber, key));
  if (photoIndex === null) {
    throw new PreventiveServerError('photo_limit', `Batas ${MAX_PHOTOS_PER_ASSET} foto per peralatan pada periode ini sudah tercapai.`);
  }
  const publicId = buildPublicId(period, assetType, equipmentNumber, key, photoIndex);
  const assetFolder = buildFolder(period, assetType);
  const timestamp = Math.floor(now.getTime() / 1000);

  const signature = signCloudinaryParams(
    { asset_folder: assetFolder, invalidate: true, overwrite: true, public_id: publicId, timestamp },
    cfg.apiSecret,
  );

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

export interface CloudinaryResource {
  public_id?: unknown;
  version?: unknown;
  asset_folder?: unknown;
  secure_url?: unknown;
  format?: unknown;
  width?: unknown;
  height?: unknown;
  bytes?: unknown;
}

/**
 * Cocokkan foto di Cloudinary dengan yang seharusnya diunggah, lalu pastikan sudah terkompresi (JPEG, sisi terpanjang
 * <= 1280 px, ukuran wajar). Mengembalikan secure_url dari Cloudinary; tidak cocok -> galat verify_failed.
 */
export const verifyResource = (
  resource: CloudinaryResource,
  expected: { publicId: string; assetFolder: string; version: number; nowSeconds: number },
): string => {
  const verified =
    resource.public_id === expected.publicId &&
    resource.asset_folder === expected.assetFolder &&
    resource.version === expected.version &&
    Math.abs(expected.nowSeconds - expected.version) <= MAX_VERSION_SKEW_SECONDS &&
    typeof resource.secure_url === 'string';
  if (!verified) {
    throw new PreventiveServerError('verify_failed', 'Foto di Cloudinary tidak cocok dengan unggahan ini. Coba unggah ulang.');
  }
  const compressed =
    (resource.format === 'jpg' || resource.format === 'jpeg') &&
    typeof resource.width === 'number' &&
    typeof resource.height === 'number' &&
    Math.max(resource.width, resource.height) <= MAX_PHOTO_EDGE &&
    typeof resource.bytes === 'number' &&
    resource.bytes > 0 &&
    resource.bytes <= MAX_PHOTO_BYTES;
  if (!compressed) {
    throw new PreventiveServerError('verify_failed', 'Foto belum terkompresi dengan benar. Coba unggah ulang.');
  }
  return resource.secure_url as string;
};

/** Catat satu foto lewat RPC record_preventive_photo (database memeriksa ulang aset, periode, versi, dan URL). */
export const recordPhoto = async (
  deps: ServerDeps,
  cfg: Config,
  photo: { period: PreventivePeriod; equipmentNumber: string; version: number; secureUrl: string; photoIndex: number },
): Promise<void> => {
  const rpc = await callUpstream(
    deps,
    `${cfg.supabaseUrl}/rest/v1/rpc/record_preventive_photo`,
    {
      method: 'POST',
      headers: { ...supabaseHeaders(cfg.serviceKey), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_period: photo.period,
        p_equipment: photo.equipmentNumber,
        p_version: photo.version,
        p_secure_url: photo.secureUrl,
        p_index: photo.photoIndex,
      }),
    },
    'Database',
  );
  if (!rpc.ok) {
    throw new PreventiveServerError('record_failed', 'Foto terunggah tetapi gagal dicatat. Coba lagi.');
  }
};

export const confirmUpload = async (
  input: { period: unknown; equipmentNumber: unknown; version: unknown; photoIndex?: unknown },
  deps: ServerDeps,
): Promise<ConfirmResult> => {
  const { period, equipmentNumber } = validateInput(input.period, input.equipmentNumber);
  const version = input.version;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version <= 0) {
    throw new PreventiveServerError('bad_request', 'Versi foto tidak valid.');
  }
  // Klien lama tidak mengirim nomor foto: dianggap foto ke-1.
  const photoIndex = input.photoIndex === undefined ? 1 : input.photoIndex;
  if (typeof photoIndex !== 'number' || !Number.isInteger(photoIndex) || photoIndex < 1 || photoIndex > MAX_PHOTOS_PER_ASSET) {
    throw new PreventiveServerError('bad_request', 'Nomor foto tidak valid.');
  }
  const cfg = readConfig(deps.env);
  const assetType = await loadAsset(deps, cfg, period, equipmentNumber);

  // Kunci periode dihitung ulang di server. Bila periode berganti antara unggah dan konfirmasi,
  // public_id yang dicari tidak ada -> foto tidak pernah salah dicatat ke periode baru.
  const now = deps.now();
  const key = periodKey(period, now);
  const publicId = buildPublicId(period, assetType, equipmentNumber, key, photoIndex);
  const assetFolder = buildFolder(period, assetType);

  const encodedPath = publicId.split('/').map(encodeURIComponent).join('/');
  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
  const res = await callUpstream(
    deps,
    `https://api.cloudinary.com/v1_1/${cfg.cloudName}/resources/image/upload/${encodedPath}`,
    { headers: { Authorization: `Basic ${basic}` } },
    'Cloudinary',
  );
  if (res.status === 404) {
    throw new PreventiveServerError('verify_failed', 'Foto belum ditemukan di Cloudinary. Coba unggah ulang.');
  }
  if (!res.ok) throw new PreventiveServerError('upstream', 'Cloudinary tidak dapat memverifikasi foto. Coba lagi.');

  let resource: CloudinaryResource;
  try {
    resource = (await res.json()) as CloudinaryResource;
  } catch {
    throw new PreventiveServerError('upstream', 'Balasan Cloudinary tidak dapat dibaca.');
  }

  // URL yang dicatat selalu berasal dari Cloudinary, bukan dari klien.
  const secureUrl = verifyResource(resource, { publicId, assetFolder, version, nowSeconds: Math.floor(now.getTime() / 1000) });
  await recordPhoto(deps, cfg, { period, equipmentNumber, version, secureUrl, photoIndex });

  return { ok: true, periodKey: key, photoIndex, version, secureUrl };
};
