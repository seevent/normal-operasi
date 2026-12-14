import assert from 'node:assert/strict';
import test from 'node:test';
import { supabase } from '../src/lib/supabaseClient.ts';
import { fetchOnDutyPersonnel, fetchOnDutyPersonnelAt } from '../src/lib/services/operationalReportService.ts';

// Baris jadwal_shift tiruan: satu orang per status kehadiran, semuanya shift M tanggal yang sama.
const rows = ['Hadir', 'Izin', 'Sakit', 'Cuti', 'Off', 'Libur', 'Dinas Luar', null].map((status, i) => ({
  id: i + 1,
  shift: 'M',
  status_kehadiran: status,
  personel: { id: `p${i}`, nama: `Personel ${status ?? 'Kosong'}`, jabatan: '', unit_kerja: { nama: 'API T2' } },
}));

const stubJadwal = (t) => {
  const original = supabase.from;
  t.after(() => { supabase.from = original; });
  supabase.from = () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      neq: () => Promise.resolve({ data: rows, error: null }),
    };
    return chain;
  };
};

const hadirNames = ['Personel Hadir', 'Personel Dinas Luar', 'Personel Kosong'];

test('fetchOnDutyPersonnel (Initial Report & Perbaikan) tidak memuat personel Izin/Sakit/Cuti/Off/Libur', async (t) => {
  stubJadwal(t);
  const list = await fetchOnDutyPersonnel('2026-12-14', 'M');
  assert.deepEqual(list.map(p => p.fullName).sort(), [...hadirNames].sort());
});

test('fetchOnDutyPersonnelAt (BA Serah Terima) tidak memuat personel Izin', async (t) => {
  stubJadwal(t);
  const { list } = await fetchOnDutyPersonnelAt('2026-12-14', '23:00');
  assert.equal(list.some(p => p.fullName === 'Personel Izin'), false);
  assert.deepEqual(list.map(p => p.fullName).sort(), [...hadirNames].sort());
});
