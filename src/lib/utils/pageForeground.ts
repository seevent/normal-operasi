// src/lib/utils/pageForeground.ts
// Jeda sebelum mengulang pengiriman yang terputus. Setelah Share, pengguna berpindah ke WhatsApp dan permintaan yang sedang
// berjalan bisa diputus; mengulang selagi halaman belum terlihat lagi (atau luring) hanya akan putus lagi.

const POLL_MS = 500;
/** Di komputer halaman bisa tetap tersembunyi sambil berjalan normal: jangan menunggu tanpa batas. */
const MAX_WAIT_MS = 30_000;

interface ForegroundDeps {
  /** Halaman terlihat dan perangkat daring. */
  isReady: () => boolean;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const browserDeps: ForegroundDeps = {
  isReady: () => document.visibilityState === 'visible' && navigator.onLine !== false,
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** Tunggu halaman terlihat dan daring (paling lama MAX_WAIT_MS), lalu beri jeda `delayMs` agar koneksi sempat pulih. */
export const waitForForeground = async (delayMs: number, deps: ForegroundDeps = browserDeps): Promise<void> => {
  const until = deps.now() + MAX_WAIT_MS;
  while (!deps.isReady() && deps.now() < until) await deps.sleep(POLL_MS);
  await deps.sleep(delayMs);
};

/** Jeda sebelum pengulangan ke-1, ke-2, dan ke-3. */
const RETRY_DELAYS_MS = [1_000, 3_000, 8_000] as const;

/** Percobaan pertama ditambah semua pengulangan. */
export const SEND_ATTEMPTS = RETRY_DELAYS_MS.length + 1;

export const waitBeforeRetry = (retry: number): Promise<void> =>
  waitForForeground(RETRY_DELAYS_MS[Math.min(retry, RETRY_DELAYS_MS.length) - 1]);
