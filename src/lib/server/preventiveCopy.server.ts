// src/lib/server/preventiveCopy.server.ts
// Salin satu foto arsip (Storing ke Daily, Kalibrasi ke Monthly) ke foto beberapa aset Preventive. HANYA dijalankan di server.
//
// Browser cukup mengunggah satu foto per peralatan; Cloudinary mengambil foto itu dari URL-nya sendiri untuk tiap aset, sehingga
// tiap aset punya berkas {ESE…}_{tanggal} sendiri seperti unggahan manual. Balasan unggah datang langsung dari Cloudinary ke
// server ini, jadi tidak perlu verifikasi kedua lewat Admin API seperti pada confirmUpload.

import { MAX_COPY_ASSETS, PERIOD_CODE, PREVENTIVE_PERIODS } from '../data/preventiveTypes.ts';
import type { CopyItem, CopyResult, PreventivePeriod } from '../data/preventiveTypes.ts';
import { WAREHOUSE_LOCATION } from '../utils/preventiveGrouping.ts';
import { buildFolder, buildPublicId, isValidEquipmentNumber, periodKey } from '../utils/preventivePeriod.ts';
import {
  callUpstream,
  MAX_VERSION_SKEW_SECONDS,
  nextFreePhotoIndex,
  PreventiveServerError,
  readConfig,
  recordPhoto,
  signCloudinaryParams,
  supabaseHeaders,
  verifyResource,
} from './preventiveUpload.server.ts';
import type { CloudinaryResource, Config, ServerDeps } from './preventiveUpload.server.ts';

interface CopyAssetRow {
  equipment_number: string;
  asset_type: string;
  periods: string[] | null;
  active: boolean;
  location_override: string | null;
}

interface LoggedPhoto {
  equipment_number: string;
  photo_index: number;
  secure_url: string;
}

const HEAD_TIMEOUT_MS = 5_000;

const badRequest = (message: string) => new PreventiveServerError('bad_request', message);

/** Folder arsip yang boleh menjadi sumber untuk tiap periode. */
const SOURCE_FOLDER: Partial<Record<PreventivePeriod, string>> = { DAILY: 'Storing', MONTHLY: 'Kalibrasi' };

/**
 * Umur foto arsip yang masih boleh disalin. Halaman di ponsel bisa berhenti berjam-jam selagi pengguna di WhatsApp, lalu mengulang
 * saat dibuka lagi; periode yang salah tetap ditolak lewat expectedKey.
 */
const MAX_SOURCE_AGE_SECONDS = 6 * 60 * 60;

/** Hanya foto arsip milik cloud sendiri yang belum lama diunggah; URL lain tidak boleh disalin lewat server. */
const assertSource = (value: unknown, period: PreventivePeriod, cloudName: string, nowSeconds: number): string => {
  const m = typeof value === 'string'
    ? /^https:\/\/res\.cloudinary\.com\/([A-Za-z0-9_-]+)\/image\/upload\/v(\d{1,12})\/SSES_T2_Dokumentasi\/([A-Za-z]+)\/[A-Za-z0-9_-]+\.jpe?g$/.exec(value)
    : null;
  if (!m || m[1] !== cloudName || m[3] !== SOURCE_FOLDER[period]) throw badRequest('Foto sumber tidak valid.');
  const age = nowSeconds - Number(m[2]);
  if (age > MAX_SOURCE_AGE_SECONDS || age < -MAX_VERSION_SKEW_SECONDS) throw badRequest('Foto sumber sudah terlalu lama. Unggah ulang.');
  return value as string;
};

const readRows = async <T>(deps: ServerDeps, cfg: Config, path: string): Promise<T[]> => {
  const res = await callUpstream(deps, `${cfg.supabaseUrl}/rest/v1/${path}`, { headers: supabaseHeaders(cfg.serviceKey) }, 'Database');
  const rows: unknown = res.ok ? await res.json().catch(() => null) : null;
  if (!Array.isArray(rows)) throw new PreventiveServerError('upstream', 'Daftar peralatan tidak dapat dibaca. Coba lagi.');
  return rows as T[];
};

/**
 * Sidik isi foto di CDN Cloudinary: ETag foto tanpa transformasi adalah MD5 berkasnya, dan salinan dari URL identik dengan sumbernya
 * (diperiksa pada foto produksi 28 Des 2026). null bila tidak terbaca.
 */
const photoEtag = async (deps: ServerDeps, url: string): Promise<string | null> => {
  try {
    const res = await deps.fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(HEAD_TIMEOUT_MS) });
    return res.ok ? res.headers.get('etag') : null;
  } catch {
    return null;
  }
};

const rejectReason = (row: CopyAssetRow | undefined, period: PreventivePeriod): string | null => {
  if (!row || row.active !== true) return 'Peralatan tidak ada di daftar PRIMA atau sudah nonaktif.';
  if (row.location_override?.trim().toLowerCase() === WAREHOUSE_LOCATION.toLowerCase()) return 'Peralatan sedang di gudang.';
  if (!row.periods?.includes(PERIOD_CODE[period])) return 'Peralatan ini tidak terjadwal pada periode tersebut di PRIMA.';
  return null;
};

