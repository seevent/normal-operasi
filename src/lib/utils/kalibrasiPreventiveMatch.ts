// src/lib/utils/kalibrasiPreventiveMatch.ts
// Mencocokkan peralatan pada form Kalibrasi (jenis + lokasi + titik dari penempatan_peralatan) dengan aset
// PRIMA di tab Preventive (prima_assets), agar foto kalibrasi bisa dicatat sebagai foto Preventive MONTHLY.
//
// Aturan sengaja ketat: hanya tempat dan nomor yang sama yang dicocokkan. Beda penamaan yang belum terbukti
// sama (mis. "Lift D" vs "Lift Barang D", "Redline Arrival F 1" vs "Red Lane No.1 Arr F") TIDAK ditebak;
// dilaporkan sebagai "tidak cocok" agar pengguna tahu fotonya tidak masuk ke aset mana pun.
// Modul murni agar bisa diuji langsung.

import { periodKey, WIB_OFFSET_HOURS } from './preventivePeriod.ts';

/** Jenis peralatan Kalibrasi -> tipe aset PRIMA. Jenis lain (Extension Conveyor, dst.) tidak ada di Preventive. */
export const KALIBRASI_JENIS_TO_ASSET_TYPES: Record<string, readonly string[]> = {
  'X-Ray': ['X-RAY KABIN', 'X-RAY BAGASI'],
  WTMD: ['WALK THROUGH METAL DETECTOR'],
  HHMD: ['HANDHELD METAL DETECTOR'],
  'Body Scanner': ['BODY SCANNER'],
  ETD: ['ETD DESKTOP'],
  'Access Control': ['ACCESS CONTROL SYSTEM'],
};

/** Awalan nama aset PRIMA per tipe; sisa nama adalah tempat (+ nomor). */
const NAME_PREFIX: Record<string, RegExp> = {
  'X-RAY KABIN': /^X-Ray\s+Kabin\s+/i,
  'X-RAY BAGASI': /^X-Ray\s+Bagasi\s+/i,
  'WALK THROUGH METAL DETECTOR': /^Walk\s+Through\s+Metal\s+Detector\s+/i,
  'HANDHELD METAL DETECTOR': /^Handheld\s+Metal\s+Detector\s+/i,
  'BODY SCANNER': /^Body\s+Scanner\s+/i,
  'ETD DESKTOP': /^ETD\s+Desktop\s+/i,
  'ACCESS CONTROL SYSTEM': /^Access\s+Control\s+System\s+(?:Pintu\s+)?/i,
};

/** Model "Semua X-Ray" dsb. berarti tidak memilih model tertentu. Kunci = nama field model di entri Kalibrasi. */
const MODEL_FIELD: Record<string, string> = {
  'X-Ray': 'xrayModel',
  WTMD: 'wtmdModel',
  HHMD: 'hhmdModel',
  'Body Scanner': 'bsModel',
  ETD: 'etdModel',
};

export interface MatchableAsset {
  equipmentNumber: string;
  name: string;
  assetType: string;
}

export interface KalibrasiEntryLike {
  peralatan: string[];
  lokasi1?: string;
  lokasi2?: string;
  acLokasi?: string[];
  [field: string]: unknown;
}

/** Bentuk baris penempatan_peralatan seperti di useMasterDataStore.penempatanData. */
export interface PenempatanLike {
  lokasi?: { nama?: string | null } | null;
  titik_lokasi?: { nomor?: string | null } | null;
  tipe_peralatan?: { nama?: string | null; jenis_peralatan?: { nama?: string | null } | null } | null;
}

export interface UnmatchedItem {
  /** Peralatan + lokasi seperti di form Kalibrasi, misal "Body Scanner PSCP Umrah 5". */
  label: string;
  reason: string;
}

export interface KalibrasiMatch<A extends MatchableAsset = MatchableAsset> {
  assets: A[];
  unmatched: UnmatchedItem[];
}

export const REASON_NOT_IN_PREVENTIVE = 'Jenis peralatan ini tidak ada di tab Preventive';
export const REASON_NO_ASSET = 'Tidak ada aset Preventive dengan tempat/nomor yang sama';
export const REASON_NOT_MANAGED = 'Bukan aset yang dikelola, jadi tidak ada di Preventive';
export const REASON_AMBIGUOUS = 'Ada lebih dari satu aset Preventive tanpa nomor di tempat ini';

/**
 * Tempat yang di PRIMA punya beberapa aset bernama sama tanpa nomor (HHMD SSCP 2E dan SSCP 2F, masing-masing dua).
 * Ketetapan pengguna: titik 1 = nomor peralatan (ESE...) terkecil, titik 2 = berikutnya, dst.
 */
