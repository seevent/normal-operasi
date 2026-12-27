import React, { useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useMasterDataStore } from '../../../store/useMasterDataStore';
import type { PersonelRecord } from '../../../lib/services/personelService';
import { getErrorMessage } from '../../../lib/utils/errorUtils';
import { sayPet } from '../../../store/useAppStore';
import { PersonelSection, type Accent } from './PersonelSection';

interface UnitConfig {
  key: 'api' | 'ias';
  title: string;
  subtitle: string;
  accent: Accent;
  jabatan: string[];
  /** Nama unit di tabel `unit_kerja` Supabase — dipakai `savePersonelToSupabase`. */
  unitName: 'API T2' | 'OM/IAS T2';
}

const PERSONEL_UNITS: UnitConfig[] = [
  {
    key: 'api',
    title: 'Personel API T2',
    subtitle: 'Dipakai di laporan Kehadiran dan Initial Report.',
    accent: 'blue',
    jabatan: ['Supervisor', 'Engineer', 'Technician'],
    unitName: 'API T2',
  },
  {
    key: 'ias',
    title: 'Personel OM/IASS T2',
    subtitle: 'Dipakai di laporan Kehadiran dan Initial Report.',
    accent: 'teal',
    jabatan: ['Supervisor', 'Teknisi', 'Pembantu Teknisi'],
    unitName: 'OM/IAS T2',
  },
];

/**
 * Satu tab untuk kedua unit personel. Tiap unit tetap terpisah: daftar, urutan, dan tombol
 * simpannya sendiri-sendiri, karena masing-masing disimpan ke unit kerja yang berbeda.
 */
export const PersonelManager: React.FC = () => {
  const dataApiT2 = useMasterDataStore((s) => s.dataApiT2);
  const dataOmIasT2 = useMasterDataStore((s) => s.dataOmIasT2);
  const personelLoaded = useMasterDataStore((s) => s.personelLoaded);
  const fetchPersonel = useMasterDataStore((s) => s.fetchPersonel);
  const savePersonelToSupabase = useMasterDataStore((s) => s.savePersonelToSupabase);
  const [loading, setLoading] = useState(false);

  const sources: Record<UnitConfig['key'], PersonelRecord[]> = { api: dataApiT2, ias: dataOmIasT2 };
  const latest = (key: UnitConfig['key']): PersonelRecord[] => {
    const s = useMasterDataStore.getState();
    return key === 'api' ? s.dataApiT2 : s.dataOmIasT2;
  };

  // Daftar bawaan kode tidak boleh diedit: menyimpannya akan menimpa data asli.
  if (!personelLoaded) {
    const reload = async () => {
      setLoading(true);
      try {
        await fetchPersonel();
      } catch (err) {
        sayPet(`Gagal memuat data personel: ${getErrorMessage(err)}`, 'error');
      } finally {
        setLoading(false);
      }
    };
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6 text-center space-y-3">
        <p className="text-sm text-slate-600">Data personel belum termuat dari server, jadi belum bisa diubah.</p>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-lg inline-flex items-center gap-1.5"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Muat ulang
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {PERSONEL_UNITS.map((unit) => (
        <PersonelSection
          key={unit.key}
          title={unit.title}
          subtitle={unit.subtitle}
          accent={unit.accent}
          jabatanOptions={unit.jabatan}
          source={sources[unit.key]}
          onSave={async (rows, removedIds) => {
            await savePersonelToSupabase(rows, removedIds, unit.unitName);
            return latest(unit.key);
          }}
        />
      ))}
    </div>
  );
};
