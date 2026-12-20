import { create } from 'zustand';
import type { ShareItem } from '../lib/utils/shareBatches';
import type { ShareFailure } from '../lib/utils/shareFlow';

/**
 * Nada pesan yang ditampilkan maskot. Menentukan warna balon dialog dan
 * seberapa lama pesan bertahan sebelum hilang sendiri.
 */
export type PetTone = 'info' | 'success' | 'warning' | 'error' | 'cheer';

export interface PetMessage {
  /** Dipakai sebagai key React agar balon beranimasi ulang tiap pesan baru. */
  id: number;
  text: string;
  tone: PetTone;
  /** 0 berarti pesan bertahan sampai ditutup manual. */
  durationMs: number;
}

const DEFAULT_DURATION_MS: Record<PetTone, number> = {
  info: 4500,
  success: 4000,
  cheer: 7000,
  warning: 7000,
  // Kegagalan tidak boleh hilang diam-diam sebelum sempat dibaca.
  error: 0,
};

interface AppState {
  activeTab: string;
  setActiveTab: (tab: string) => void;

  /**
   * Permintaan membuka Data › Manajemen Aset › Unit Peralatan dengan kotak cari terisi
   * (mis. S/N dari tab Peralatan). Bertahan sampai Unit Peralatan terpasang, jadi tetap
   * berlaku bila pengguna harus login dulu. `null` berarti tidak ada permintaan.
   */
  dataUnitSearch: string | null;
  openDataUnit: (search: string) => void;
  clearDataUnitSearch: () => void;
  isCopied: boolean;
  setIsCopied: (val: boolean) => void;

  /**
   * Kanal tunggal pesan maskot. Service dan tab memanggil `sayPet`, maskot
   * hanya membaca state ini — sehingga maskot tidak perlu mengenal satu per
   * satu modul yang melaporkan sesuatu.
   */
  petMessage: PetMessage | null;
  sayPet: (text: string, tone?: PetTone, durationMs?: number) => void;
  clearPetMessage: () => void;

  /**
   * Tinggi (px) area di dasar layar yang sedang dipakai elemen lain, misalnya bilah
   * simpan yang menempel. Maskot bergeser ke atasnya agar tidak menelan ketukan pada
   * tombol di bawahnya, lalu kembali ke posisi pilihan pengguna setelah area itu bebas.
   */
  bottomInset: number;
  setBottomInset: (px: number) => void;

  /**
   * Kiriman WhatsApp yang belum terkirim. Tiap kiriman butuh ketukan baru dari pengguna,
   * jadi dikirim lewat tombol di PendingShareBar.
   */
  pendingShareBatches: ShareItem[];
  setPendingShareBatches: (batches: ShareItem[]) => void;
  /** Kiriman campur foto + video terakhir; bila WhatsApp menolaknya, pengguna bisa mengirim ulang terpisah. */
  shareRetry: ShareItem | null;
  setShareRetry: (item: ShareItem | null) => void;
  /** Kiriman terdepan ditolak peramban pada percobaan terakhir; kiriman tetap di antrean. */
  shareFailure: ShareFailure | null;
  /** Kiriman terdepan sudah dicoba tetapi peramban belum melaporkan selesai (di iOS bisa tidak pernah). */
  shareAttempted: boolean;
  setShareState: (patch: Partial<Pick<AppState, 'pendingShareBatches' | 'shareRetry' | 'shareFailure' | 'shareAttempted'>>) => void;
}

let petMessageCounter = 0;

export const useAppStore = create<AppState>((set) => ({
  activeTab: 'initial',
  setActiveTab: (tab) => set({ activeTab: tab }),

  dataUnitSearch: null,
  openDataUnit: (search) => set({ dataUnitSearch: search, activeTab: 'data' }),
  clearDataUnitSearch: () => set({ dataUnitSearch: null }),
  isCopied: false,
  setIsCopied: (val) => set({ isCopied: val }),

  petMessage: null,
  sayPet: (text, tone = 'info', durationMs) =>
    set((state) => {
      // Kabar sukses simpan di latar belakang tidak boleh menimpa penyemangat yang sedang tampil.
      if (tone === 'success' && state.petMessage?.tone === 'cheer') return state;
      return {
        petMessage: {
          id: ++petMessageCounter,
          text,
          tone,
          durationMs: durationMs ?? DEFAULT_DURATION_MS[tone],
        },
      };
    }),
  clearPetMessage: () => set({ petMessage: null }),

  bottomInset: 0,
  setBottomInset: (px) => set({ bottomInset: Math.max(0, Math.round(px)) }),

  pendingShareBatches: [],
  setPendingShareBatches: (batches) => set({ pendingShareBatches: batches }),
  shareRetry: null,
  setShareRetry: (item) => set({ shareRetry: item }),
  shareFailure: null,
  shareAttempted: false,
  setShareState: (patch) => set(patch),
}));

/**
 * Pintasan untuk memanggil maskot dari luar komponen React (service layer,
 * callback asinkron latar belakang, dan sejenisnya).
 */
export const sayPet = (text: string, tone?: PetTone, durationMs?: number) =>
  useAppStore.getState().sayPet(text, tone, durationMs);
