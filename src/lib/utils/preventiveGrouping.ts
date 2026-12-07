// src/lib/utils/preventiveGrouping.ts
// Pengelompokan, pencarian, dan filter daftar aset tab Preventive:
//   - Group asset (data di preventive_groups, dikelola di tab Data; bawaan: Access Control System Terminal D/E/F,
//     Breakdown & Lift) -> aset (groupAssetsByGroupAsset); aset tanpa group tetap tipe aset -> lokasi -> aset (groupAssets).
//   - Peralatan pemeriksaan (X-Ray, WTMD, ETD, HHMD, Body Scanner): tempat -> aset, diurutkan per line (groupAssetsByPlace).
//   - Aset di gudang (location_override = 'Gudang'): tidak dihitung preventif, tampil di area tersendiri (groupWarehouse).
// Modul murni agar bisa diuji langsung.

import { PERIOD_CODE, PREVENTIVE_ASSET_TYPES } from '../data/preventiveTypes.ts';
import type { PreventiveAssetType, PreventivePeriod } from '../data/preventiveTypes.ts';
import type { PreventiveGroup } from './preventiveGroups.ts';

export const UNMAPPED_LOCATION = 'Lokasi belum terpetakan';

export type RowStatus = 'idle' | 'uploading' | 'saved' | 'failed';
export type StatusFilter = 'all' | 'belum' | 'gagal' | 'tersimpan';

export interface PreventiveAsset {
  equipmentNumber: string;
  name: string;
  assetType: string;
  locationGroup: string;
  locationOverride?: string | null;
  /** Kode periode terjadwal di PRIMA, misal ['D','W','M','3M']. */
  periods: string[];
  active: boolean;
  /** Waktu baris ini terakhir disalin dari PRIMA (prima_assets.synced_at). */
  syncedAt?: string | null;
  /** Group asset (preventive_groups.id) tempat aset ini menjadi anggota; null = tidak masuk group mana pun. */
  groupId?: string | null;
}

export interface LocationGroup {
  location: string;
  /** Jumlah aset lokasi ini pada periode terpilih (tidak terpengaruh pencarian/filter). */
  total: number;
  saved: number;
  /** Aset yang lolos pencarian dan filter. */
  assets: PreventiveAsset[];
}

export interface TypeGroup {
  assetType: string;
  total: number;
  saved: number;
  locations: LocationGroup[];
}

export interface GroupOptions {
  query: string;
  filter: StatusFilter;
}

const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

export const effectiveLocation = (asset: Pick<PreventiveAsset, 'locationGroup' | 'locationOverride'>): string =>
  asset.locationOverride?.trim() || asset.locationGroup;

/** Aset aktif yang terjadwal pada periode ini di PRIMA (termasuk yang di gudang). */
export const assetsForPeriod = (assets: PreventiveAsset[], period: PreventivePeriod): PreventiveAsset[] =>
  assets.filter((a) => a.active && a.periods.includes(PERIOD_CODE[period]));

/** Lokasi untuk peralatan yang disimpan, bukan dioperasikan. Diisi lewat prima_assets.location_override. */
export const WAREHOUSE_LOCATION = 'Gudang';

export const isInWarehouse = (asset: Pick<PreventiveAsset, 'locationGroup' | 'locationOverride'>): boolean =>
  effectiveLocation(asset).trim().toLowerCase() === WAREHOUSE_LOCATION.toLowerCase();

/** Aset yang dihitung untuk preventif pada periode ini: terjadwal dan tidak berada di gudang. */
export const countedAssetsForPeriod = (assets: PreventiveAsset[], period: PreventivePeriod): PreventiveAsset[] =>
  assetsForPeriod(assets, period).filter((a) => !isInWarehouse(a));

const matchesQuery = (asset: PreventiveAsset, q: string): boolean =>
  asset.equipmentNumber.toLowerCase().includes(q) ||
  asset.name.toLowerCase().includes(q) ||
  effectiveLocation(asset).toLowerCase().includes(q);

const matchesFilter = (status: RowStatus, filter: StatusFilter): boolean => {
  if (filter === 'all') return true;
  if (filter === 'belum') return status !== 'saved';
  if (filter === 'gagal') return status === 'failed';
  return status === 'saved';
};

const compareLocation = (a: string, b: string): number => {
  if (a === b) return 0;
  if (a === UNMAPPED_LOCATION) return 1;
  if (b === UNMAPPED_LOCATION) return -1;
  return collator.compare(a, b);
};

const typeRank = (assetType: string): number => {
  const i = (PREVENTIVE_ASSET_TYPES as readonly string[]).indexOf(assetType);
  return i === -1 ? PREVENTIVE_ASSET_TYPES.length : i;
};

