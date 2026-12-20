// src/lib/utils/peralatanUnit.ts
// Fungsi murni tab Peralatan: daftar unit milik API dari data penempatan, pengelompokan per lokasi
// dan titik, ringkasan, dan pencarian. Tanpa akses store/jaringan supaya bisa diuji langsung di Node.

import { formatLokasi } from './lokasiFormat.ts';

export interface PeralatanUnit {
  unitId: string;
  jenis: string;
  tipe: string;
  varian: string;
  lokasi: string;
  titik: string;
  /** "PSCP F 1" */
  lokasiLabel: string;
  sn: string;
  /** Kosong dianggap API (sama dengan tampilan Data dan tab Generator). */
  milik: string;
  status: string;
  noSertifikasi: string;
  tahunInstalasi: string;
  ampere: string;
  kodeSumber: string;
  catatan: string;
  fotoUrl: string;
  /** Foto label S/N unit (opsional, diisi untuk X-Ray). */
  fotoSnUrl: string;
}

const clean = (v: unknown) => String(v ?? '').trim();

const titikNum = (t: string) => {
  const n = parseFloat(t.replace(/[^0-9.]/g, ''));
  return Number.isNaN(n) ? Number.POSITIVE_INFINITY : n;
};

export const compareTitik = (a: string, b: string) => titikNum(a) - titikNum(b) || a.localeCompare(b, 'id');

const compareUnits = (a: PeralatanUnit, b: PeralatanUnit) =>
  a.lokasi.localeCompare(b.lokasi, 'id') || compareTitik(a.titik, b.titik) || a.jenis.localeCompare(b.jenis, 'id') || a.sn.localeCompare(b.sn);

/**
 * Unit milik API yang terpasang di Penempatan (satu baris per unit). Penempatan tanpa data unit
 * (mis. titik Access Control) tidak ikut, karena milik dan S/N-nya tidak tercatat.
 */
export const buildPeralatanUnits = (penempatanData: any[] | null | undefined): PeralatanUnit[] => {
  const seen = new Set<string>();
  const units: PeralatanUnit[] = [];
  for (const p of penempatanData || []) {
    const u = p?.unit_peralatan;
    const unitId = clean(u?.id ?? p?.id_unit);
    if (!u || !unitId || seen.has(unitId)) continue;
    const milik = clean(u.milik) || 'API';
    if (milik.toUpperCase() !== 'API') continue;
    seen.add(unitId);
    const lokasi = clean(p?.lokasi?.nama);
    const titik = clean(p?.titik_lokasi?.nomor);
    units.push({
      unitId,
      jenis: clean(p?.tipe_peralatan?.jenis_peralatan?.nama),
      tipe: clean(p?.tipe_peralatan?.nama),
      varian: clean(p?.tipe_peralatan?.varian),
      lokasi,
      titik,
      lokasiLabel: formatLokasi(lokasi, titik),
      sn: clean(u.serial_number),
      milik,
      status: clean(u.status),
      noSertifikasi: clean(u.no_sertifikasi),
      tahunInstalasi: clean(u.tahun_instalasi),
      ampere: clean(u.ampere),
      kodeSumber: clean(u.kode_sumber),
      catatan: clean(u.catatan),
      fotoUrl: clean(u.foto_url),
      fotoSnUrl: clean(u.foto_sn_url),
    });
  }
  return units.sort(compareUnits);
};

/** Jumlah penempatan aktif tanpa data unit (ditampilkan sebagai catatan, bukan sebagai unit). */
export const countPlacementsWithoutUnit = (penempatanData: any[] | null | undefined): number =>
  (penempatanData || []).filter(p => !clean(p?.unit_peralatan?.id ?? p?.id_unit)).length;

export interface LokasiGroup {
  lokasi: string;
  units: PeralatanUnit[];
  titik: Array<{ titik: string; units: PeralatanUnit[] }>;
}

/** Kelompok per lokasi (abjad) lalu per titik (angka), mengikuti urutan `units`. */
export const groupByLokasi = (units: PeralatanUnit[]): LokasiGroup[] => {
  const map = new Map<string, LokasiGroup>();
  for (const u of units) {
    let g = map.get(u.lokasi);
    if (!g) map.set(u.lokasi, (g = { lokasi: u.lokasi, units: [], titik: [] }));
    g.units.push(u);
    let t = g.titik.find(x => x.titik === u.titik);
    if (!t) g.titik.push((t = { titik: u.titik, units: [] }));
    t.units.push(u);
  }
  const groups = [...map.values()].sort((a, b) => a.lokasi.localeCompare(b.lokasi, 'id'));
  for (const g of groups) g.titik.sort((a, b) => compareTitik(a.titik, b.titik));
  return groups;
};

/** Jumlah unit per jenis, terbanyak dulu. */
export const countByJenis = (units: PeralatanUnit[]): Array<{ jenis: string; count: number }> => {
  const map = new Map<string, number>();
  for (const u of units) map.set(u.jenis, (map.get(u.jenis) || 0) + 1);
  return [...map.entries()].map(([jenis, count]) => ({ jenis, count })).sort((a, b) => b.count - a.count || a.jenis.localeCompare(b.jenis, 'id'));
};

/** Cari di lokasi-titik, jenis, tipe, S/N, no. sertifikasi, kode sumber. Semua kata harus cocok. */
export const unitMatchesQuery = (unit: PeralatanUnit, query?: string | null): boolean => {
  const q = clean(query).toLowerCase();
  if (!q) return true;
  const hay = [unit.lokasiLabel, unit.jenis, unit.tipe, unit.varian, unit.sn, unit.noSertifikasi, unit.kodeSumber].join(' ').toLowerCase();
  // Kata pendek (1–2 huruf, mis. "f" pada "pscp f 1") harus cocok di awal kata, sama dengan tab Generator.
  const tokens = hay.split(/[\s\-/·,()]+/).filter(Boolean);
  return q.split(/\s+/).every(part => (part.length >= 3 ? hay.includes(part) : tokens.some(t => t.startsWith(part))));
};

/** Umur dalam tahun dari tahun instalasi; null bila tahun tidak terbaca. */
export const umurTahun = (tahunInstalasi: string | number | null | undefined, now: Date): number | null => {
  const y = parseInt(clean(tahunInstalasi), 10);
  if (!Number.isFinite(y) || y < 1900 || y > now.getFullYear()) return null;
  return now.getFullYear() - y;
};