export const copyPhotoToAssets = async (
  input: { period: unknown; expectedKey: unknown; sourceUrl: unknown; equipmentNumbers: unknown },
  deps: ServerDeps,
): Promise<CopyResult> => {
  if (!(PREVENTIVE_PERIODS as readonly unknown[]).includes(input.period)) throw badRequest('Periode tidak valid.');
  const period = input.period as PreventivePeriod;
  const list: unknown = input.equipmentNumbers;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_COPY_ASSETS || new Set(list).size !== list.length) {
    throw badRequest(`Pilih 1 sampai ${MAX_COPY_ASSETS} peralatan berbeda.`);
  }
  if (!list.every((n) => typeof n === 'string' && isValidEquipmentNumber(n))) throw badRequest('Nomor equipment tidak valid.');
  const equipmentNumbers = list as string[];

  const cfg = readConfig(deps.env);
  const now = deps.now();
  const timestamp = Math.floor(now.getTime() / 1000);
  const sourceUrl = assertSource(input.sourceUrl, period, cfg.cloudName, timestamp);
  const key = periodKey(period, now);
  if (input.expectedKey !== key) {
    throw new PreventiveServerError('period_changed', 'Periode Preventive sudah berganti. Foto tidak dicatat ke periode baru.');
  }

  const inList = `equipment_number=in.(${equipmentNumbers.join(',')})`;
  const [assets, logged] = await Promise.all([
    readRows<CopyAssetRow>(deps, cfg, `prima_assets?${inList}&select=equipment_number,asset_type,periods,active,location_override`),
    readRows<LoggedPhoto>(deps, cfg, `preventive_photo_log?period=eq.${period}&period_key=eq.${key}&${inList}&select=equipment_number,photo_index,secure_url`),
  ]);
  const byNumber = new Map(assets.map((a) => [a.equipment_number, a]));
  const sourceEtag = logged.length > 0 ? photoEtag(deps, sourceUrl) : Promise.resolve(null);

  /**
   * Foto yang sama persis tidak ditambahkan lagi: klien mengulang permintaan yang balasannya hilang, dan laporan bisa dikirim dua kali.
   * Bila tidak bisa diperiksa, foto tetap ditambahkan: foto kembar bisa dihapus, foto yang tidak masuk tidak ketahuan.
   */
  const hasSamePhoto = async (photos: readonly LoggedPhoto[]): Promise<boolean> => {
    if (photos.length === 0) return false;
    const [source, ...existing] = await Promise.all([sourceEtag, ...photos.map((p) => photoEtag(deps, p.secure_url))]);
    return source !== null && existing.includes(source);
  };

  const copyOne = async (equipmentNumber: string): Promise<CopyItem> => {
    const row = byNumber.get(equipmentNumber);
    const reason = rejectReason(row, period);
    if (!row || reason) return { equipmentNumber, status: 'failed', error: reason ?? '' };
    const photos = logged.filter((p) => p.equipment_number === equipmentNumber);
    if (await hasSamePhoto(photos)) return { equipmentNumber, status: 'skipped', reason: 'same' };
    const photoIndex = nextFreePhotoIndex(photos.map((p) => Number(p.photo_index)));
    if (photoIndex === null) return { equipmentNumber, status: 'skipped', reason: 'full' };
    try {
      const publicId = buildPublicId(period, row.asset_type, equipmentNumber, key, photoIndex);
      const assetFolder = buildFolder(period, row.asset_type);
      const form = new FormData();
      form.append('file', sourceUrl);
      form.append('api_key', cfg.apiKey);
      form.append('timestamp', String(timestamp));
      form.append('signature', signCloudinaryParams({ asset_folder: assetFolder, invalidate: true, overwrite: true, public_id: publicId, timestamp }, cfg.apiSecret));
      form.append('public_id', publicId);
      form.append('asset_folder', assetFolder);
      form.append('overwrite', 'true');
      form.append('invalidate', 'true');
      const res = await callUpstream(deps, `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: 'POST', body: form }, 'Cloudinary');
      const resource = res.ok ? ((await res.json().catch(() => null)) as CloudinaryResource | null) : null;
      if (!resource || typeof resource.version !== 'number') {
        throw new PreventiveServerError('upstream', 'Cloudinary tidak dapat menyalin foto. Coba lagi.');
      }
      const version = resource.version;
      const secureUrl = verifyResource(resource, { publicId, assetFolder, version, nowSeconds: Math.floor(deps.now().getTime() / 1000) });
      await recordPhoto(deps, cfg, { period, equipmentNumber, version, secureUrl, photoIndex });
      return { equipmentNumber, status: 'saved', photoIndex, version, secureUrl };
    } catch (e) {
      return { equipmentNumber, status: 'failed', error: e instanceof PreventiveServerError ? e.message : 'Foto gagal disalin.' };
    }
  };

  return { periodKey: key, results: await Promise.all(equipmentNumbers.map(copyOne)) };
};
