// src/lib/utils/unitHistoryMatch.ts
// Riwayat satu unit dari laporan_operasional (Perbaikan, Kegiatan, Kalibrasi). Laporan belum punya
// kolom unit, jadi dicocokkan dari teks Lokasi + Peralatan dengan aturan ketat: yang tidak cocok pasti
// tidak ditebak (sama dengan kalibrasiPreventiveMatch.ts). Juga pembaca parameter Kalibrasi X-Ray
// dari teks uraian. Fungsi murni, tanpa store/jaringan, supaya bisa diuji langsung di Node.

import { normalizeLokasi } from './lokasiFormat.ts';

export const RIWAYAT_JENIS = ['Perbaikan', 'Kegiatan', 'Kalibrasi'] as const;
export type RiwayatJenis = (typeof RIWAYAT_JENIS)[number];

export interface LaporanRow {
  id: string;
  tanggal: string;
  shift?: string | null;
  jenis: string;
  waktu?: string | null;
  lokasi?: string | null;
  peralatan?: string | null;
  kategori_maintenance?: string | null;
  uraian?: string | null;
  tindak_lanjut?: string | null;
  status?: string | null;
  teknisi?: string | null;
  foto_urls?: string[] | null;
  created_at?: string | null;
}

/** Bagian unit yang dipakai untuk mencocokkan. */
export interface UnitKey {
  lokasiLabel: string;
  jenis: string;
  tipe: string;
}

const clean = (v: unknown) => String(v ?? '').trim();
const lokasiKey = (s: string) => normalizeLokasi(s).toLowerCase().replace(/\s+/g, ' ');
/** "X-Ray", "Xray", "X-ray" → "xray"; "Mirroring X-Ray" → "mirroringxray" (tetap beda). */
const namaKey = (s: string) => clean(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Lokasi laporan dipecah per koma lalu dirapikan ("PSCP F No.1" → "pscp f 1"). Bagian bergabung
 * dengan "&" ("HBSCP 2.4 & 2.5") tidak diuraikan, karena artinya tidak pasti.
 */
export const lokasiParts = (lokasi?: string | null): string[] =>
  clean(lokasi)
    .split(',')
    .map(lokasiKey)
    .filter(Boolean);

/** Peralatan laporan dipecah per "," dan "&" ("X-Ray, WTMD & HHMD" → xray, wtmd, hhmd). */
export const peralatanParts = (peralatan?: string | null): string[] =>
  clean(peralatan)
    .split(/[,&]/)
    .map(namaKey)
    .filter(Boolean);

/**
 * Laporan masuk riwayat unit bila salah satu lokasinya sama persis dengan lokasi-titik unit
 * DAN salah satu peralatannya sama dengan jenis atau tipe unit. "PSCP D" (tanpa titik) tidak
 * cocok ke "PSCP D 1"; "X-Ray Rapiscan" (tipe tidak lengkap) tidak cocok ke "X-Ray Rapiscan 620DV".
 */
export const reportMatchesUnit = (row: Pick<LaporanRow, 'lokasi' | 'peralatan'>, unit: UnitKey): boolean => {
  const target = lokasiKey(unit.lokasiLabel);
  if (!target || !lokasiParts(row.lokasi).includes(target)) return false;
  const names = new Set([namaKey(unit.jenis), namaKey(unit.tipe)].filter(Boolean));
  return peralatanParts(row.peralatan).some(p => names.has(p));
};

const isRiwayatJenis = (j: string): j is RiwayatJenis => (RIWAYAT_JENIS as readonly string[]).includes(j);

const sortKey = (r: LaporanRow) => `${clean(r.tanggal)} ${clean(r.waktu)} ${clean(r.created_at)}`;

/** Riwayat unit, terbaru dulu. Hanya Perbaikan, Kegiatan, Kalibrasi. */
export const unitHistory = (rows: LaporanRow[], unit: UnitKey): LaporanRow[] =>
  rows
    .filter(r => isRiwayatJenis(clean(r.jenis)) && reportMatchesUnit(r, unit))
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));

/**
 * Riwayat semua unit sekaligus (hasil sama dengan `unitHistory` per unit): lokasi & peralatan tiap
 * laporan dipecah sekali saja, lalu dicocokkan lewat indeks lokasi-titik.
 */
