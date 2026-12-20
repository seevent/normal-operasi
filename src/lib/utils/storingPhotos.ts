// src/lib/utils/storingPhotos.ts
// Lampiran foto per peralatan di tab Storing: tiap peralatan yang dicentang punya grup foto (dan kolase) sendiri.
// Fungsi murni tanpa DOM/jaringan supaya bisa diuji langsung di Node.

const isExclusive = (equip: string) => equip === 'Access Control' || equip.toLowerCase() === 'mirroring x-ray';

/**
 * Daftar peralatan setelah satu centang diubah. Access Control dan Mirroring X-Ray hanya bisa dipilih sendirian;
 * peralatan lain tidak bisa ditambahkan selama salah satunya tercentang.
 */
export const nextStoringPeralatan = (prev: readonly string[], equip: string): string[] => {
  if (prev.includes(equip)) return prev.filter((e) => e !== equip);
  if (isExclusive(equip)) return [equip];
  if (prev.some(isExclusive)) return [...prev];
  return [...prev, equip];
};

/** Peralatan yang hilang dari centang dan masih punya foto/video: perlu konfirmasi sebelum fotonya dibuang. */
export const removedEquipWithMedia = (
  before: readonly string[],
  after: readonly string[],
  photosByEquip: Readonly<Record<string, readonly unknown[]>>,
): { equip: string; count: number }[] =>
  before
    .filter((e) => !after.includes(e))
    .map((equip) => ({ equip, count: photosByEquip[equip]?.length ?? 0 }))
    .filter((x) => x.count > 0);

/** Kalimat konfirmasi untuk removedEquipWithMedia (null bila tidak ada foto yang ikut terhapus). */
export const confirmRemoveMessage = (removed: readonly { equip: string; count: number }[]): string | null =>
  removed.length === 0
    ? null
    : `Lampiran ${removed.map((r) => `${r.equip} (${r.count} foto/video)`).join(', ')} ikut terhapus bila centangnya dilepas. Lanjutkan?`;

/** Simpan hanya entri milik peralatan yang masih dicentang. */
export const keepEquipEntries = <T>(rec: Readonly<Record<string, T>>, peralatan: readonly string[]): Record<string, T> =>
  Object.fromEntries(Object.entries(rec).filter(([k]) => peralatan.includes(k)));

/** Urutan grup lampiran untuk dibagikan/diunggah: mengikuti urutan centang, hanya yang punya foto/video. */
export const equipWithMedia = (
  peralatan: readonly string[],
  photosByEquip: Readonly<Record<string, readonly unknown[]>>,
): string[] => peralatan.filter((e) => (photosByEquip[e]?.length ?? 0) > 0);
