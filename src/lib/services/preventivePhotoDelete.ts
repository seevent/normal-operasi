// src/lib/services/preventivePhotoDelete.ts
// Hapus foto Preventive dari browser: ambil token login, panggil server function (hapus Cloudinary + catatan).
// Tanpa fallback: tidak login atau server menolak -> galat dengan pesan yang bisa ditampilkan.

import { supabase } from '../supabaseClient';
import type { PreventivePeriod } from '../data/preventiveTypes';

export interface DeletePhotosOutcome {
  deleted: number[];
  failed: number[];
}

export async function deletePreventivePhotosClient(period: PreventivePeriod, equipmentNumber: string, photoIndexes: number[]): Promise<DeletePhotosOutcome> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Hapus foto hanya untuk akun yang sudah login. Silakan login di tab Data.');
  const { deletePreventivePhotosFn } = await import('../server/preventive.functions.ts');
  try {
    const result = await deletePreventivePhotosFn({ data: { accessToken: token, period, equipmentNumber, photoIndexes } });
    return { deleted: result.deleted, failed: result.failed };
  } catch (e) {
    throw new Error(e instanceof Error && e.message ? e.message : 'Foto gagal dihapus. Coba lagi.');
  }
}
