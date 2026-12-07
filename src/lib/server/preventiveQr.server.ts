// src/lib/server/preventiveQr.server.ts
// Daftar QR code peralatan Preventive yang tersimpan di Cloudinary. HANYA dijalankan di server
// (memakai API secret untuk Search API); pembungkus createServerFn ada di preventive.functions.ts.
//
// Berkas QR ada di PRIMA/QR CODE/{TIPE}/{NO_EQUIPMENT}_{Nama}.png. Bagian nama tidak selalu sama dengan
// nama aset di prima_assets (mis. "Red_Lane_No_1_Arrival_F"), jadi pencocokan HANYA memakai nomor
// equipment di awal nama berkas, bukan nama yang ditebak dari data aset.

import { isValidEquipmentNumber } from '../utils/preventivePeriod.ts';
import { GROUP_ASSET_ORDER } from '../utils/preventiveGrouping.ts';

export const QR_ROOT_FOLDER = 'PRIMA/QR CODE';
/** Spasi pada nama folder di-escape karena ekspresi Search API Cloudinary bergaya Lucene. */
export const QR_SEARCH_EXPRESSION = 'public_id:PRIMA/QR\\ CODE/*';
const PAGE_SIZE = 500;
/** Pengaman bila next_cursor tidak pernah habis: 20 halaman × 500 = 10.000 berkas. */
const MAX_PAGES = 20;
const REQUEST_TIMEOUT_MS = 15_000;

export interface QrDeps {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
}

export class PreventiveQrError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PreventiveQrError';
  }
}

interface SearchResource {
  public_id?: string;
  secure_url?: string;
  created_at?: string;
}

interface SearchResponse {
  resources?: SearchResource[];
  next_cursor?: string;
}

const readConfig = (env: QrDeps['env']) => {
  const pick = (...names: string[]): string => {
    for (const n of names) {
      const v = env[n]?.trim();
      if (v) return v;
    }
    return '';
  };
  const cfg = {
    cloudName: pick('CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_CLOUD_NAME'),
    apiKey: pick('CLOUDINARY_API_KEY'),
    apiSecret: pick('CLOUDINARY_API_SECRET'),
  };
  const missing = [
    ['CLOUDINARY_CLOUD_NAME', cfg.cloudName],
    ['CLOUDINARY_API_KEY', cfg.apiKey],
    ['CLOUDINARY_API_SECRET', cfg.apiSecret],
  ].filter(([, v]) => !v).map(([name]) => name);
  if (missing.length > 0) {
    // Hanya NAMA variabel yang disebut, tidak pernah nilainya.
    throw new PreventiveQrError(`Konfigurasi server belum lengkap: ${missing.join(', ')}.`);
  }
  return cfg;
};

/** Nomor equipment dari public_id "PRIMA/QR CODE/{TIPE}/{NO}_{Nama}", atau null bila bukan berkas QR peralatan. */
export const equipmentNumberFromQrPublicId = (publicId: string): string | null => {
  if (!publicId.startsWith(`${QR_ROOT_FOLDER}/`)) return null;
  const base = publicId.slice(publicId.lastIndexOf('/') + 1);
  const eq = base.split('_')[0];
  return isValidEquipmentNumber(eq) ? eq : null;
};

/** Folder QR kartu group asset OPTIMA (Terminal D/E/F, Breakdown & Lift), bukan QR per peralatan. */
export const GROUP_QR_FOLDER = `${QR_ROOT_FOLDER}/GROUP ASSET`;

/**
 * Nama group asset dari public_id "PRIMA/QR CODE/GROUP ASSET/ACCESS_CONTROL_SYSTEM_TERMINAL_D", atau null bila bukan
 * berkas QR group yang dikenal. Nama berkas: "_" = spasi, "_DAN_" = " & ". Hanya nama di GROUP_ASSET_ORDER yang diterima,
 * jadi berkas lain di folder itu tidak pernah menjadi kunci peta.
 */
export const groupAssetNameFromQrPublicId = (publicId: string): string | null => {
  if (!publicId.startsWith(`${GROUP_QR_FOLDER}/`)) return null;
  const base = publicId.slice(publicId.lastIndexOf('/') + 1);
  const name = base.replace(/_DAN_/g, ' & ').replace(/_/g, ' ').toUpperCase();
  return (GROUP_ASSET_ORDER as readonly string[]).includes(name) ? name : null;
};

export interface QrResource {
  publicId: string;
  url: string;
  createdAt: string;
}

/**
 * Berkas QR per nomor equipment (https). Bila satu peralatan punya beberapa berkas QR,
 * yang terbaru (created_at) dipakai.
 */
const collectQrResources = async (deps: QrDeps): Promise<{ equipment: Map<string, QrResource>; groups: Map<string, QrResource> }> => {
  const cfg = readConfig(deps.env);
  const basic = Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64');
  const url = `https://api.cloudinary.com/v1_1/${cfg.cloudName}/resources/search`;

  const best = new Map<string, QrResource>();
  const groups = new Map<string, QrResource>();
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    let res: Response;
    try {
      res = await deps.fetch(url, {
        method: 'POST',
        headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expression: QR_SEARCH_EXPRESSION,
          max_results: PAGE_SIZE,
          fields: ['public_id', 'secure_url', 'created_at'],
          ...(cursor ? { next_cursor: cursor } : {}),
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new PreventiveQrError('Cloudinary tidak dapat dijangkau. Coba lagi.');
    }
    if (!res.ok) throw new PreventiveQrError(`Daftar QR code tidak dapat dibaca (HTTP ${res.status}).`);
    const body = (await res.json()) as SearchResponse;

    for (const r of body.resources ?? []) {
      if (!r.public_id || !r.secure_url?.startsWith('https://')) continue;
      const createdAt = r.created_at ?? '';
      const groupName = groupAssetNameFromQrPublicId(r.public_id);
      const key = groupName ?? equipmentNumberFromQrPublicId(r.public_id);
      if (!key) continue;
      const target = groupName ? groups : best;
      const prev = target.get(key);
      if (!prev || createdAt > prev.createdAt) target.set(key, { publicId: r.public_id, url: r.secure_url, createdAt });
    }

    cursor = body.next_cursor || undefined;
    if (!cursor) break;
  }
  return { equipment: best, groups };
};

export const listQrResources = async (deps: QrDeps): Promise<Map<string, QrResource>> => (await collectQrResources(deps)).equipment;

/**
 * Peta URL gambar QR (https): kunci nomor equipment untuk QR peralatan, dan nama group asset OPTIMA
 * (mis. "ACCESS CONTROL SYSTEM TERMINAL D") untuk QR kartu group. Kedua jenis kunci tidak pernah bertabrakan
 * karena nomor equipment selalu berbentuk ESE + angka.
 */
export const listPreventiveQrCodes = async (deps: QrDeps): Promise<Record<string, string>> => {
  const { equipment, groups } = await collectQrResources(deps);
  return Object.fromEntries([...equipment, ...groups].map(([k, v]) => [k, v.url]));
};
