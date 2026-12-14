// src/lib/utils/generatorUnit.ts
// Fungsi murni untuk fitur generator X-Ray: daftar unit X-Ray dari data penempatan, pencocokan unit
// dari Peralatan + Lokasi, dan pembacaan baris generator_unit (aktif, riwayat, dipindah, dipasang kembali).
// Tanpa akses store/jaringan supaya bisa diuji langsung di Node.

import { formatLokasi } from './lokasiFormat.ts';
import { GENERATOR_POSISI, isXRayJenis, type GeneratorPosisi } from './generatorMessage.ts';

export interface XRayUnit {
  unitId: string;
  tipe: string;
  lokasi: string;
  titik: string;
  /** "PSCP E 2" */
  lokasiLabel: string;
  snUnit: string;
  /** Kosong dianggap API (sama dengan tampilan Data). */
  milik: string;
  kodeSumber: string;
  status: string;
}

export interface GeneratorRow {
  id: string;
  id_unit: string;
  posisi: GeneratorPosisi;
  serial_number: string;
  sn_tabung?: string | null;
  foto_url: string;
  dipasang_pada: string;
  dipasang_kembali?: boolean | null;
  sumber: 'perbaikan' | 'kegiatan' | 'data_awal';
  id_laporan?: string | null;
  teknisi?: string | null;
  dilepas_pada?: string | null;
  kondisi_dilepas?: 'Rusak' | 'Normal' | 'Dipindah' | null;
  catatan_dilepas?: string | null;
  dipindah_ke_unit?: string | null;
  dilepas_oleh_laporan?: string | null;
}

const clean = (v: unknown) => String(v ?? '').trim();
export const snKey = (sn?: string | null) => clean(sn).toUpperCase();

const titikNum = (t: string) => {
  const n = parseFloat(t.replace(/[^0-9.]/g, ''));
  return Number.isNaN(n) ? Number.POSITIVE_INFINITY : n;
};

export const compareUnits = (a: XRayUnit, b: XRayUnit) =>
  a.lokasi.localeCompare(b.lokasi, 'id') || titikNum(a.titik) - titikNum(b.titik) || a.titik.localeCompare(b.titik);

/** Unit berjenis X-Ray (tanpa Mirroring X-Ray) yang punya unit terpasang di Penempatan. */
export const buildXRayUnits = (penempatanData: any[] | null | undefined): XRayUnit[] => {
  const seen = new Set<string>();
  const units: XRayUnit[] = [];
  for (const p of penempatanData || []) {
    if (!isXRayJenis(p?.tipe_peralatan?.jenis_peralatan?.nama)) continue;
    const unitId = clean(p?.unit_peralatan?.id ?? p?.id_unit);
    if (!unitId || seen.has(unitId)) continue;
    seen.add(unitId);
    const lokasi = clean(p?.lokasi?.nama);
    const titik = clean(p?.titik_lokasi?.nomor);
    units.push({
      unitId,
      tipe: clean(p?.tipe_peralatan?.nama),
      lokasi,
      titik,
      lokasiLabel: formatLokasi(lokasi, titik),
      snUnit: clean(p?.unit_peralatan?.serial_number),
      milik: clean(p?.unit_peralatan?.milik) || 'API',
      kodeSumber: clean(p?.unit_peralatan?.kode_sumber),
      status: clean(p?.unit_peralatan?.status),
    });
  }
  return units.sort(compareUnits);
};

/** Nama tipe → apakah berjenis X-Ray, menurut data penempatan. */
export const isXRayTipe = (penempatanData: any[] | null | undefined, tipeNama?: string | null): boolean => {
  const target = clean(tipeNama).toUpperCase();
  if (!target) return false;
  return (penempatanData || []).some(
    p => clean(p?.tipe_peralatan?.nama).toUpperCase() === target && isXRayJenis(p?.tipe_peralatan?.jenis_peralatan?.nama),
  );
};

/** Unit tunggal yang cocok dengan Peralatan + Lokasi + titik; null bila tidak tepat satu. */
export const resolveUnitFromLokasi = (
  units: XRayUnit[],
  tipe?: string | null,
  lokasi1?: string | null,
  lokasi2?: string | null,
): XRayUnit | null => {
  const t = clean(tipe).toUpperCase();
  const l = clean(lokasi1).toUpperCase();
  const n = clean(lokasi2) === '-' ? '' : clean(lokasi2).toUpperCase();
  if (!t || !l) return null;
  const hits = units.filter(u => u.tipe.toUpperCase() === t && u.lokasi.toUpperCase() === l && u.titik.toUpperCase() === n);
  return hits.length === 1 ? hits[0] : null;
};

/**
 * Unit X-Ray dari semua baris lokasi form (urutan baris, tanpa duplikat), untuk mode centang
 * lebih dari satu unit. Baris terisi yang tidak menunjuk tepat satu unit (manual, nomor belum
 * dipilih, belum terdaftar) dikembalikan di `tidakDikenali` sebagai teks lokasinya.
 */
export const resolveUnitsFromLokasiRows = (
  units: XRayUnit[],
  tipe: string | null | undefined,
  rows: Array<{ lokasi1?: string; lokasi2?: string; isManual?: boolean }> | null | undefined,
): { units: XRayUnit[]; tidakDikenali: string[] } => {
  const hasil: XRayUnit[] = [];
  const tidakDikenali: string[] = [];
  for (const r of rows || []) {
    if (!clean(r.lokasi1)) continue;
    const u = r.isManual ? null : resolveUnitFromLokasi(units, tipe, r.lokasi1, r.lokasi2);
    if (u) {
      if (!hasil.some(x => x.unitId === u.unitId)) hasil.push(u);
    } else {
      tidakDikenali.push(r.isManual ? clean(r.lokasi1) : formatLokasi(r.lokasi1, r.lokasi2));
    }
  }
  return { units: hasil, tidakDikenali };
};