export const historyIndex = <U extends UnitKey & { unitId: string }>(rows: LaporanRow[], units: U[]): Map<string, LaporanRow[]> => {
  const byLokasi = new Map<string, U[]>();
  for (const u of units) {
    const k = lokasiKey(u.lokasiLabel);
    if (k) byLokasi.set(k, [...(byLokasi.get(k) || []), u]);
  }
  const out = new Map<string, LaporanRow[]>(units.map(u => [u.unitId, []]));
  for (const r of rows) {
    if (!isRiwayatJenis(clean(r.jenis))) continue;
    const per = new Set(peralatanParts(r.peralatan));
    if (per.size === 0) continue;
    const hit = new Set<string>();
    for (const lk of lokasiParts(r.lokasi)) {
      for (const u of byLokasi.get(lk) || []) {
        if (!hit.has(u.unitId) && (per.has(namaKey(u.jenis)) || per.has(namaKey(u.tipe)))) {
          hit.add(u.unitId);
          out.get(u.unitId)!.push(r);
        }
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  return out;
};

export type HistoryCounts = Record<RiwayatJenis, number> & { total: number; terakhir: string | null };

export const countHistory = (history: LaporanRow[]): HistoryCounts => {
  const out: HistoryCounts = { Perbaikan: 0, Kegiatan: 0, Kalibrasi: 0, total: 0, terakhir: null };
  for (const r of history) {
    const j = clean(r.jenis);
    if (!isRiwayatJenis(j)) continue;
    out[j] += 1;
    out.total += 1;
    if (!out.terakhir || clean(r.tanggal) > out.terakhir) out.terakhir = clean(r.tanggal);
  }
  return out;
};

/**
 * Jumlah laporan lain dengan jenis, tanggal, waktu, dan uraian yang sama (laporan kembar).
 * Hanya penanda; tidak ada yang disembunyikan.
 */
export const similarCounts = (history: LaporanRow[]): Map<string, number> => {
  const key = (r: LaporanRow) => [r.jenis, r.tanggal, r.waktu, r.uraian].map(clean).join('|');
  const groups = new Map<string, string[]>();
  for (const r of history) {
    const k = key(r);
    groups.set(k, [...(groups.get(k) || []), r.id]);
  }
  const out = new Map<string, number>();
  for (const ids of groups.values()) if (ids.length > 1) for (const id of ids) out.set(id, ids.length);
  return out;
};

/** "2026-12" dari tanggal laporan, untuk pengelompokan per bulan. */
export const bulanKey = (tanggal?: string | null): string => clean(tanggal).slice(0, 7);

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const formatBulan = (key: string): string => {
  const [y, m] = key.split('-').map(Number);
  return y && m >= 1 && m <= 12 ? `${BULAN[m - 1]} ${y}` : key || '-';
};

/**
 * Blok catatan Kalibrasi untuk satu unit: blok (dipisah baris kosong) yang baris pertamanya sama
 * dengan nama tipe unit, mis. "X-Ray Rapiscan 620DV". null bila tidak ada blok yang cocok.
 */
export const kalibrasiBlock = (uraian: string | null | undefined, tipe: string): string | null => {
  const target = namaKey(tipe);
  if (!target) return null;
  const blocks = clean(uraian).replace(/\r/g, '').split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b
      .split('\n')
      .map(l => l.trim())
      .filter(l => l && !/^catatan\s*:?$/i.test(l));
    if (lines.length > 0 && namaKey(lines[0]) === target) return lines.join('\n');
  }
  return null;
};

export interface XRayParams {
  kvV: number | null;
  kvH: number | null;
  maV: number | null;
  maH: number | null;
  onV: number | null;
  onH: number | null;
}

const num = (s?: string): number | null => {
  const m = clean(s).match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0].replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

const pair = (text: string, label: string): [number | null, number | null] => {
  const m = text.match(new RegExp(`${label}\\s+Vertikal\\s*/\\s*Horizontal\\s*:\\s*([^/\\n]*)/([^\\n]*)`, 'i'));
  return m ? [num(m[1]), num(m[2])] : [null, null];
};

/** Nilai kV, mA, Ontime dari blok X-Ray; null bila tidak ada satu pun angka. */
export const parseXRayParams = (block: string | null | undefined): XRayParams | null => {
  const text = clean(block);
  if (!text) return null;
  const [kvV, kvH] = pair(text, 'kV');
  const [maV, maH] = pair(text, 'mA');
  const [onV, onH] = pair(text, 'Ontime');
  const p = { kvV, kvH, maV, maH, onV, onH };
  return Object.values(p).some(v => v !== null) ? p : null;
};

export interface KalibrasiParamRow {
  id: string;
  tanggal: string;
  params: XRayParams;
  /** Sel yang ditandai: kV/mA berubah, atau Ontime turun, dibanding kalibrasi sebelumnya. */
  tanda: Partial<Record<keyof XRayParams, boolean>>;
}

/** Tabel parameter X-Ray per kalibrasi, lama → baru. Aplikasi tidak menilai normal/tidak normal. */
export const kalibrasiParamTable = (history: LaporanRow[], tipe: string): KalibrasiParamRow[] => {
  const rows = history
    .filter(r => clean(r.jenis) === 'Kalibrasi')
    .map(r => ({ r, params: parseXRayParams(kalibrasiBlock(r.uraian, tipe)) }))
    .filter((x): x is { r: LaporanRow; params: XRayParams } => x.params !== null)
    .sort((a, b) => sortKey(a.r).localeCompare(sortKey(b.r)));
  return rows.map(({ r, params }, i) => {
    const prev = i > 0 ? rows[i - 1].params : null;
    const tanda: KalibrasiParamRow['tanda'] = {};
    if (prev) {
      for (const k of ['kvV', 'kvH', 'maV', 'maH'] as const) {
        if (params[k] !== null && prev[k] !== null && params[k] !== prev[k]) tanda[k] = true;
      }
      for (const k of ['onV', 'onH'] as const) {
        if (params[k] !== null && prev[k] !== null && (params[k] as number) < (prev[k] as number)) tanda[k] = true;
      }
    }
    return { id: r.id, tanggal: clean(r.tanggal), params, tanda };
  });
};