export const groupAssets = (
  assets: PreventiveAsset[],
  period: PreventivePeriod,
  statusOf: (asset: PreventiveAsset) => RowStatus,
  options: GroupOptions,
): TypeGroup[] => {
  const q = options.query.trim().toLowerCase();
  const byType = new Map<string, Map<string, { all: PreventiveAsset[]; visible: PreventiveAsset[] }>>();

  for (const asset of countedAssetsForPeriod(assets, period)) {
    const loc = effectiveLocation(asset);
    let locMap = byType.get(asset.assetType);
    if (!locMap) byType.set(asset.assetType, (locMap = new Map()));
    let bucket = locMap.get(loc);
    if (!bucket) locMap.set(loc, (bucket = { all: [], visible: [] }));
    bucket.all.push(asset);
    if ((q === '' || matchesQuery(asset, q)) && matchesFilter(statusOf(asset), options.filter)) {
      bucket.visible.push(asset);
    }
  }

  const groups: TypeGroup[] = [];
  for (const [assetType, locMap] of byType) {
    const locations: LocationGroup[] = [];
    let total = 0;
    let saved = 0;
    for (const [location, bucket] of locMap) {
      const locSaved = bucket.all.filter((a) => statusOf(a) === 'saved').length;
      total += bucket.all.length;
      saved += locSaved;
      if (bucket.visible.length === 0) continue;
      locations.push({
        location,
        total: bucket.all.length,
        saved: locSaved,
        assets: [...bucket.visible].sort((x, y) => collator.compare(x.name, y.name) || x.equipmentNumber.localeCompare(y.equipmentNumber)),
      });
    }
    if (locations.length === 0) continue;
    locations.sort((x, y) => compareLocation(x.location, y.location));
    groups.push({ assetType, total, saved, locations });
  }

  return groups.sort((x, y) => typeRank(x.assetType) - typeRank(y.assetType) || x.assetType.localeCompare(y.assetType));
};

/** Peralatan pemeriksaan yang disusun per tempat, dalam urutan tampil di dalam tempat. */
export const PLACE_ASSET_TYPES = [
  'X-RAY KABIN',
  'X-RAY BAGASI',
  'WALK THROUGH METAL DETECTOR',
  'ETD DESKTOP',
  'HANDHELD METAL DETECTOR',
  'BODY SCANNER',
] as const;

export const isPlaceAssetType = (assetType: string): boolean => (PLACE_ASSET_TYPES as readonly string[]).includes(assetType);

/** Urutan tempat mengikuti alur di lapangan; tempat lain menyusul menurut abjad. */
export const PLACE_ORDER = [
  'PSCP D', 'PSCP E', 'PSCP F', 'PSCP Umrah',
  'SSCP E', 'SSCP F',
  'Transfer Desk D', 'Transfer Desk E',
  'HBSCP', 'HBSCP Umrah',
  'Breakdown Umrah', 'Red Lane', 'Arrival F',
] as const;

const PLACE_PREFIX: Record<string, string> = { pscp: 'PSCP', sscp: 'SSCP', 'transfer desk': 'Transfer Desk' };

/** "PSCP 2D" dan "PSCP D" adalah tempat yang sama; begitu juga 2E/2F, SSCP 2E/2F, Transfer Desk 2D/2E. */
export const canonicalPlace = (location: string): string => {
  const m = location.trim().match(/^(PSCP|SSCP|Transfer\s+Desk)\s+2?\s*([DEF])$/i);
  return m ? `${PLACE_PREFIX[m[1].toLowerCase().replace(/\s+/g, ' ')]} ${m[2].toUpperCase()}` : location.trim();
};

const placeRank = (location: string): number => {
  const i = (PLACE_ORDER as readonly string[]).indexOf(location);
  return i === -1 ? PLACE_ORDER.length : i;
};

const comparePlace = (a: string, b: string): number => {
  if (a === UNMAPPED_LOCATION || b === UNMAPPED_LOCATION) return compareLocation(a, b);
  return placeRank(a) - placeRank(b) || collator.compare(a, b);
};

export interface GroupAssetCard {
  /** Group asset (data di preventive_groups). */
  group: PreventiveGroup;
  /** Nama group asset, mis. "ACCESS CONTROL SYSTEM TERMINAL D". */
  name: string;
  /** Jumlah aset group ini pada periode terpilih (tidak terpengaruh pencarian/filter). */
  total: number;
  saved: number;
  /** Aset yang lolos pencarian dan filter: per line bila group berisi peralatan pemeriksaan, selain itu menurut nomor equipment (urutan di OPTIMA). */
  assets: PreventiveAsset[];
}

