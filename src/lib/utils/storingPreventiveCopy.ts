// src/lib/utils/storingPreventiveCopy.ts
// Bagian murni dari penyalinan foto Storing ke banyak aset Preventive: potong permintaan, ulangi yang gagal sekali, dan pesan ringkas.

import { MAX_COPY_ASSETS } from '../data/preventiveTypes.ts';
import type { CopyItem } from '../data/preventiveTypes.ts';

type Limiter = <T>(task: () => Promise<T>) => Promise<T>;
const noLimit: Limiter = (task) => task();

/**
 * Salin ke semua aset lewat permintaan berisi paling banyak MAX_COPY_ASSETS aset. Yang gagal dicoba sekali lagi: di server aset
 * yang ternyata sudah tercatat dibalas `skipped`, jadi pengulangan tidak menggandakan foto. Hasil berurutan seperti masukan.
 */
export const copyInChunks = async (
  equipmentNumbers: readonly string[],
  request: (chunk: string[]) => Promise<CopyItem[]>,
  limit: Limiter = noLimit,
): Promise<CopyItem[]> => {
  const done = new Map<string, CopyItem>();
  const run = async (list: readonly string[]) => {
    const chunks: string[][] = [];
    for (let i = 0; i < list.length; i += MAX_COPY_ASSETS) chunks.push(list.slice(i, i + MAX_COPY_ASSETS));
    await Promise.all(
      chunks.map(async (chunk) => {
        let error = 'Foto gagal disalin. Coba lagi.';
        let items: CopyItem[] = [];
        try {
          items = await limit(() => request(chunk));
        } catch (e) {
          if (e instanceof Error && e.message) error = e.message;
        }
        const byNumber = new Map(items.map((x) => [x.equipmentNumber, x]));
        for (const n of chunk) done.set(n, byNumber.get(n) ?? { equipmentNumber: n, status: 'failed', error });
      }),
    );
  };
  await run(equipmentNumbers);
  const failed = equipmentNumbers.filter((n) => done.get(n)?.status === 'failed');
  if (failed.length > 0) await run(failed);
  return equipmentNumbers.map((n) => done.get(n) as CopyItem);
};

export interface StoringMessage {
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

const TONE_ORDER: ReadonlyArray<StoringMessage['tone']> = ['error', 'warning', 'success', 'info'];

/** Maskot hanya menampilkan satu pesan: gabungkan semua peralatan, yang gagal di depan, agar tidak tertimpa kabar sukses. */
export const combineStoringMessages = (messages: ReadonlyArray<StoringMessage | null>): StoringMessage | null => {
  const list = messages.filter((m): m is StoringMessage => !!m).sort((x, y) => TONE_ORDER.indexOf(x.tone) - TONE_ORDER.indexOf(y.tone));
  return list.length > 0 ? { text: list.map((m) => m.text).join(' '), tone: list[0].tone } : null;
};

/** Ringkasan satu peralatan, berapa pun jumlah asetnya. */
export const storingCopyMessage = (equip: string, result: { saved: number; already: number; failed: readonly string[] }): StoringMessage => {
  const already = `${result.already} aset sudah berfoto, tidak ditimpa.`;
  if (result.failed.length > 0) {
    return {
      text: `Foto Storing ${equip} gagal masuk ke ${result.failed.length} aset Preventive Daily (${result.failed.join(', ')}), ${result.saved} tersimpan. Buka tab Preventive lalu tekan Retry.`,
      tone: 'error',
    };
  }
  if (result.saved === 0) return { text: `Foto Storing ${equip} tidak ditambahkan ke Preventive Daily: ${already}`, tone: 'info' };
  return { text: `Foto Storing ${equip} masuk ke ${result.saved} aset Preventive Daily.${result.already > 0 ? ` ${already}` : ''}`, tone: 'success' };
};

/** Foto arsip bisa jatuh ke penyimpanan cadangan Supabase; server hanya menyalin dari Cloudinary. */
export const isCloudinaryImageUrl = (url: string | null | undefined): url is string =>
  !!url && url.startsWith('https://res.cloudinary.com/') && url.includes('/image/upload/');
