// src/lib/utils/kodeSumber.ts
// Kode sumber Bapeten per unit X-Ray: tidak wajib, 1 kode = 1 unit (dijaga indeks unik
// upper(btrim(kode_sumber)) di database). Fungsi murni agar bisa diuji di Node.

import { formatLokasi } from './lokasiFormat.ts';

/** Kosong / spasi saja → null (kolom tidak menerima teks kosong). */
export const normalizeKodeSumber = (v?: string | null): string | null => {
  const t = String(v ?? '').trim();
  return t ? t : null;
};

const key = (v?: string | null) => String(v ?? '').trim().toUpperCase();

/** Unit lain yang sudah memakai kode ini (tanpa beda huruf besar/kecil & spasi tepi). */
export const findKodeSumberOwner = <T extends { id: string; kode_sumber?: string | null }>(
  units: T[],
  kode: string | null | undefined,
  excludeId?: string | null,
): T | null => {
  const k = key(kode);
  if (!k) return null;
  return units.find(u => u.id !== excludeId && key(u.kode_sumber) === k) || null;
};

/**
 * Nama unit untuk pesan galat: lokasi + titik dari Penempatan (unit Bea Cukai tidak punya S/N),
 * lalu tipe dan S/N bila ada.
 */
export const unitLabel = (
  unit: { id: string; serial_number?: string | null; tipe_peralatan?: { nama?: string | null } | null },
  penempatanData: any[] | null | undefined,
): string => {
  const p = (penempatanData || []).find(x => (x?.unit_peralatan?.id ?? x?.id_unit) === unit.id);
  const lokasi = p ? formatLokasi(p?.lokasi?.nama, p?.titik_lokasi?.nomor) : '';
  const tipe = unit.tipe_peralatan?.nama || p?.tipe_peralatan?.nama || '';
  const sn = String(unit.serial_number ?? '').trim();
  const parts = [lokasi || 'unit belum terpasang', tipe, sn ? `S/N ${sn}` : ''].filter(Boolean);
  return parts.join(' · ');
};

export const isUniqueViolation = (err: unknown): boolean => (err as { code?: string } | null)?.code === '23505';

export const kodeSumberDobelMessage = (kode: string, label: string) =>
  `Kode sumber "${kode}" sudah dipakai unit ${label}. Satu kode sumber hanya untuk satu unit X-Ray.`;