/**
 * Aset ini anggota salah satu group yang dikenal. Berlaku untuk semua jenis, termasuk peralatan pemeriksaan
 * (X-Ray, WTMD, dst.) yang di OPTIMA dikelompokkan per group asset (PSCP D, HBSCP 1.1 - 2.3, T2 CUSTOM, ...).
 */
export const isGroupedAsset = (asset: Pick<PreventiveAsset, 'groupId'>, groups: readonly PreventiveGroup[]): boolean =>
  !!asset.groupId && groups.some((g) => g.id === asset.groupId);

/**
 * Aset per group asset (data di preventive_groups), urut menurut sort_order lalu nama. Aset tanpa group, atau dengan
 * group yang tidak dikenal, dilewati dan tetap tampil lewat groupAssets. Group tanpa aset yang lolos
 * pencarian/filter tidak ditampilkan.
 */
export const groupAssetsByGroupAsset = (
  assets: PreventiveAsset[],
  period: PreventivePeriod,
  statusOf: (asset: PreventiveAsset) => RowStatus,
  options: GroupOptions,
  groups: readonly PreventiveGroup[],
): GroupAssetCard[] => {
  const q = options.query.trim().toLowerCase();
  const byGroup = new Map<string, { all: PreventiveAsset[]; visible: PreventiveAsset[] }>();

  for (const asset of countedAssetsForPeriod(assets, period)) {
    if (!isGroupedAsset(asset, groups)) continue;
    const id = asset.groupId as string;
    let bucket = byGroup.get(id);
    if (!bucket) byGroup.set(id, (bucket = { all: [], visible: [] }));
    bucket.all.push(asset);
    if ((q === '' || matchesQuery(asset, q)) && matchesFilter(statusOf(asset), options.filter)) {
      bucket.visible.push(asset);
    }
  }

  const cards: GroupAssetCard[] = [];
  for (const group of [...groups].sort((x, y) => x.sortOrder - y.sortOrder || collator.compare(x.name, y.name))) {
    const bucket = byGroup.get(group.id);
    if (!bucket || bucket.visible.length === 0) continue;
    cards.push({
      group,
      name: group.name,
      total: bucket.all.length,
      saved: bucket.all.filter((a) => statusOf(a) === 'saved').length,
      // Group berisi peralatan pemeriksaan: urut per line seperti kartu tempat. Group Access Control: urut nomor equipment (urutan OPTIMA).
      assets: bucket.all.some((a) => isPlaceAssetType(a.assetType))
        ? [...bucket.visible].sort(compareByLine)
        : [...bucket.visible].sort((x, y) => x.equipmentNumber.localeCompare(y.equipmentNumber)),
    });
  }
  return cards;
};

export interface PlaceGroup {
  location: string;
  /** Jumlah aset tempat ini pada periode terpilih (tidak terpengaruh pencarian/filter). */
  total: number;
  saved: number;
  /** Aset yang lolos pencarian dan filter, berurutan per line (lihat compareByLine). */
  assets: PreventiveAsset[];
}

/**
 * Urutan jenis di dalam satu line: X-Ray, WTMD / Body Scanner, HHMD, ETD.
 * Contoh urutan tampil: X-Ray 1, WTMD 1, HHMD 1, X-Ray 2, Body Scanner 2, HHMD 2, ETD 2.
 */
export const LINE_TYPE_ORDER = [
  'X-RAY KABIN',
  'X-RAY BAGASI',
  'WALK THROUGH METAL DETECTOR',
  'BODY SCANNER',
  'HANDHELD METAL DETECTOR',
  'ETD DESKTOP',
] as const;

const lineTypeRank = (assetType: string): number => {
  const i = (LINE_TYPE_ORDER as readonly string[]).indexOf(assetType);
  return i === -1 ? LINE_TYPE_ORDER.length : i;
};

/**
 * Nomor line dari nama aset di PRIMA, mis. "X-Ray Kabin PSCP D No.2" -> [2],
 * "X-Ray Bagasi HBSCP 2.5" -> [2, 5], "X-Ray Bagasi Breakdown Umrah Belt 15" -> [15].
 * null bila nama tidak memuat nomor (mis. "ETD Desktop PSCP 2D").
 */
export const lineNumber = (name: string): number[] | null => {
  const no = name.match(/\bNo\.?\s*(\d+)/i);
  if (no) return [Number(no[1])];
  const belt = name.match(/\bBelt\s*(\d+)/i);
  if (belt) return [Number(belt[1])];
  const dotted = name.match(/\b(\d+)\.(\d+)\s*$/);
  if (dotted) return [Number(dotted[1]), Number(dotted[2])];
  return null;
};

