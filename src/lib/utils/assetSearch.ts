/** Bagian penempatan mesin yang dicari; semuanya boleh kosong (relasi bisa belum terisi). */
export interface SearchableAsset {
  lokasi?: { nama?: string | null } | null;
  tipe_peralatan?: { nama?: string | null; jenis_peralatan?: { nama?: string | null } | null } | null;
  unit_peralatan?: { serial_number?: string | null; milik?: string | null; kode_sumber?: string | null } | null;
  titik_lokasi?: { nomor?: string | null } | null;
}

/**
 * Apakah satu penempatan mesin cocok dengan teks pencarian. Teks dipecah per kata; semua kata harus ada
 * (urutan bebas, huruf besar kecil tidak dibedakan) di salah satu dari: lokasi, jenis, tipe, S/N, kepemilikan,
 * kode sumber Bapeten, titik, dan `extra` (mis. S/N generator X-Ray yang terpasang).
 * Pencarian kosong cocok dengan semua mesin.
 */
export const matchesAssetSearch = (asset: SearchableAsset, query: string, extra: Array<string | null | undefined> = []): boolean => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    asset.lokasi?.nama,
    asset.tipe_peralatan?.jenis_peralatan?.nama,
    asset.tipe_peralatan?.nama,
    asset.unit_peralatan?.serial_number,
    asset.unit_peralatan?.milik,
    asset.unit_peralatan?.kode_sumber,
    asset.titik_lokasi?.nomor,
    ...extra
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return words.every(word => haystack.includes(word));
};
