// src/store/useLaporanRiwayatStore.ts
// Laporan Perbaikan, Kegiatan, Kalibrasi untuk riwayat unit di tab Peralatan. Laporan belum punya kolom
// unit, jadi semua laporan tiga jenis ini dimuat sekali (Des 2026: ±790 baris) lalu dicocokkan di klien
// oleh unitHistoryMatch.ts. Dimuat per halaman 1000 baris (batas bawaan Supabase per permintaan).

import { create } from 'zustand';
import { supabase } from '../lib/supabaseClient';
import { RIWAYAT_JENIS, type LaporanRow } from '../lib/utils/unitHistoryMatch';

const COLUMNS =
  'id, tanggal, shift, jenis, waktu, lokasi, peralatan, kategori_maintenance, uraian, tindak_lanjut, status, teknisi, foto_urls, created_at';
const PAGE = 1000;

interface LaporanRiwayatState {
  rows: LaporanRow[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  fetchLaporan: (force?: boolean) => Promise<void>;
}

export const useLaporanRiwayatStore = create<LaporanRiwayatState>((set, get) => ({
  rows: [],
  loaded: false,
  loading: false,
  error: null,

  fetchLaporan: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true, error: null });
    try {
      const all: LaporanRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from('laporan_operasional')
          .select(COLUMNS)
          .in('jenis', [...RIWAYAT_JENIS])
          .order('tanggal', { ascending: false })
          .order('id', { ascending: true })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        all.push(...((data || []) as LaporanRow[]));
        if (!data || data.length < PAGE) break;
      }
      set({ rows: all, loaded: true, loading: false });
    } catch (err) {
      console.error('Gagal memuat riwayat laporan:', err);
      set({ loading: false, error: (err as Error)?.message || 'Gagal memuat riwayat laporan' });
    }
  },
}));
