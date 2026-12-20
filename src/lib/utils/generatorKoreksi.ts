// src/lib/utils/generatorKoreksi.ts
// Rencana simpan generator dari form Data › Unit Peralatan (unit X-Ray). Per posisi:
// * generator sudah tercatat (aktif) → koreksi S/N dan/atau foto lewat rpc koreksi_generator;
// * belum tercatat → isi data awal lewat rpc isi_generator_awal (S/N dan foto wajib berdua).
// Fungsi murni tanpa jaringan supaya bisa diuji langsung di Node. Penggantian generator (lepas lama,
// pasang baru) tidak dilakukan di sini; tetap lewat tab Perbaikan / Kegiatan.

import { GENERATOR_POSISI, type GeneratorPosisi } from './generatorMessage.ts';
import { activeGeneratorAt, snKey, type GeneratorRow } from './generatorUnit.ts';

export interface GeneratorDraft<F = unknown> {
  /** S/N yang diketik (awalnya S/N generator aktif, atau kosong). */
  sn: string;
  /** Foto baru yang dipilih; null = tidak mengganti foto. */
  file: F | null;
}

export type GeneratorDrafts<F = unknown> = Record<GeneratorPosisi, GeneratorDraft<F>>;

export type GeneratorAction<F = unknown> =
  | { kind: 'koreksi'; posisi: GeneratorPosisi; id: string; sn: string; fotoUrl: string; file: F | null }
  | { kind: 'isi_awal'; posisi: GeneratorPosisi; sn: string; file: F };

export const initialGeneratorDrafts = <F = unknown>(rows: GeneratorRow[], unitId: string | null): GeneratorDrafts<F> =>
  Object.fromEntries(
    GENERATOR_POSISI.map(p => [p, { sn: unitId ? activeGeneratorAt(rows, unitId, p)?.serial_number || '' : '', file: null }]),
  ) as GeneratorDrafts<F>;

/**
 * Bandingkan isian form dengan generator aktif unit, hasilkan langkah simpan atau pesan kesalahan.
 * Tanpa perubahan → actions kosong. Kesalahan dicek sebelum apa pun disimpan.
 */
export const planGeneratorEdits = <F>(
  rows: GeneratorRow[],
  unitId: string,
  drafts: GeneratorDrafts<F>,
): { actions: GeneratorAction<F>[]; error: string | null } => {
  const actions: GeneratorAction<F>[] = [];
  const snDipakai: string[] = [];

  for (const posisi of GENERATOR_POSISI) {
    const draft = drafts[posisi];
    const sn = (draft?.sn || '').trim();
    const file = draft?.file ?? null;
    const aktif = activeGeneratorAt(rows, unitId, posisi);
    const label = posisi.toLowerCase();

    if (aktif) {
      if (!sn) return { actions: [], error: `S/N generator ${label} tidak boleh dikosongkan.` };
      if (sn !== aktif.serial_number || file) {
        actions.push({ kind: 'koreksi', posisi, id: aktif.id, sn, fotoUrl: aktif.foto_url, file });
      }
    } else if (sn || file) {
      if (!sn) return { actions: [], error: `S/N generator ${label} wajib diisi bersama fotonya.` };
      if (!file) return { actions: [], error: `Foto generator ${label} wajib diisi bersama S/N-nya.` };
      actions.push({ kind: 'isi_awal', posisi, sn, file });
    }
    if (sn) snDipakai.push(snKey(sn));
  }

  if (snDipakai.length === 2 && snDipakai[0] === snDipakai[1]) {
    return { actions: [], error: 'S/N generator vertikal dan horizontal tidak boleh sama.' };
  }
  return { actions, error: null };
};
