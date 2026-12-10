// src/lib/services/generatorExportService.ts
// Export tab Generator ke .xlsx (foto tertanam, pola sama dengan export Laporan Shift).
// ExcelJS dimuat saat dibutuhkan.

import { createLimiter } from '../utils/preventiveImage';
import { loadPhoto } from './excelExportService';
import { buildGeneratorWorkbook, generatorExportFileName, type GeneratorExportRow, type LoadedExportPhoto } from '../utils/generatorExport';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CONCURRENCY = 4;

/** Foto Cloudinary diminta sudah diperkecil (tanpa dipotong) agar unduhan ringan. */
export const exportPhotoUrl = (url: string, edge = 480): string => {
  try {
    if (new URL(url).hostname !== 'res.cloudinary.com') return url;
  } catch {
    return url;
  }
  return url.replace('/image/upload/', `/image/upload/c_limit,w_${edge},h_${edge},q_auto/`);
};

export const createGeneratorXlsx = async (
  rows: GeneratorExportRow[],
  opts: { foto: boolean; judul: string; keterangan: string },
): Promise<{ file: File; failedPhotos: number }> => {
  let photos: Array<LoadedExportPhoto | null> | null = null;
  let failedPhotos = 0;
  if (opts.foto) {
    const limit = createLimiter(CONCURRENCY);
    photos = await Promise.all(rows.map(r => (r.fotoUrl ? limit(() => loadPhoto(exportPhotoUrl(r.fotoUrl))) : Promise.resolve(null))));
    failedPhotos = rows.filter((r, i) => r.fotoUrl && !photos![i]).length;
  }
  const mod = await import('exceljs');
  const ExcelJS = (mod as any).default ?? mod;
  const wb = buildGeneratorWorkbook(ExcelJS, rows, photos, { judul: opts.judul, keterangan: opts.keterangan });
  const buffer = await wb.xlsx.writeBuffer();
  return { file: new File([buffer], generatorExportFileName('xlsx'), { type: XLSX_MIME }), failedPhotos };
};
