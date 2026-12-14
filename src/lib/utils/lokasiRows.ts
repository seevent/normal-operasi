// src/lib/utils/lokasiRows.ts
// Operasi baris lokasi bertingkat (lokasi + nomor titik, bisa lebih dari satu baris) seperti di tab
// Perbaikan. Modul murni: daftar opsi lokasi/titik diberikan oleh pemanggil, jadi bisa diuji langsung.

export interface LokasiRow {
  lokasi1: string;
  lokasi2: string;
  isManual?: boolean;
}

/** Nilai opsi dropdown lokasi untuk beralih ke isian manual. */
export const LOKASI_MANUAL_ENTRY = 'MANUAL_ENTRY';

/** Baris kosong; baris manual tidak punya nomor titik ("-"). */
export const emptyLokasiRow = (manual = false): LokasiRow => ({ lokasi1: '', lokasi2: manual ? '-' : '', isManual: manual });

/** Titik dianggap tidak ada bila daftar titik kosong atau hanya "-". */
const tanpaTitik = (pts: string[]) => pts.length === 0 || (pts.length === 1 && pts[0] === '-');

/**
 * Ubah satu baris. `lokasi1 = MANUAL_ENTRY` mengubah baris jadi isian manual.
 * Mengganti lokasi1 mengosongkan titik, atau mengisinya "-" bila lokasi itu tidak bertitik / baris manual.
 */
export const updateLokasiRow = (
  rows: LokasiRow[],
  index: number,
  field: 'lokasi1' | 'lokasi2',
  value: string,
  opts: { peralatanManual: boolean; lokasi2Options: (lokasi1: string) => string[] },
): LokasiRow[] => {
  const next = rows.map(r => ({ ...r }));
  if (field === 'lokasi1' && value === LOKASI_MANUAL_ENTRY) {
    next[index] = { lokasi1: '', lokasi2: '-', isManual: true };
    return next;
  }
  next[index] = { ...next[index], [field]: value };
  if (field === 'lokasi1') {
    next[index].lokasi2 =
      next[index].isManual || opts.peralatanManual ? '-' : tanpaTitik(opts.lokasi2Options(value)) ? '-' : '';
  }
  return next;
};

/** Baris manual kembali ke pilihan dari daftar. */
export const lokasiRowToList = (rows: LokasiRow[], index: number): LokasiRow[] =>
  rows.map((r, i) => (i === index ? emptyLokasiRow(false) : r));

export const addLokasiRow = (rows: LokasiRow[], peralatanManual: boolean): LokasiRow[] => [
  ...rows,
  emptyLokasiRow(peralatanManual),
];

/** Hapus satu baris; minimal selalu tersisa satu baris. */
export const removeLokasiRow = (rows: LokasiRow[], index: number, peralatanManual: boolean): LokasiRow[] => {
  const next = rows.filter((_, i) => i !== index);
  return next.length ? next : [emptyLokasiRow(peralatanManual)];
};

/**
 * Opsi dropdown untuk satu baris: lokasi yang semua titiknya sudah dipakai baris lain disembunyikan,
 * begitu pula titik yang sudah dipakai baris lain dengan lokasi yang sama.
 */
export const lokasiRowOptions = (
  rows: LokasiRow[],
  index: number,
  generalOptions: string[],
  lokasi2Options: (lokasi1: string) => string[],
): { lokasi1: string[]; lokasi2: string[]; lokasi2Disabled: boolean } => {
  const row = rows[index];
  const others = rows.filter((_, i) => i !== index);

  const lokasi1 = generalOptions.filter(opt => {
    if (opt === row.lokasi1) return true;
    const dipakai = others.filter(r => r.lokasi1 === opt);
    if (dipakai.length === 0) return true;
    const pts = lokasi2Options(opt);
    if (pts.length === 0 || pts[0] === '-') return false;
    const ptsDipakai = dipakai.map(r => r.lokasi2).filter(Boolean);
    return !pts.every(p => ptsDipakai.includes(p));
  });

  const semuaTitik = lokasi2Options(row.lokasi1);
  const titikDipakai = others.filter(r => r.lokasi1 === row.lokasi1).map(r => r.lokasi2).filter(Boolean);
  const lokasi2 = semuaTitik.filter(p => !titikDipakai.includes(p) || p === row.lokasi2);

  return { lokasi1, lokasi2, lokasi2Disabled: tanpaTitik(semuaTitik) };
};
