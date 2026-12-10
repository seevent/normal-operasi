// src/lib/utils/kalibrasiAttachments.ts
// Lampiran foto Kalibrasi per peralatan: satu kolase di bawah tiap blok parameter (Access Control: satu per lokasi
// yang dicentang). Foto satu lampiran hanya dikirim ke aset Preventive MONTHLY peralatan dan lokasi itu, mis. foto
// X-Ray PSCP D titik 1 -> "X-Ray Kabin PSCP D No.1", foto Access Control BL E -> tiap pintu BL E1, BL E2, dst.
// Modul murni agar bisa diuji langsung.

import { matchKalibrasiToPreventive } from './kalibrasiPreventiveMatch.ts';
import type { KalibrasiEntryLike, MatchableAsset, PenempatanLike, UnmatchedItem } from './kalibrasiPreventiveMatch.ts';

/** Urutan blok parameter di form Kalibrasi (KalibrasiParameterFields); lampiran dan kolase WA mengikuti urutan ini. */
export const KALIBRASI_PARAM_ORDER = ['Extension Conveyor', 'X-Ray', 'WTMD', 'HHMD', 'Body Scanner', 'ETD', 'Access Control'] as const;

export interface KalibrasiAttachmentEntry extends KalibrasiEntryLike {
  id: number | string;
}

export interface KalibrasiAttachmentSlot {
  /** Kunci state lampiran: "{id entri}|{peralatan}" atau "{id entri}|Access Control|{lokasi}". */
  key: string;
  jenis: string;
  /** Lokasi Access Control untuk lampiran ini; null untuk peralatan lain. */
  acLokasi: string | null;
}

const orderOf = (jenis: string): number => {
  const i = (KALIBRASI_PARAM_ORDER as readonly string[]).indexOf(jenis);
  return i === -1 ? KALIBRASI_PARAM_ORDER.length : i;
};

/** Lampiran foto yang tampil untuk satu entri (lokasi) Kalibrasi, dalam urutan blok parameter. */
export const kalibrasiAttachmentSlots = (entry: KalibrasiAttachmentEntry): KalibrasiAttachmentSlot[] => {
  const peralatan = [...(entry.peralatan ?? [])]
    .map((jenis, i) => ({ jenis, i }))
    .sort((x, y) => orderOf(x.jenis) - orderOf(y.jenis) || x.i - y.i)
    .map((p) => p.jenis);
  const slots: KalibrasiAttachmentSlot[] = [];
  for (const jenis of peralatan) {
    if (jenis === 'Access Control') {
      for (const loc of entry.acLokasi ?? []) slots.push({ key: `${entry.id}|${jenis}|${loc}`, jenis, acLokasi: loc });
    } else {
      slots.push({ key: `${entry.id}|${jenis}`, jenis, acLokasi: null });
    }
  }
  return slots;
};

/** Entri yang dipersempit ke satu peralatan (dan satu lokasi Access Control) untuk pencocokan aset Preventive. */
export const attachmentMatchEntry = <E extends KalibrasiEntryLike>(entry: E, slot: KalibrasiAttachmentSlot): E => ({
  ...entry,
  peralatan: [slot.jenis],
  acLokasi: slot.acLokasi === null ? [] : [slot.acLokasi],
});

/** Isi satu lampiran di form: foto (maks. satu kolase) dan kolase/teks hasil LiveCollagePreview. */
export interface KalibrasiAttachmentState {
  photos: any[];
  autoCollageFile: File | null;
  collageAnnotation: any;
}

export const emptyKalibrasiAttachment = (): KalibrasiAttachmentState => ({
  photos: [],
  autoCollageFile: null,
  collageAnnotation: undefined,
});

export interface AttachmentJob<F> {
  entry: KalibrasiEntryLike;
  slot: KalibrasiAttachmentSlot;
  /** Berkas gambar yang dikirim untuk lampiran ini (kolase, atau satu foto). */
  files: readonly F[];
}

export interface AttachmentUploadPlan<A extends MatchableAsset, F> {
  /** Tiap aset dengan berkas yang harus diunggah ke sana, berurutan; satu aset muncul sekali. */
  uploads: Array<{ asset: A; files: F[] }>;
  unmatched: UnmatchedItem[];
}

/**
 * Pasangan aset Preventive <- berkas, per lampiran. Lampiran tanpa berkas dilewati. Bila dua lampiran mengenai aset
 * yang sama (lokasi sama di dua entri), berkas keduanya diunggah berurutan ke aset itu.
 */
export const planAttachmentUploads = <A extends MatchableAsset, F>(
  jobs: readonly AttachmentJob<F>[],
  assets: readonly A[],
  penempatan: readonly PenempatanLike[] = [],
): AttachmentUploadPlan<A, F> => {
  const byAsset = new Map<string, { asset: A; files: F[] }>();
  const unmatched: UnmatchedItem[] = [];
  const seenUnmatched = new Set<string>();
  for (const job of jobs) {
    if (job.files.length === 0) continue;
    const res = matchKalibrasiToPreventive([attachmentMatchEntry(job.entry, job.slot)], assets, penempatan);
    for (const asset of res.assets) {
      const row = byAsset.get(asset.equipmentNumber) ?? { asset, files: [] };
      row.files.push(...job.files);
      byAsset.set(asset.equipmentNumber, row);
    }
    for (const u of res.unmatched) {
      if (seenUnmatched.has(u.label)) continue;
      seenUnmatched.add(u.label);
      unmatched.push(u);
    }
  }
  return { uploads: [...byAsset.values()], unmatched };
};
