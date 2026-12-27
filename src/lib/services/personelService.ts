import type { SupabaseClient } from '@supabase/supabase-js';

export interface PersonelRecord {
  id?: number | string;
  name?: string;
  phone?: string;
  nik?: string;
  jabatan?: string;
  [extra: string]: unknown;
}

function assertValid(rows: PersonelRecord[]) {
  // Data bawaan di kode tidak punya id; menyimpannya akan menimpa data asli.
  if (rows.some((p) => !p.id)) throw new Error('Data personel belum termuat dari server. Muat ulang halaman lalu coba lagi.');
  const niks = new Set<string>();
  rows.forEach((p, i) => {
    const nik = p.nik?.trim();
    if (!p.name?.trim() || !nik) throw new Error(`Baris ${i + 1}: nama dan NIK wajib diisi.`);
    if (niks.has(nik)) throw new Error(`NIK ${nik} dipakai lebih dari satu orang.`);
    niks.add(nik);
  });
}

/**
 * Menyimpan daftar satu unit. Yang dihapus hanya `removedIds`, yaitu orang yang memang dihapus pengguna di layar;
 * orang yang sekadar tidak ada di `rows` dibiarkan, karena bisa jadi ditambahkan dari perangkat lain.
 * Simpan berjalan dalam satu perintah dan mendahului hapus, jadi simpan yang gagal tidak menghapus siapa pun.
 */
export async function savePersonel(db: SupabaseClient, rows: PersonelRecord[], removedIds: string[], unitName: string): Promise<void> {
  assertValid(rows);

  const { data: unit, error: unitError } = await db.from('unit_kerja').select('id').eq('nama', unitName).single();
  if (unitError) throw unitError;

  if (rows.length > 0) {
    const { error } = await db.from('personel').upsert(
      rows.map((p, i) => ({
        id: p.id,
        nik: p.nik?.trim(),
        nama: p.name?.trim(),
        no_hp: p.phone?.trim() || null,
        jabatan: p.jabatan || null,
        unit_id: unit.id,
        urutan: i + 1,
      })),
      { onConflict: 'id' },
    );
    if (error?.code === '23505') throw new Error('NIK sudah dipakai personel lain.');
    if (error) throw error;
  }

  if (removedIds.length > 0) {
    // RLS menolak hapus tanpa error (0 baris), jadi jumlah baris yang terhapus harus dicocokkan.
    const { data, error } = await db.from('personel').delete().in('id', removedIds).select('id');
    if (error) throw error;
    if (data.length !== removedIds.length) {
      throw new Error('Sebagian personel tidak terhapus: sesi login berakhir atau sudah dihapus dari perangkat lain. Muat ulang halaman.');
    }
  }
}

/** Jumlah baris jadwal shift yang ikut terhapus (`ON DELETE CASCADE`) bila orang ini dihapus. */
export async function countJadwalShift(db: SupabaseClient, personelId: string): Promise<number> {
  const { count, error } = await db.from('jadwal_shift').select('id', { count: 'exact', head: true }).eq('personel_id', personelId);
  if (error) throw error;
  if (count === null) throw new Error('Jumlah jadwal tidak terbaca.');
  return count;
}
