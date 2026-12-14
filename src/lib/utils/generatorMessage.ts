// src/lib/utils/generatorMessage.ts
// Blok "☢️ Penggantian Generator" untuk pesan WA Perbaikan dan Kegiatan, plus aturan form generator.
// Blok hanya dibuat bila switch Ganti Generator menyala; pesan tanpa penggantian tetap sama persis.
// S/N tabung dan kode sumber Bapeten sengaja TIDAK masuk pesan WA (keputusan pengguna).
// Modul murni tanpa akses store/jaringan supaya bisa diuji langsung.

export const GENERATOR_POSISI = ['Vertikal', 'Horizontal'] as const;
export type GeneratorPosisi = (typeof GENERATOR_POSISI)[number];
export type KondisiLama = 'Rusak' | 'Normal';

export interface GeneratorGantiItem {
  posisi: GeneratorPosisi;
  /** S/N generator yang sedang tercatat di posisi itu; kosong = belum tercatat. */
  snLama?: string | null;
  snBaru: string;
  kondisiLama: KondisiLama;
  catatan?: string | null;
  /** S/N baru pernah terpasang di posisi yang sama pada unit ini. */
  dipasangKembali?: boolean;
  /** Lokasi unit lain tempat S/N baru sedang tercatat (akan dilepas otomatis), mis. "PSCP E 3". */
  dipindahDari?: string | null;
}

export interface GeneratorGantiInfo {
  /** Lokasi unit X-Ray, mis. "PSCP E 2". */
  lokasiUnit: string;
  snUnit?: string | null;
  items: GeneratorGantiItem[];
}

const clean = (v?: string | null) => String(v ?? '').trim();

/** Blok pesan WA; string kosong bila tidak ada item. Beberapa unit: satu blok per unit, dipisah baris kosong. */
export const formatGeneratorBlock = (info?: GeneratorGantiInfo | GeneratorGantiInfo[] | null): string => {
  if (Array.isArray(info)) return info.map(i => formatGeneratorBlock(i)).filter(Boolean).join('\n\n');
  if (!info || !info.items?.length) return '';
  const snUnit = clean(info.snUnit);
  const lokasi = clean(info.lokasiUnit);
  const judul = `☢️ Penggantian Generator X-Ray${lokasi ? ` ${lokasi}` : ''}${snUnit ? ` (S/N unit ${snUnit})` : ''} :`;
  const ordered = [...info.items].sort((a, b) => GENERATOR_POSISI.indexOf(a.posisi) - GENERATOR_POSISI.indexOf(b.posisi));
  const lines = ordered.flatMap(item => {
    const keterangan: string[] = [];
    if (item.dipasangKembali) keterangan.push('dipasang kembali');
    if (clean(item.dipindahDari)) keterangan.push(`dipindah dari ${clean(item.dipindahDari)}`);
    keterangan.push(`lama: ${item.kondisiLama}`);
    const out = [`• ${item.posisi} : ${clean(item.snLama) || '(belum tercatat)'} ➜ ${clean(item.snBaru) || '-'} (${keterangan.join('; ')})`];
    if (clean(item.catatan)) out.push(`  Catatan : ${clean(item.catatan)}`);
    return out;
  });
  return [judul, ...lines].join('\n');
};

export interface GeneratorFormBlock {
  posisi: GeneratorPosisi;
  sn: string;
  snTabung: string;
  hasFoto: boolean;
  kondisiLama: KondisiLama;
  catatan: string;
}

export interface GeneratorFormState {
  aktif: boolean;
  unitId: string | null;
  blocks: GeneratorFormBlock[];
}

/** Daftar pesan galat form generator; kosong = boleh dikirim. */
export const validateGeneratorForm = (state: GeneratorFormState): string[] => {
  if (!state.aktif) return [];
  const errors: string[] = [];
  if (!state.unitId) errors.push('Unit X-Ray belum dipilih.');
  if (!state.blocks.length) errors.push('Pilih generator yang diganti (Vertikal / Horizontal).');
  const seen = new Set<string>();
  for (const b of state.blocks) {
    const sn = clean(b.sn);
    const pos = b.posisi.toLowerCase();
    if (!sn) errors.push(`S/N generator ${pos} wajib diisi!`);
    if (!b.hasFoto) errors.push(`Foto generator ${pos} wajib diunggah!`);
    if (sn) {
      const key = sn.toUpperCase();
      if (seen.has(key)) errors.push('S/N generator yang sama tidak boleh dipakai untuk dua posisi.');
      seen.add(key);
    }
  }
  return errors;
};

/** S/N generator baru yang dipakai di lebih dari satu unit dalam satu laporan. */
export const duplicateSnAcrossUnits = (entries: Array<{ lokasiLabel: string; sns: string[] }>): string[] => {
  const dipakai = new Map<string, string[]>();
  for (const e of entries) {
    for (const sn of new Set(e.sns.map(x => clean(x).toUpperCase()).filter(Boolean))) {
      dipakai.set(sn, [...(dipakai.get(sn) || []), e.lokasiLabel]);
    }
  }
  return [...dipakai].filter(([, lok]) => lok.length > 1).map(([sn, lok]) => `S/N ${sn} dipakai di lebih dari satu unit (${lok.join(', ')}).`);
};

/** Jenis peralatan yang punya generator (Mirroring X-Ray tidak termasuk). */
export const isXRayJenis = (jenis?: string | null): boolean => clean(jenis) === 'X-Ray';