/** Unit untuk pilihan (picker): semua unit, atau disaring ke tipe bila tipe itu X-Ray. */
export const unitsForTipe = (units: XRayUnit[], tipe?: string | null): XRayUnit[] => {
  const t = clean(tipe).toUpperCase();
  const filtered = t ? units.filter(u => u.tipe.toUpperCase() === t) : [];
  return filtered.length > 0 ? filtered : units;
};

export const activeRows = (rows: GeneratorRow[]) => rows.filter(r => !r.dilepas_pada);

export const activeGeneratorAt = (rows: GeneratorRow[], unitId: string, posisi: GeneratorPosisi): GeneratorRow | null =>
  rows.find(r => !r.dilepas_pada && r.id_unit === unitId && r.posisi === posisi) || null;

/** Baris aktif dengan S/N itu (di unit/posisi mana pun). */
export const findActiveBySn = (rows: GeneratorRow[], sn?: string | null): GeneratorRow | null => {
  const key = snKey(sn);
  if (!key) return null;
  return rows.find(r => !r.dilepas_pada && snKey(r.serial_number) === key) || null;
};

/** S/N pernah terpasang di posisi yang sama pada unit ini (sudah dilepas) → "dipasang kembali". */
export const wasInstalledBefore = (rows: GeneratorRow[], unitId: string, posisi: GeneratorPosisi, sn?: string | null): boolean => {
  const key = snKey(sn);
  if (!key) return false;
  return rows.some(r => r.dilepas_pada && r.id_unit === unitId && r.posisi === posisi && snKey(r.serial_number) === key);
};

export type SnStatus =
  | { kind: 'kosong' }
  | { kind: 'sama'; row: GeneratorRow }
  | { kind: 'dipindah'; row: GeneratorRow; dari: XRayUnit | null }
  | { kind: 'dipasang_kembali' }
  | { kind: 'baru' };

/** Status S/N yang diketik untuk unit+posisi tujuan, sama dengan aturan fungsi ganti_generator. */
export const snStatus = (
  rows: GeneratorRow[],
  units: XRayUnit[],
  unitId: string | null,
  posisi: GeneratorPosisi,
  sn?: string | null,
): SnStatus => {
  if (!snKey(sn)) return { kind: 'kosong' };
  const aktif = findActiveBySn(rows, sn);
  if (aktif && unitId && aktif.id_unit === unitId && aktif.posisi === posisi) return { kind: 'sama', row: aktif };
  if (aktif) return { kind: 'dipindah', row: aktif, dari: units.find(u => u.unitId === aktif.id_unit) || null };
  if (unitId && wasInstalledBefore(rows, unitId, posisi, sn)) return { kind: 'dipasang_kembali' };
  return { kind: 'baru' };
};

/** Riwayat satu unit, terbaru dulu per posisi (Vertikal lalu Horizontal). */
export const unitHistory = (rows: GeneratorRow[], unitId: string): Record<GeneratorPosisi, GeneratorRow[]> => {
  const out = { Vertikal: [] as GeneratorRow[], Horizontal: [] as GeneratorRow[] };
  for (const r of rows) if (r.id_unit === unitId && out[r.posisi]) out[r.posisi].push(r);
  for (const p of GENERATOR_POSISI) out[p].sort((a, b) => b.dipasang_pada.localeCompare(a.dipasang_pada));
  return out;
};

/** Penggantian dalam N hari terakhir (baris dari Perbaikan/Kegiatan, bukan data awal). */
export const isRecentReplacement = (row: GeneratorRow, now: Date, days = 30): boolean => {
  if (row.sumber === 'data_awal') return false;
  const t = new Date(row.dipasang_pada).getTime();
  return !Number.isNaN(t) && now.getTime() - t <= days * 86400000;
};

/** Teks Tindak Lanjut menyebut penggantian generator (untuk peringatan saat switch mati). */
export const mentionsGeneratorReplacement = (text?: string | null): boolean =>
  /\b(ganti|diganti|mengganti|penggantian|pergantian)\s+(\w+\s+)?generator/i.test(clean(text));

/** Teks pencarian tab Generator: S/N unit, S/N generator, kode sumber, lokasi, tipe. */
export const unitMatchesSearch = (unit: XRayUnit, rows: GeneratorRow[], query?: string | null): boolean => {
  const q = clean(query).toLowerCase();
  if (!q) return true;
  const hay = [
    unit.lokasiLabel,
    unit.lokasi,
    unit.tipe,
    unit.snUnit,
    unit.kodeSumber,
    unit.milik,
    ...rows.filter(r => r.id_unit === unit.unitId && !r.dilepas_pada).flatMap(r => [r.serial_number, r.sn_tabung || '']),
  ]
    .join(' ')
    .toLowerCase();
  // Kata pendek (1–2 huruf, mis. "e" pada "pscp e 2") harus cocok di awal kata, supaya tidak
  // ikut cocok di tengah kata lain ("Heimann"). Kata ≥ 3 huruf boleh cocok di mana saja (S/N sebagian).
  const tokens = hay.split(/[\s\-/·,()]+/).filter(Boolean);
  return q.split(/\s+/).every(part => (part.length >= 3 ? hay.includes(part) : tokens.some(t => t.startsWith(part))));
};

export const formatTanggalPendek = (iso?: string | null): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

export const SUMBER_LABEL: Record<GeneratorRow['sumber'], string> = {
  perbaikan: 'Perbaikan',
  kegiatan: 'Kegiatan',
  data_awal: 'Data awal',
};
