// src/lib/services/preventiveGroupAdminService.ts
// Kelola group asset Preventive dari tab Data: tambah, ubah nama, atur anggota, hapus, dan unggah QR code group.
// Tulis lewat Supabase dengan RLS (pengguna login), kecuali tanda tangan unggah QR yang lewat server function.
// Foto group per periode tidak diubah di sini; menghapus group ikut menghapus catatan fotonya (ON DELETE CASCADE).

import { supabase } from '../supabaseClient';
import { accessToken, decodeQrImage, MAX_QR_BYTES, refreshPreventive } from './preventiveAssetAdminService';
import { validateGroupName } from '../utils/preventiveGroups';
import type { PreventiveGroup } from '../utils/preventiveGroups';

export { fetchPreventiveGroups as fetchAdminGroups } from './preventiveDataService';

const UNIQUE_VIOLATION = '23505';

export interface GroupDraft {
  /** Kosong untuk group baru. */
  id: string | null;
  name: string;
  /** Nomor equipment anggota group. Satu peralatan paling banyak di satu group; memilihnya di sini memindahkannya. */
  memberIds: string[];
}

/** Simpan group (baru atau ubah) beserta anggotanya. Mengembalikan id group. */
export async function saveGroup(draft: GroupDraft, existing: readonly PreventiveGroup[]): Promise<string> {
  const others = existing.filter((g) => g.id !== draft.id).map((g) => g.name);
  const checked = validateGroupName(draft.name, others);
  if (!checked.ok) throw new Error(checked.error);

  let id = draft.id;
  if (id) {
    const { error } = await supabase.from('preventive_groups').update({ name: checked.name }).eq('id', id);
    if (error?.code === UNIQUE_VIOLATION) throw new Error('Nama group ini sudah ada.');
    if (error) throw new Error(`Group tidak dapat disimpan: ${error.message}`);
  } else {
    const nextOrder = existing.reduce((max, g) => Math.max(max, g.sortOrder), 0) + 1;
    const { data, error } = await supabase.from('preventive_groups').insert({ name: checked.name, sort_order: nextOrder }).select('id').single();
    if (error?.code === UNIQUE_VIOLATION) throw new Error('Nama group ini sudah ada.');
    if (error || !data) throw new Error(`Group tidak dapat disimpan: ${error?.message ?? 'tanpa balasan'}`);
    id = (data as { id: string }).id;
  }

  // Lepas anggota yang tidak lagi dipilih, lalu pasang yang dipilih (memindahkan dari group lain bila perlu).
  const members = [...new Set(draft.memberIds)];
  const release = supabase.from('prima_assets').update({ group_id: null }).eq('group_id', id);
  const { error: releaseError } = members.length > 0 ? await release.not('equipment_number', 'in', `(${members.join(',')})`) : await release;
  if (releaseError) throw new Error(`Group tersimpan, tetapi anggota gagal diperbarui: ${releaseError.message}`);
  if (members.length > 0) {
    const { error: assignError } = await supabase.from('prima_assets').update({ group_id: id }).in('equipment_number', members);
    if (assignError) throw new Error(`Group tersimpan, tetapi anggota gagal diperbarui: ${assignError.message}`);
  }
  refreshPreventive();
  return id;
}

/**
 * Hapus group. Anggotanya lepas (kembali tampil per jenis dan lokasi) dan catatan foto group ikut terhapus.
 * Berkas gambar QR dan foto di Cloudinary tidak dihapus.
 */
export async function deleteGroup(id: string): Promise<void> {
  const { error } = await supabase.from('preventive_groups').delete().eq('id', id);
  if (error) throw new Error(`Group tidak dapat dihapus: ${error.message}`);
  refreshPreventive();
}

/**
 * Unggah/ganti gambar QR group. Gambar ditolak bila tidak berisi QR berupa tautan atau isinya sudah dipakai group lain.
 * Setelah ini group boleh diberi foto di tab Preventive. Mengembalikan isi QR yang disimpan.
 */
export async function uploadGroupQr(group: PreventiveGroup, file: File, all: readonly PreventiveGroup[]): Promise<string> {
  if (!/^image\/(png|jpeg)$/.test(file.type)) throw new Error('Gunakan gambar PNG atau JPG.');
  if (file.size > MAX_QR_BYTES) throw new Error('Gambar terlalu besar (maks 5 MB).');
  const target = await decodeQrImage(file);
  if (!target) throw new Error('Tidak ada QR code yang terbaca di gambar ini.');
  if (!/^https?:\/\/\S+$/.test(target)) throw new Error(`Isi QR bukan tautan: "${target.slice(0, 80)}".`);
  const owner = all.find((g) => g.qrTarget === target && g.id !== group.id);
  if (owner) throw new Error(`QR ini sudah dipakai group ${owner.name}.`);

  const { getPreventiveGroupQrUploadTicket } = await import('../server/preventive.functions.ts');
  const ticket = await getPreventiveGroupQrUploadTicket({ data: { accessToken: await accessToken(), groupId: group.id } });
  const form = new FormData();
  form.append('file', file);
  form.append('api_key', ticket.apiKey);
  form.append('timestamp', String(ticket.timestamp));
  form.append('signature', ticket.signature);
  form.append('public_id', ticket.publicId);
  form.append('asset_folder', ticket.assetFolder);
  form.append('overwrite', 'true');
  form.append('invalidate', 'true');
  const res = await fetch(ticket.uploadUrl, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Gambar QR gagal diunggah ke Cloudinary (HTTP ${res.status}).`);

  const { error } = await supabase.from('preventive_groups').update({ qr_public_id: ticket.publicId, qr_target: target }).eq('id', group.id);
  if (error?.code === UNIQUE_VIOLATION) throw new Error('QR ini sudah dipakai group lain.');
  if (error) throw new Error(`Gambar terunggah, tetapi QR group gagal disimpan: ${error.message}`);
  refreshPreventive();
  return target;
}
