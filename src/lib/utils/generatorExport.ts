// src/lib/utils/generatorExport.ts
// Baris export tab Generator (Excel & PDF) dan pembuat workbook ExcelJS.
// Fungsi murni: ExcelJS diberikan oleh pemanggil, foto sudah dimuat (data URL), jadi bisa diuji di Node.

import { GENERATOR_POSISI } from './generatorMessage.ts';
import {
  formatTanggalPendek,
  snKey,
  SUMBER_LABEL,
  unitHistory,
  type GeneratorRow,
  type XRayUnit,
} from './generatorUnit.ts';

export const GENERATOR_EXPORT_HEADERS = [
  'No',
  'Lokasi',
  'Tipe X-Ray',
  'S/N Unit',
  'Milik',
  'Kode Sumber',
  'Posisi',
  'S/N Generator',
  'S/N Tabung',
  'Foto',
  'Dipasang',
  'Sumber',
  'Catatan',
] as const;

export interface GeneratorExportRow {
  no: number;
  lokasi: string;
  tipe: string;
  snUnit: string;
  milik: string;
  kodeSumber: string;
  posisi: string;
  snGenerator: string;
  snTabung: string;
  fotoUrl: string;
  dipasang: string;
  sumber: string;
  catatan: string;
  /** true = baris riwayat (generator yang sudah dilepas). */
  riwayat: boolean;
}

/** Baris yang dilepas oleh pemasangan `row` di posisi yang sama (generator lama). */
const replacedBy = (history: GeneratorRow[], row: GeneratorRow): GeneratorRow | null =>
  history.find(h => h.id !== row.id && h.dilepas_pada && h.dilepas_pada === row.dipasang_pada) || null;

/** Baris di unit lain yang dilepas karena S/N ini dipindah ke sini. */
const movedFrom = (rows: GeneratorRow[], row: GeneratorRow): GeneratorRow | null =>
  rows.find(
    r =>
      r.id !== row.id &&
      r.kondisi_dilepas === 'Dipindah' &&
      r.dipindah_ke_unit === row.id_unit &&
      r.dilepas_pada === row.dipasang_pada &&
      snKey(r.serial_number) === snKey(row.serial_number),
  ) || null;

export const sumberText = (row: GeneratorRow, rows: GeneratorRow[], units: XRayUnit[]): string => {
  const parts: string[] = [SUMBER_LABEL[row.sumber] || row.sumber];
  if (row.teknisi && row.teknisi.trim()) parts.push(row.teknisi.trim());
  const asal = movedFrom(rows, row);
  if (asal) parts.push(`dipindah dari ${units.find(u => u.unitId === asal.id_unit)?.lokasiLabel || 'unit lain'}`);
  if (row.dipasang_kembali) parts.push('dipasang kembali');
  return parts.join(' · ');
};

export const dilepasText = (row: GeneratorRow, units: XRayUnit[]): string => {
  if (!row.dilepas_pada) return '';
  const tgl = formatTanggalPendek(row.dilepas_pada);
  if (row.kondisi_dilepas === 'Dipindah') {
    const ke = units.find(u => u.unitId === row.dipindah_ke_unit)?.lokasiLabel || 'unit lain';
    return `Dilepas ${tgl} · dipindah ke ${ke}`;
  }
  return `Dilepas ${tgl} · ${row.kondisi_dilepas}${row.catatan_dilepas ? ` · ${row.catatan_dilepas}` : ''}`;
};

/**
 * Satu baris per posisi (generator terpasang saat ini; posisi kosong tetap muncul),
 * opsional diikuti riwayat generator yang sudah dilepas di posisi itu (terbaru dulu).
 */
export const buildGeneratorExportRows = (
  units: XRayUnit[],
  rows: GeneratorRow[],
  opts: { riwayat?: boolean } = {},
): GeneratorExportRow[] => {
  const out: GeneratorExportRow[] = [];
  for (const unit of units) {
    const hist = unitHistory(rows, unit.unitId);
    for (const posisi of GENERATOR_POSISI) {
      const list = hist[posisi];
      const aktif = list.find(r => !r.dilepas_pada) || null;
      const base = {
        lokasi: unit.lokasiLabel,
        tipe: unit.tipe,
        snUnit: unit.snUnit,
        milik: unit.milik,
        kodeSumber: unit.kodeSumber,
        posisi,
      };
      if (aktif) {
        const lama = replacedBy(list, aktif);
        out.push({
          no: 0,
          ...base,
          snGenerator: aktif.serial_number,
          snTabung: aktif.sn_tabung || '',
          fotoUrl: aktif.foto_url,
          dipasang: formatTanggalPendek(aktif.dipasang_pada),
          sumber: sumberText(aktif, rows, units),
          catatan: lama?.catatan_dilepas ? `Generator lama: ${lama.catatan_dilepas}` : '',
          riwayat: false,
        });
      } else {
        out.push({ no: 0, ...base, snGenerator: '', snTabung: '', fotoUrl: '', dipasang: '', sumber: '', catatan: 'Belum tercatat', riwayat: false });
      }
      if (opts.riwayat) {
        for (const r of list.filter(x => x.dilepas_pada)) {
          out.push({
            no: 0,
            ...base,
            snGenerator: r.serial_number,
            snTabung: r.sn_tabung || '',
            fotoUrl: r.foto_url,
            dipasang: formatTanggalPendek(r.dipasang_pada),
            sumber: sumberText(r, rows, units),
            catatan: dilepasText(r, units),
            riwayat: true,
          });
        }
      }
    }
  }
  return out.map((r, i) => ({ ...r, no: i + 1 }));
};

