// src/store/useGeneratorStore.ts
// Baris generator_unit (aktif + riwayat) untuk tab Generator, Perbaikan, Kegiatan, dan Data.
// Tabel kecil (paling banyak beberapa ratus baris), jadi dimuat utuh sekali lalu dimuat ulang setelah menyimpan.
// Penulisan hanya lewat fungsi server ganti_generator / isi_generator_awal (tabel hanya SELECT untuk klien).

import { create } from 'zustand';
import { supabase } from '../lib/supabaseClient';
import type { GeneratorRow } from '../lib/utils/generatorUnit';

const GENERATOR_COLUMNS =
  'id, id_unit, posisi, serial_number, sn_tabung, foto_url, dipasang_pada, dipasang_kembali, sumber, id_laporan, teknisi, dilepas_pada, kondisi_dilepas, catatan_dilepas, dipindah_ke_unit, dilepas_oleh_laporan';

interface GeneratorState {
  rows: GeneratorRow[];
  loaded: boolean;
  loading: boolean;
  error: string | null;
  fetchGenerators: (force?: boolean) => Promise<void>;
}

export const useGeneratorStore = create<GeneratorState>((set, get) => ({
  rows: [],
  loaded: false,
  loading: false,
  error: null,

  fetchGenerators: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true, error: null });
    try {
      const { data, error } = await supabase
        .from('generator_unit')
        .select(GENERATOR_COLUMNS)
        .order('dipasang_pada', { ascending: false })
        .limit(5000);
      if (error) throw error;
      set({ rows: (data || []) as GeneratorRow[], loaded: true, loading: false });
    } catch (err) {
      console.error('Gagal memuat data generator:', err);
      set({ loading: false, error: (err as Error)?.message || 'Gagal memuat data generator' });
    }
  },
}));