const compareLineNumber = (a: number[] | null, b: number[] | null): number => {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1; // tanpa nomor di akhir
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

/** Urut per line (nomor kecil dulu), lalu jenis dalam line itu, lalu nama dan nomor equipment. */
export const compareByLine = (x: PreventiveAsset, y: PreventiveAsset): number =>
  compareLineNumber(lineNumber(x.name), lineNumber(y.name)) ||
  lineTypeRank(x.assetType) - lineTypeRank(y.assetType) ||
  collator.compare(x.name, y.name) ||
  x.equipmentNumber.localeCompare(y.equipmentNumber);

/** Peralatan pemeriksaan per tempat, aset diurutkan per line. Access Control System tidak termasuk. */
export const groupAssetsByPlace = (
  assets: PreventiveAsset[],
  period: PreventivePeriod,
  statusOf: (asset: PreventiveAsset) => RowStatus,
  options: GroupOptions,
): PlaceGroup[] => {
  const q = options.query.trim().toLowerCase();
  const byPlace = new Map<string, { all: PreventiveAsset[]; visible: PreventiveAsset[] }>();

  for (const asset of countedAssetsForPeriod(assets, period)) {
    if (!isPlaceAssetType(asset.assetType)) continue;
    const place = canonicalPlace(effectiveLocation(asset));
    let bucket = byPlace.get(place);
    if (!bucket) byPlace.set(place, (bucket = { all: [], visible: [] }));
    bucket.all.push(asset);
    if ((q === '' || matchesQuery(asset, q)) && matchesFilter(statusOf(asset), options.filter)) {
      bucket.visible.push(asset);
    }
  }

  const places: PlaceGroup[] = [];
  for (const [location, bucket] of byPlace) {
    if (bucket.visible.length === 0) continue;
    places.push({
      location,
      total: bucket.all.length,
      saved: bucket.all.filter((a) => statusOf(a) === 'saved').length,
      assets: [...bucket.visible].sort(compareByLine),
    });
  }

  return places.sort((x, y) => comparePlace(x.location, y.location));
};

export interface Summary {
  total: number;
  saved: number;
  failed: number;
  uploading: number;
  pending: number;
}

export const summarize = (
  assets: PreventiveAsset[],
  period: PreventivePeriod,
  statusOf: (asset: PreventiveAsset) => RowStatus,
): Summary => {
  const s: Summary = { total: 0, saved: 0, failed: 0, uploading: 0, pending: 0 };
  for (const asset of countedAssetsForPeriod(assets, period)) {
    s.total += 1;
    const st = statusOf(asset);
    if (st === 'saved') s.saved += 1;
    else if (st === 'failed') s.failed += 1;
    else if (st === 'uploading') s.uploading += 1;
    else s.pending += 1;
  }
  return s;
};

export interface WarehouseTypeSection {
  assetType: string;
  assets: PreventiveAsset[];
}

export interface WarehouseGroup {
  /** Jumlah aset gudang pada periode terpilih (tidak terpengaruh pencarian). */
  total: number;
  /** Aset yang lolos pencarian, per jenis. Kosong bila filter status aktif. */
  types: WarehouseTypeSection[];
}

/**
 * Aset di gudang: tidak dihitung preventif, tetapi tetap ditampilkan agar terlihat di mana peralatan itu.
 * Filter status (Belum/Gagal/Tersimpan) hanya berlaku untuk aset yang dihitung, jadi area gudang ikut tersembunyi.
 */
export const groupWarehouse = (assets: PreventiveAsset[], period: PreventivePeriod, options: GroupOptions): WarehouseGroup => {
  const q = options.query.trim().toLowerCase();
  const stored = assetsForPeriod(assets, period).filter(isInWarehouse);
  const byType = new Map<string, PreventiveAsset[]>();
  if (options.filter === 'all') {
    for (const asset of stored) {
      if (q !== '' && !matchesQuery(asset, q)) continue;
      let list = byType.get(asset.assetType);
      if (!list) byType.set(asset.assetType, (list = []));
      list.push(asset);
    }
  }
  const placeOrder = PLACE_ASSET_TYPES as readonly string[];
  const rank = (t: string) => (placeOrder.includes(t) ? placeOrder.indexOf(t) : placeOrder.length + typeRank(t));
  const types = [...byType]
    .map(([assetType, list]) => ({
      assetType,
      assets: list.sort((x, y) => collator.compare(x.name, y.name) || x.equipmentNumber.localeCompare(y.equipmentNumber)),
    }))
    .sort((x, y) => rank(x.assetType) - rank(y.assetType));
  return { total: stored.length, types };
};

export type { PreventiveAssetType };
