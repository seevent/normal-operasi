// src/lib/utils/generatorKoreksi.ts
// Rencana simpan generator dari form edit unit X-Ray (Data › Unit Peralatan dan Penempatan Mesin). Per posisi:
// * generator sudah tercatat (aktif) → koreksi S/N, S/N tabung, dan/atau foto lewat rpc koreksi_generator;
// * belum tercatat → isi data awal lewat rpc isi_generator_awal.
// S/N dan foto generator wajib di kedua posisi (ketetapan pengguna); S/N tabung opsional.
// Fungsi murni tanpa jaringan supaya bisa diuji langsung di Node. Penggantian generator (lepas lama,
// pasang baru) tidak dilakukan di sini; tetap lewat tab Perbaikan / Kegiatan.

import { GENERATOR_POSISI, type GeneratorPosisi } from './generatorMessage.ts';
import { activeGeneratorAt, snKey, type GeneratorRow } from './generatorUnit.ts';

export interface GeneratorDraft<F = unknown> {
  /** S/N yang diketik (awalnya S/N generator aktif, atau kosong). */
  sn: string;
  /** S/N tabung (opsional); dikosongkan = dihapus. */
  snTabung: string;
  /** Foto baru yang dipilih; null = tidak mengganti foto. */
  file: F | null;
}

export type GeneratorDrafts<F = unknown> = Record<GeneratorPosisi, GeneratorDraft<F>>;

export type GeneratorAction<F = unknown> =
  | { kind: 'koreksi'; posisi: GeneratorPosisi; id: string; sn: string; snTabung: string; fotoUrl: string; file: F | null }
  | { kind: 'isi_awal'; posisi: GeneratorPosisi; sn: string; snTabung: string; file: F };

export const initialGeneratorDrafts = <F = unknown>(rows: GeneratorRow[], unitId: string | null): GeneratorDrafts<F> =>
  Object.fromEntries(
    GENERATOR_POSISI.map(p => {
      const aktif = unitId ? activeGeneratorAt(rows, unitId, p) : null;
      return [p, { sn: aktif?.serial_number || '', snTabung: aktif?.sn_tabung || '', file: null }];
    }),
  ) as GeneratorDrafts<F>;

/**
 * Bandingkan isian form dengan generator aktif unit, hasilkan langkah simpan atau pesan kesalahan.
 * Tanpa perubahan → actions kosong. Kesalahan dicek sebelum apa pun disimpan; semua yang kurang disebut sekaligus.
 */
export const planGeneratorEdits = <F>(
  rows: GeneratorRow[],
  unitId: string,
  drafts: GeneratorDrafts<F>,
): { actions: GeneratorAction<F>[]; error: string | null } => {
  const actions: GeneratorAction<F>[] = [];
  const kurang: string[] = [];

  for (const posisi of GENERATOR_POSISI) {
    const draft = drafts[posisi];
    const sn = (draft?.sn || '').trim();
    const snTabung = (draft?.snTabung || '').trim();
    const file = draft?.file ?? null;
    const aktif = activeGeneratorAt(rows, unitId, posisi);
    const label = posisi.toLowerCase();

    if (!sn) kurang.push(`S/N generator ${label}`);
    if (aktif) {
      if (sn !== aktif.serial_number || snTabung !== (aktif.sn_tabung || '') || file) {
        actions.push({ kind: 'koreksi', posisi, id: aktif.id, sn, snTabung, fotoUrl: aktif.foto_url, file });
      }
    } else if (file) {
      actions.push({ kind: 'isi_awal', posisi, sn, snTabung, file });
    } else {
      kurang.push(`foto generator ${label}`);
    }
  }

  if (kurang.length > 0) return { actions: [], error: `Wajib diisi: ${kurang.join(', ')}.` };
  if (snKey(drafts.Vertikal.sn) === snKey(drafts.Horizontal.sn)) {
    return { actions: [], error: 'S/N generator vertikal dan horizontal tidak boleh sama.' };
  }
  return { actions, error: null };
};
