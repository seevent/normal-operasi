import { create } from 'zustand';
import { 
  DEFAULT_DATA_API_T2, DEFAULT_DATA_OM_IAS_T2, DEFAULT_STORING_EQUIPMENTS, 
  DEFAULT_STORING_LOC_AC, DEFAULT_STORING_LOC_DEFAULT, DEFAULT_CHECKLIST_DATA,
  toTitleCase, sortPersonelByJabatan
} from '../lib/data/masterData';
import { supabase } from '../lib/supabaseClient';
import { setCloudinaryConfig, getCloudinaryConfig } from '../lib/services/cloudinaryService';
import { savePersonel, type PersonelRecord } from '../lib/services/personelService';
import { PmDisplaySettings } from '../lib/utils/pmScheduleParser';

export const DEFAULT_PM_DISPLAY_SETTINGS: PmDisplaySettings = {
  categories: {
    'PM Mingguan': true,
    'PM Bulanan': true,
  },
  types: {
    'X-Ray': true,
    'WTMD': true,
    'Body Scanner': true,
    'ETD': true,
    'Extension Conveyor': true,
    'Access Control': true,
  }
};

/** Mengembalikan `true` bila tulis ke Supabase berhasil. Pemanggil yang tidak peduli boleh mengabaikannya. */
const saveConfigToSupabase = async (key: string, data: any): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('master_configs')
      .upsert({ key, value: data, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) {
      console.error(`Error saving ${key} to Supabase:`, error);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`Error saving ${key} to Supabase:`, err);
    return false;
  }
};

interface MasterDataState {
  dataApiT2: any[];
  dataOmIasT2: any[];
  /** `false` selama daftar di atas masih data bawaan kode, belum dari server. */
  personelLoaded: boolean;
  /** Memuat personel dari server; melempar bila gagal. */
  fetchPersonel: () => Promise<void>;
  /** Menyimpan ke database lalu memuat ulang; melempar bila gagal. */
  savePersonelToSupabase: (data: PersonelRecord[], removedIds: string[], unitName: string) => Promise<void>;
  storingEquipments: string[];
  setStoringEquipments: (data: string[]) => void;
  storingLocAc: string[];
  setStoringLocAc: (data: string[]) => void;
  storingLocDefault: string[];
  setStoringLocDefault: (data: string[]) => void;
  checklistDataMaster: any[];
  /** Menyimpan lokal lebih dulu, lalu ke cloud. Hasilnya `false` bila penyimpanan cloud gagal. */
  setChecklistDataMaster: (data: any[]) => Promise<boolean>;
  /** Kunci unit X-Ray yang disembunyikan dari tab TIP (Config TIP). Kosong = semua tampil. */
  tipHiddenKeys: string[];
  /** Menyimpan lokal lebih dulu, lalu ke cloud. Hasilnya `false` bila penyimpanan cloud gagal. */
  setTipHiddenKeys: (keys: string[]) => Promise<boolean>;
  
  penempatanData: any[];
  setPenempatanData: (data: any[]) => void;
  unitPeralatanData: any[];
  setUnitPeralatanData: (data: any[]) => void;
  jenisPeralatanData: any[];
  setJenisPeralatanData: (data: any[]) => void;
  toggleKalibrasiEquipmentDb: (id: string, tampil: boolean) => Promise<void>;
  
  sparepartsData: any[];
  briefingSparepartIds: string[];
  fetchSparepartsData: () => Promise<void>;
  toggleBriefingSparepart: (id: string, checked: boolean) => Promise<void>;

  pmDisplaySettings: PmDisplaySettings;
  setPmDisplaySettings: (data: PmDisplaySettings) => void;
  togglePmCategorySetting: (cat: string, enabled: boolean) => Promise<void>;
  togglePmTypeSetting: (type: string, enabled: boolean) => Promise<void>;

  initializeSupabaseData: () => Promise<void>;
}