export const exportRowValues = (r: GeneratorExportRow): string[] => [
  String(r.no),
  r.lokasi,
  r.tipe,
  r.snUnit,
  r.milik,
  r.kodeSumber,
  r.posisi,
  r.snGenerator,
  r.snTabung,
  '',
  r.dipasang,
  r.sumber,
  r.catatan,
];

export interface LoadedExportPhoto {
  dataUrl: string;
  width: number;
  height: number;
  extension: 'jpeg' | 'png';
}

const COL_WIDTHS = [5, 18, 26, 13, 10, 14, 11, 18, 14, 14, 11, 28, 34];
const FOTO_COL = 9; // indeks 0
const PHOTO_ROW_HEIGHT = 75; // poin
const PHOTO_BOX_PX = 92;

/** Workbook satu lembar "Generator X-Ray". `photos[i]` sejajar dengan `rows[i]` (null = tanpa foto). */
export const buildGeneratorWorkbook = (
  ExcelJS: any,
  rows: GeneratorExportRow[],
  photos: Array<LoadedExportPhoto | null> | null,
  meta: { judul: string; keterangan: string },
) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SSES T2';
  const ws = wb.addWorksheet('Generator X-Ray', {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ state: 'frozen', ySplit: 4 }],
  });
  ws.columns = COL_WIDTHS.map(width => ({ width }));

  ws.mergeCells(1, 1, 1, GENERATOR_EXPORT_HEADERS.length);
  ws.getCell(1, 1).value = meta.judul;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.mergeCells(2, 1, 2, GENERATOR_EXPORT_HEADERS.length);
  ws.getCell(2, 1).value = meta.keterangan;
  ws.getCell(2, 1).font = { size: 10, color: { argb: 'FF475569' } };

  const header = ws.getRow(4);
  GENERATOR_EXPORT_HEADERS.forEach((h, i) => {
    const c = header.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF78350F' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
  });
  header.height = 22;

  const withPhotos = !!photos;
  rows.forEach((r, i) => {
    const rowNo = 5 + i;
    const row = ws.getRow(rowNo);
    exportRowValues(r).forEach((v, ci) => {
      const c = row.getCell(ci + 1);
      c.value = ci === 0 ? r.no : ci === FOTO_COL && !withPhotos && r.fotoUrl ? { text: 'Lihat foto', hyperlink: r.fotoUrl } : v;
      c.alignment = { vertical: 'middle', wrapText: true, horizontal: ci === 0 ? 'center' : 'left' };
      c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
      if (r.riwayat) c.font = { color: { argb: 'FF64748B' }, italic: ci !== FOTO_COL };
      if (!r.snGenerator && ci === 12) c.font = { color: { argb: 'FFB45309' }, italic: true };
    });
    const photo = photos?.[i];
    if (photo) {
      row.height = PHOTO_ROW_HEIGHT;
      const scale = Math.min(PHOTO_BOX_PX / photo.width, PHOTO_BOX_PX / photo.height, 1);
      const id = wb.addImage({ base64: photo.dataUrl, extension: photo.extension });
      ws.addImage(id, {
        tl: { col: FOTO_COL + 0.08, row: rowNo - 1 + 0.06 },
        ext: { width: Math.round(photo.width * scale), height: Math.round(photo.height * scale) },
        editAs: 'oneCell',
      });
    } else if (withPhotos && r.fotoUrl) {
      row.getCell(FOTO_COL + 1).value = { text: 'Foto gagal dimuat', hyperlink: r.fotoUrl };
    }
  });
  return wb;
};

export const generatorExportFileName = (ext: 'xlsx' | 'pdf', now = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `Generator_XRay_SSES_T2_${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.${ext}`;
};