const ORDERED_BY_EQUIPMENT_NUMBER = /^SSCP [DEF]$/;

const nthByEquipmentNumber = <T extends { asset: MatchableAsset }>(list: readonly T[], titik: string): T | null => {
  if (!/^\d+$/.test(titik)) return null;
  const sorted = [...list].sort((x, y) => x.asset.equipmentNumber.localeCompare(y.asset.equipmentNumber));
  return sorted[Number(titik) - 1] ?? null;
};

/**
 * Samakan penulisan tempat: huruf besar, "Umroh" -> "Umrah", "PSCP 2D" -> "PSCP D" (PRIMA memakai keduanya untuk
 * tempat yang sama: "X-Ray Kabin PSCP D No.1" dan "Walk Through Metal Detector PSCP 2D No.1"), "Aviobridge" -> "Avio".
 */
export const normalizePlace = (text: string | null | undefined): string =>
  String(text ?? '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\bUMROH\b/g, 'UMRAH')
    .replace(/\b(PSCP|SSCP|TRANSFER DESK) 2([DEF])\b/g, '$1 $2')
    .replace(/\bAVIOBRIDGE\b/g, 'AVIO');

const normalizeNumber = (text: string | null | undefined): string => String(text ?? '').replace(/\s+/g, ' ').trim().toUpperCase();

/** Nama aset tanpa jenisnya, untuk daftar ringkas: "X-Ray Kabin PSCP D No.1" -> "PSCP D No.1". */
export const assetPlaceLabel = (asset: Pick<MatchableAsset, 'name' | 'assetType'>): string => {
  const prefix = NAME_PREFIX[asset.assetType];
  return (prefix ? asset.name.replace(prefix, '') : asset.name).trim();
};

/** Tempat dan nomor dari nama aset PRIMA. nomor null = nama aset tidak memuat nomor. */
export const parseAssetPlace = (asset: Pick<MatchableAsset, 'name' | 'assetType'>): { place: string; number: string | null } => {
  const rest = assetPlaceLabel(asset);
  const patterns =
    asset.assetType === 'ACCESS CONTROL SYSTEM'
      ? // "Avio D1", "BL E7", "Rampout F2", "Arrival F6". "Breakdown E1" dan "Lift Difable D" adalah nama tempat utuh.
        [/^((?:Avio|BL|Rampout|Arrival)\s+[DEF])(\d+)$/i]
      : [/^(.*?)\s+No\.?\s*(\d+)$/i, /^(.*?)\s+(\d+\.\d+)$/, /^(.*?)\s+(Belt\s+\d+)$/i];
  for (const re of patterns) {
    const m = rest.match(re);
    if (m) return { place: normalizePlace(m[1]), number: normalizeNumber(m[2]) };
  }
  return { place: normalizePlace(rest), number: null };
};

/**
 * Pasangan yang namanya berbeda di Kalibrasi dan PRIMA tetapi alat fisiknya sama (ketetapan pengguna).
 * `place`/`map` memakai penulisan yang sudah dinormalkan (normalizePlace).
 */
interface AliasRule {
  jenis: string;
  /** Lokasi di form Kalibrasi (sudah dinormalkan). */
  lokasi: string;
  /** Tempat di PRIMA. */
  place: string;
  /** Hanya titik-titik ini yang dipetakan; kosong = semua titik di lokasi itu. */
  titik?: readonly string[];
  /** titik Kalibrasi -> nomor di PRIMA; titik yang tidak ada di sini memakai nomor yang sama. */
  map?: Readonly<Record<string, string>>;
  /** PRIMA tidak memakai nomor untuk aset ini (satu aset per tempat). */
  noNumber?: boolean;
  /** Nomor lama di PRIMA, dipakai hanya bila nomor yang sama (titik) belum ada; untuk masa peralihan ganti nama aset. */
  legacyMap?: Readonly<Record<string, string>>;
}

const ALIAS_RULES: readonly AliasRule[] = [
  // HBSCP 2.7 / 2.8 di Kalibrasi = "HBSCP Umrah 2.7 / 2.8" di PRIMA.
  { jenis: 'X-Ray', lokasi: 'HBSCP', place: 'HBSCP UMRAH', titik: ['2.7', '2.8'] },
  // "Arrival Hall F" = "X-Ray Kabin Arrival F".
  { jenis: 'X-Ray', lokasi: 'ARRIVAL HALL F', place: 'ARRIVAL F', noNumber: true },
  // Hanya Redline F titik 1 (= Red Lane No.1 Arr F) dan Redline Umrah titik 2 (= Red Lane No.2 Arr Umroh) yang aset Preventive.
  { jenis: 'X-Ray', lokasi: 'REDLINE ARRIVAL F', place: 'RED LANE NO.1 ARR F', titik: ['1'], noNumber: true },
  { jenis: 'X-Ray', lokasi: 'REDLINE ARRIVAL UMRAH', place: 'RED LANE NO.2 ARR UMRAH', titik: ['2'], noNumber: true },
  // X-Ray Conveyor Belt 15 / 16 = "Breakdown Umrah Belt 15 / 16" (belt 11-14 tidak punya aset Preventive).
  { jenis: 'X-Ray', lokasi: 'X-RAY CONVEYOR BELT', place: 'BREAKDOWN UMRAH', titik: ['15', '16'], map: { '15': 'BELT 15', '16': 'BELT 16' } },
  // Body Scanner PSCP Umrah titik 5 / 7 = No.5 / No.7, sama dengan OPTIMA. Aset ini dulu bernama No.4 / No.6
  // (ganti nama: migrasi 20261207150000); selama nama lama masih ada, titik 5 / 7 tetap jatuh ke aset yang sama.
  { jenis: 'Body Scanner', lokasi: 'PSCP UMRAH', place: 'PSCP UMRAH', titik: ['5', '7'], legacyMap: { '5': '4', '7': '6' } },
];

/**
 * Titik yang dikalibrasi tetapi sengaja bukan aset Preventive (ketetapan pengguna: bukan milik pengelola aset ini):
 * Redline Arrival F titik 2 dan Redline Arrival Umrah titik 1.
 */
const NOT_MANAGED: ReadonlyArray<{ jenis: string; lokasi: string; titik: string }> = [
  { jenis: 'X-Ray', lokasi: 'REDLINE ARRIVAL F', titik: '2' },
  { jenis: 'X-Ray', lokasi: 'REDLINE ARRIVAL UMRAH', titik: '1' },
];

/** Access Control: lokasi Kalibrasi -> tempat PRIMA. */
const AC_PLACE_ALIAS: Readonly<Record<string, string>> = {
  'LIFT D': 'LIFT BARANG D',
  'LIFT F': 'LIFT BARANG F',
  'RUANG MONITORING E1': 'RUANG MONITORING',
};

/** Tempat + nomor aset PRIMA untuk lokasi dan titik di form Kalibrasi. number null = tanpa nomor. */
const resolveTarget = (jenis: string, lokasi: string, titik: string): { place: string; number: string | null; legacyNumber: string | null } => {
  const place = normalizePlace(lokasi);
  const rule = ALIAS_RULES.find((r) => r.jenis === jenis && r.lokasi === place && (!r.titik || r.titik.includes(titik)));
  if (!rule) return { place, number: titik, legacyNumber: null };
  return { place: rule.place, number: rule.noNumber ? null : (rule.map?.[titik] ?? titik), legacyNumber: rule.legacyMap?.[titik] ?? null };
};

/** Semua tempat PRIMA untuk "semua titik" di satu lokasi: tempat itu sendiri ditambah tempat alias-nya. */
const placesForAllTitik = (jenis: string, lokasi: string): string[] => {
  const place = normalizePlace(lokasi);
  return [place, ...ALIAS_RULES.filter((r) => r.jenis === jenis && r.lokasi === place).map((r) => r.place)];
};

const isSpecificModel = (model: unknown): model is string =>
  typeof model === 'string' && model.trim() !== '' && !model.startsWith('Semua ');

/**
 * Titik yang dikalibrasi untuk satu jenis. null = semua titik di lokasi itu (titik tidak diisi dan model "Semua ...").
 * Bila titik kosong tetapi model tertentu dipilih, titik diambil dari penempatan model tersebut di lokasi itu.
 */
const titikFor = (jenis: string, entry: KalibrasiEntryLike, penempatan: readonly PenempatanLike[]): string[] | null => {
  const titik = normalizeNumber(entry.lokasi2);
  if (titik && titik !== '-') return [titik];
  const model = entry[MODEL_FIELD[jenis] ?? ''];
  if (!isSpecificModel(model)) return null;
  const place = normalizePlace(entry.lokasi1);
  const found = new Set<string>();
  for (const p of penempatan) {
    if (normalizePlace(p.lokasi?.nama) !== place) continue;
    if ((p.tipe_peralatan?.jenis_peralatan?.nama ?? '').toUpperCase() !== jenis.toUpperCase()) continue;
    if ((p.tipe_peralatan?.nama ?? '') !== model) continue;
    const nomor = normalizeNumber(p.titik_lokasi?.nomor);
    if (!nomor || nomor === '-') return null;
    found.add(nomor);
  }
  return found.size > 0 ? [...found] : null;
};

const labelOf = (...parts: Array<string | undefined>): string => parts.map((p) => (p ?? '').trim()).filter(Boolean).join(' ');

/**
 * Aset Preventive yang dikalibrasi menurut entri-entri form Kalibrasi, tanpa duplikat, dalam urutan entri.
 * `assets` sebaiknya sudah disaring ke aset yang terjadwal Monthly dan tidak di gudang.
 */
export const matchKalibrasiToPreventive = <A extends MatchableAsset>(
  entries: readonly KalibrasiEntryLike[],
  assets: readonly A[],
  penempatan: readonly PenempatanLike[] = [],
): KalibrasiMatch<A> => {
  const parsed = assets.map((asset) => ({ asset, ...parseAssetPlace(asset) }));
  const picked = new Map<string, A>();
  const unmatched: UnmatchedItem[] = [];
  const seenUnmatched = new Set<string>();
  const miss = (label: string, reason: string) => {
    if (seenUnmatched.has(label)) return;
    seenUnmatched.add(label);
    unmatched.push({ label, reason });
  };
  const take = (list: Array<{ asset: A }>) => list.forEach(({ asset }) => picked.set(asset.equipmentNumber, asset));

  for (const entry of entries) {
    for (const jenis of entry.peralatan ?? []) {
      const types = KALIBRASI_JENIS_TO_ASSET_TYPES[jenis];
      const ofJenis = types ? parsed.filter((p) => types.includes(p.asset.assetType)) : [];

      if (jenis === 'Access Control') {
        for (const loc of entry.acLokasi ?? []) {
          const place = normalizePlace(loc);
          const target = AC_PLACE_ALIAS[place] ?? place;
          const here = ofJenis.filter((p) => p.place === target);
          if (here.length > 0) take(here);
          else miss(labelOf(jenis, loc), REASON_NO_ASSET);
        }
        continue;
      }

      if (!types) {
        miss(labelOf(jenis, entry.lokasi1, entry.lokasi2), REASON_NOT_IN_PREVENTIVE);
        continue;
      }

      const titikList = titikFor(jenis, entry, penempatan);
      if (titikList === null) {
        const places = placesForAllTitik(jenis, entry.lokasi1 ?? '');
        const all = ofJenis.filter((p) => places.includes(p.place));
        if (all.length > 0) take(all);
        else miss(labelOf(jenis, entry.lokasi1), REASON_NO_ASSET);
        continue;
      }
      for (const titik of titikList) {
        const place = normalizePlace(entry.lokasi1);
        if (NOT_MANAGED.some((n) => n.jenis === jenis && n.lokasi === place && n.titik === titik)) {
          miss(labelOf(jenis, entry.lokasi1, titik), REASON_NOT_MANAGED);
          continue;
        }
        const target = resolveTarget(jenis, entry.lokasi1 ?? '', titik);
        const here = ofJenis.filter((p) => p.place === target.place);
        let exact = target.number === null ? [] : here.filter((p) => p.number === target.number);
        if (exact.length === 0 && target.legacyNumber) exact = here.filter((p) => p.number === target.legacyNumber);
        if (exact.length > 0) {
          take(exact);
        } else if (here.length === 1 && here[0].number === null) {
          // Satu-satunya aset jenis ini di tempat itu dan PRIMA tidak memberi nomor (mis. "ETD Desktop PSCP 2D").
          take(here);
        } else {
          const ambiguous = here.length > 1 && here.every((p) => p.number === null);
          const byOrder = ambiguous && ORDERED_BY_EQUIPMENT_NUMBER.test(normalizePlace(entry.lokasi1)) ? nthByEquipmentNumber(here, titik) : null;
          if (byOrder) take([byOrder]);
          else miss(labelOf(jenis, entry.lokasi1, titik), ambiguous ? REASON_AMBIGUOUS : REASON_NO_ASSET);
        }
      }
    }
  }

  return { assets: [...picked.values()], unmatched };
};

/**
 * Kunci periode MONTHLY untuk waktu kalibrasi (tanggal 'YYYY-MM-DD' + jam 'HH:MM' WIB).
 * Periode Monthly berganti tanggal 1 pukul 07.00 WIB, jadi kalibrasi tanggal 1 pukul 06.00 masih masuk bulan sebelumnya.
 * null bila tanggal/jam tidak valid.
 */
export const kalibrasiMonthlyKey = (tanggal: string, jam: string): string | null => {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(tanggal ?? '').trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(jam ?? '').trim());
  if (!d || !t) return null;
  const ms = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]) - WIB_OFFSET_HOURS, Number(t[2]));
  if (Number.isNaN(ms)) return null;
  return periodKey('MONTHLY', new Date(ms));
};