export const useMasterDataStore = create<MasterDataState>((set, get) => ({
  dataApiT2: sortPersonelByJabatan(DEFAULT_DATA_API_T2),
  dataOmIasT2: sortPersonelByJabatan(DEFAULT_DATA_OM_IAS_T2),
  personelLoaded: false,
  fetchPersonel: async () => {
    const { data, error } = await supabase
      .from('personel')
      .select('id, nik, nama, no_hp, jabatan, urutan, unit_kerja(nama)')
      .order('urutan', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw error;

    const ofUnit = (unitName: string) =>
      sortPersonelByJabatan(
        data
          .filter((p: any) => p.unit_kerja?.nama === unitName)
          .map((p, idx) => ({ id: p.id, nik: p.nik || '', name: toTitleCase(p.nama), phone: p.no_hp || '', jabatan: p.jabatan || '', dbOrder: p.urutan ?? idx }))
      );
    set({ dataApiT2: ofUnit('API T2'), dataOmIasT2: ofUnit('OM/IAS T2'), personelLoaded: true });
  },
  savePersonelToSupabase: async (data, removedIds, unitName) => {
    await savePersonel(supabase, data, removedIds, unitName);
    try {
      await get().fetchPersonel();
    } catch {
      throw new Error('Perubahan sudah tersimpan, tetapi daftar gagal dimuat ulang. Muat ulang halaman.');
    }
  },
  storingEquipments: DEFAULT_STORING_EQUIPMENTS,
  setStoringEquipments: (data) => {
    saveConfigToSupabase('master_storing_equip', data);
    set({ storingEquipments: data });
  },
  storingLocAc: DEFAULT_STORING_LOC_AC,
  setStoringLocAc: (data) => {
    saveConfigToSupabase('master_storing_loc_ac', data);
    set({ storingLocAc: data });
  },
  storingLocDefault: DEFAULT_STORING_LOC_DEFAULT,
  setStoringLocDefault: (data) => {
    saveConfigToSupabase('master_storing_loc_default', data);
    set({ storingLocDefault: data });
  },
  checklistDataMaster: DEFAULT_CHECKLIST_DATA,
  setChecklistDataMaster: async (data) => {
    set({ checklistDataMaster: data });
    return saveConfigToSupabase('master_checklist', data);
  },
  tipHiddenKeys: [],
  setTipHiddenKeys: async (keys) => {
    set({ tipHiddenKeys: keys });
    return saveConfigToSupabase('master_tip_hidden', keys);
  },

  penempatanData: [],
  setPenempatanData: (data) => set({ penempatanData: data }),
  unitPeralatanData: [],
  setUnitPeralatanData: (data) => set({ unitPeralatanData: data }),
  jenisPeralatanData: [],
  setJenisPeralatanData: (data) => set({ jenisPeralatanData: data }),
  toggleKalibrasiEquipmentDb: async (id: string, tampil: boolean) => {
    try {
      const { error } = await supabase.from('jenis_peralatan').update({ tampil_di_kalibrasi: tampil }).eq('id', id);
      if (!error) {
        set((state) => ({
          jenisPeralatanData: state.jenisPeralatanData.map((j) => j.id === id ? { ...j, tampil_di_kalibrasi: tampil } : j)
        }));
      } else {
        console.error('Gagal memperbarui config kalibrasi', error);
      }
    } catch (err) {
      console.error(err);
    }
  },

  sparepartsData: [],
  briefingSparepartIds: [],

  fetchSparepartsData: async () => {
    try {
      const { data: spData, error } = await supabase
        .from('spareparts')
        .select(`
          *,
          tipe_peralatan ( id, nama ),
          stock_mutations ( qty, mutation_type )
        `)
        .order('name', { ascending: true });

      if (!error && spData) {
        const formatted = spData.map((item: any) => {
          const mutations = item.stock_mutations || [];
          const stock = mutations.reduce((acc: number, m: any) => {
            const mType = (m.mutation_type || '').toLowerCase();
            if (mType === 'masuk' || mType === 'in') return acc + (m.qty || 0);
            if (mType === 'keluar' || mType === 'out') return acc - (m.qty || 0);
            return acc;
          }, 0);

          return {
            ...item,
            tipe_nama: item.tipe_peralatan?.nama || '-',
            current_stock: stock
          };
        });
        set({ sparepartsData: formatted });
      }

      const { data: cfgData } = await supabase
        .from('master_configs')
        .select('value')
        .eq('key', 'briefing_spareparts')
        .maybeSingle();

      if (cfgData && cfgData.value && Array.isArray(cfgData.value)) {
        set({ briefingSparepartIds: cfgData.value });
      }
    } catch (err) {
      console.error('Error fetching spareparts:', err);
    }
  },

  toggleBriefingSparepart: async (id: string, checked: boolean) => {
    const current = get().briefingSparepartIds || [];
    let next: string[];
    if (checked) {
      next = current.includes(id) ? current : [...current, id];
    } else {
      next = current.filter(i => i !== id);
    }
    set({ briefingSparepartIds: next });
    await saveConfigToSupabase('briefing_spareparts', next);
  },

  pmDisplaySettings: DEFAULT_PM_DISPLAY_SETTINGS,
  setPmDisplaySettings: (data) => {
    set({ pmDisplaySettings: data });
    saveConfigToSupabase('pm_display_settings', data);
  },
  togglePmCategorySetting: async (cat, enabled) => {
    const current = get().pmDisplaySettings;
    const next: PmDisplaySettings = {
      ...current,
      categories: { ...(current.categories || {}), [cat]: enabled }
    };
    set({ pmDisplaySettings: next });
    await saveConfigToSupabase('pm_display_settings', next);
  },
  togglePmTypeSetting: async (type, enabled) => {
    const current = get().pmDisplaySettings;
    const next: PmDisplaySettings = {
      ...current,
      types: { ...(current.types || {}), [type]: enabled }
    };
    set({ pmDisplaySettings: next });
    await saveConfigToSupabase('pm_display_settings', next);
  },

  initializeSupabaseData: async () => {
    try {
      if (get().fetchSparepartsData) {
        await get().fetchSparepartsData();
      }
      // 1. Fetch Relasional Data dari Supabase (Penempatan Peralatan)
      const { data, error } = await supabase
        .from('penempatan_peralatan')
        .select(`
          id,
          id_unit,
          tipe_peralatan ( nama, varian, jenis_peralatan ( nama ) ),
          unit_peralatan ( id, serial_number, milik, status, no_sertifikasi, tahun_instalasi, ampere, kode_sumber, catatan, foto_url, foto_sn_url ),
          lokasi ( nama ),
          titik_lokasi ( nomor )
        `);
        
      if (error) {
        console.warn('Gagal memuat data Supabase penempatan.', error.message);
      } else if (data && data.length > 0) {
        set({ penempatanData: data });
      }

      // 1.2 Fetch Unit Peralatan
      const { data: unitData, error: unitError } = await supabase
        .from('unit_peralatan')
        .select(`
          *,
          tipe_peralatan ( id, nama, varian, jenis_peralatan ( id, nama ) )
        `)
        .order('created_at', { ascending: false });
      if (!unitError && unitData) {
        set({ unitPeralatanData: unitData });
      }

      // 1.5 Fetch Jenis Peralatan
      const { data: jenisData, error: jenisError } = await supabase
        .from('jenis_peralatan')
        .select('id, nama, tampil_di_kalibrasi')
        .order('nama');
      if (!jenisError && jenisData) {
        set({ jenisPeralatanData: jenisData });
      }

      // 2. Fetch Data Personel & NIK dari Supabase
      await get().fetchPersonel().catch((err) => console.warn('Gagal memuat data personel.', err));

      // 3. Fetch Master Configs dari Supabase (JSONB)
      const { data: configsData, error: configsError } = await supabase
        .from('master_configs')
        .select('key, value');

      if (!configsError && configsData) {
        configsData.forEach(config => {
          switch(config.key) {
            case 'cloudinary_config':
              if (config.value?.cloudName && config.value?.uploadPreset) {
                setCloudinaryConfig(config.value.cloudName, config.value.uploadPreset, false);
              }
              break;
            case 'master_checklist': set({ checklistDataMaster: config.value }); break;
            case 'master_storing_equip': set({ storingEquipments: config.value }); break;
            case 'master_storing_loc_ac': set({ storingLocAc: config.value }); break;
            case 'master_storing_loc_default': set({ storingLocDefault: config.value }); break;
            case 'master_tip_hidden':
              set({ tipHiddenKeys: Array.isArray(config.value) ? config.value.filter((k: unknown) => typeof k === 'string') : [] });
              break;
            case 'briefing_spareparts': set({ briefingSparepartIds: config.value }); break;
            case 'pm_display_settings':
              if (config.value) {
                set({
                  pmDisplaySettings: {
                    categories: { ...DEFAULT_PM_DISPLAY_SETTINGS.categories, ...(config.value.categories || {}) },
                    types: { ...DEFAULT_PM_DISPLAY_SETTINGS.types, ...(config.value.types || {}) }
                  }
                });
              }
              break;
          }
        });

        // Auto-seed ke Supabase jika database belum memiliki key cloudinary_config tapi lokal memiliki
        const hasCloudinary = configsData.some(c => c.key === 'cloudinary_config');
        if (!hasCloudinary) {
          const local = getCloudinaryConfig();
          if (local.cloudName && local.uploadPreset) {
            saveConfigToSupabase('cloudinary_config', local);
          }
        }
      }

    } catch (err) {
      console.warn('Koneksi Supabase belum terkonfigurasi dengan benar.', err);
    }
  }
}));
