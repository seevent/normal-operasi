// src/lib/utils/storingPreventiveCopy.ts
// Bagian murni dari penyalinan foto arsip (Storing, Kalibrasi) ke aset Preventive: potong permintaan, ulangi yang gagal, dan pesan ringkas.

import { MAX_COPY_ASSETS, MAX_PHOTOS_PER_ASSET } from '../data/preventiveTypes.ts';
import type { CopyItem } from '../data/preventiveTypes.ts';

type Limiter = <T>(task: () => Promise<T>) => Promise<T>;
const noLimit: Limiter = (task) => task();

interface RetryPlan {
  /** Jumlah percobaan seluruhnya, termasuk yang pertama. */
  attempts: number;
  /** Dijalankan sebelum pengulangan ke-n (mulai 1), mis. menunggu halaman terlihat lagi. */
  beforeRetry: (retry: number) => Promise<void>;
}
const RETRY_ONCE: RetryPlan = { attempts: 2, beforeRetry: async () => {} };

/**
 * Salin ke semua aset lewat permintaan berisi paling banyak MAX_COPY_ASSETS aset. Yang gagal diulang menurut `retry`: di server aset
 * yang ternyata sudah berisi foto itu dibalas `skipped`, jadi pengulangan tidak menggandakan foto. Hasil berurutan seperti masukan.
 */
export const copyInChunks = async (
  equipmentNumbers: readonly string[],
  request: (chunk: string[]) => Promise<CopyItem[]>,
  limit: Limiter = noLimit,
  retry: RetryPlan = RETRY_ONCE,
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
  for (let n = 1; n < retry.attempts; n++) {
    const failed = equipmentNumbers.filter((x) => done.get(x)?.status === 'failed');
    if (failed.length === 0) break;
    await retry.beforeRetry(n);
    await run(failed);
  }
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

export interface StoringCopyCounts {
  saved: number;
  /** Bagian dari `saved` yang sebelumnya sudah berfoto. */
  added: number;
  /** Foto yang sama persis sudah ada di aset itu. */
  same: number;
  /** Sudah MAX_PHOTOS_PER_ASSET foto. */
  full: number;
  failed: readonly string[];
}

const copyMessage = (subject: string, period: 'Daily' | 'Monthly', r: StoringCopyCounts): StoringMessage => {
  if (r.failed.length > 0) {
    return {
      text: `${subject} gagal masuk ke ${r.failed.length} aset Preventive ${period} (${r.failed.join(', ')}), ${r.saved} tersimpan. Buka tab Preventive lalu tekan Retry.`,
      tone: 'error',
    };
  }
  const notes = [
    r.same > 0 ? `${r.same} aset sudah punya foto yang sama, tidak digandakan.` : '',
    r.full > 0 ? `${r.full} aset sudah berisi ${MAX_PHOTOS_PER_ASSET} foto, tidak ditambah.` : '',
  ].filter(Boolean).join(' ');
  const tone = r.full > 0 ? 'warning' : r.saved > 0 ? 'success' : 'info';
  if (r.saved === 0) return { text: `${subject}: ${notes}`, tone };
  const added = r.added > 0 ? `, ${r.added} di antaranya sebagai foto tambahan` : '';
  return { text: `${subject} masuk ke ${r.saved} aset Preventive ${period}${added}.${notes ? ` ${notes}` : ''}`, tone };
};

/** Ringkasan satu peralatan Storing, berapa pun jumlah asetnya. */
export const storingCopyMessage = (equip: string, r: StoringCopyCounts): StoringMessage => copyMessage(`Foto Storing ${equip}`, 'Daily', r);

/** Ringkasan satu laporan Kalibrasi. */
export const kalibrasiCopyMessage = (r: StoringCopyCounts): StoringMessage => copyMessage('Foto kalibrasi', 'Monthly', r);

/** Foto arsip bisa jatuh ke penyimpanan cadangan Supabase; server hanya menyalin dari Cloudinary. */
export const isCloudinaryImageUrl = (url: string | null | undefined): url is string =>
  !!url && url.startsWith('https://res.cloudinary.com/') && url.includes('/image/upload/');
