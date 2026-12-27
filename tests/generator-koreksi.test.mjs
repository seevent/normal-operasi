import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialGeneratorDrafts, planGeneratorEdits } from '../src/lib/utils/generatorKoreksi.ts';

const U = 'unit-1';
const row = (over) => ({ id: 'g1', id_unit: U, posisi: 'Vertikal', serial_number: 'GEN-A', sn_tabung: 'TB-A', foto_url: 'https://x/a.jpg', dipasang_pada: '2026-12-01', sumber: 'data_awal', dilepas_pada: null, ...over });
const rows = [
  row(),
  row({ id: 'g0', serial_number: 'GEN-LAMA', posisi: 'Horizontal', dilepas_pada: '2026-11-01', kondisi_dilepas: 'Rusak' }),
];
const FILE = { name: 'foto.jpg' };
// Kedua posisi tercatat: keadaan normal, S/N generator wajib di dua posisi.
const LENGKAP = [rows[0], row({ id: 'g2', posisi: 'Horizontal', serial_number: 'GEN-H', sn_tabung: null, foto_url: 'https://x/h.jpg' })];

test('draft awal berisi S/N generator yang sedang terpasang, posisi kosong tetap kosong', () => {
  assert.deepEqual(initialGeneratorDrafts(rows, U), { Vertikal: { sn: 'GEN-A', snTabung: 'TB-A', file: null }, Horizontal: { sn: '', snTabung: '', file: null } });
  assert.deepEqual(initialGeneratorDrafts(rows, null), { Vertikal: { sn: '', snTabung: '', file: null }, Horizontal: { sn: '', snTabung: '', file: null } });
});

test('tanpa perubahan tidak menghasilkan langkah simpan', () => {
  assert.deepEqual(planGeneratorEdits(LENGKAP, U, initialGeneratorDrafts(LENGKAP, U)), { actions: [], error: null });
});

test('ubah S/N generator aktif → koreksi dengan foto dan S/N tabung lama', () => {
  const d = initialGeneratorDrafts(LENGKAP, U);
  d.Vertikal.sn = '  GEN-A2 ';
  assert.deepEqual(planGeneratorEdits(LENGKAP, U, d), {
    actions: [{ kind: 'koreksi', posisi: 'Vertikal', id: 'g1', sn: 'GEN-A2', snTabung: 'TB-A', fotoUrl: 'https://x/a.jpg', file: null }],
    error: null,
  });
});

test('ganti foto saja → koreksi dengan S/N sama dan file baru', () => {
  const d = initialGeneratorDrafts(LENGKAP, U);
  d.Vertikal.file = FILE;
  assert.deepEqual(planGeneratorEdits(LENGKAP, U, d).actions, [{ kind: 'koreksi', posisi: 'Vertikal', id: 'g1', sn: 'GEN-A', snTabung: 'TB-A', fotoUrl: 'https://x/a.jpg', file: FILE }]);
});

test('S/N tabung saja: diisi, diubah, atau dikosongkan → koreksi', () => {
  const plan = (posisi, snTabung) => {
    const d = initialGeneratorDrafts(LENGKAP, U);
    d[posisi].snTabung = snTabung;
    const { actions, error } = planGeneratorEdits(LENGKAP, U, d);
    assert.equal(error, null);
    return actions.map((a) => [a.kind, a.posisi, a.sn, a.snTabung]);
  };
  assert.deepEqual(plan('Horizontal', ' TB-H '), [['koreksi', 'Horizontal', 'GEN-H', 'TB-H']]);
  assert.deepEqual(plan('Vertikal', 'TB-A2'), [['koreksi', 'Vertikal', 'GEN-A', 'TB-A2']]);
  assert.deepEqual(plan('Vertikal', ''), [['koreksi', 'Vertikal', 'GEN-A', '']]);
  assert.deepEqual(plan('Vertikal', ' TB-A '), []);
});

test('S/N generator wajib di kedua posisi; posisi belum tercatat juga wajib foto', () => {
  const err = (rs, patch = {}) => {
    const d = initialGeneratorDrafts(rs, U);
    for (const [p, v] of Object.entries(patch)) Object.assign(d[p], v);
    return planGeneratorEdits(rs, U, d);
  };
  assert.deepEqual(err(LENGKAP, { Vertikal: { sn: '   ' } }), { actions: [], error: 'Wajib diisi: S/N generator vertikal.' });
  assert.equal(err(rows).error, 'Wajib diisi: S/N generator horizontal, foto generator horizontal.');
  assert.equal(err(rows, { Horizontal: { sn: 'GEN-H' } }).error, 'Wajib diisi: foto generator horizontal.');
  assert.equal(err(rows, { Horizontal: { file: FILE } }).error, 'Wajib diisi: S/N generator horizontal.');
  assert.equal(err([]).error, 'Wajib diisi: S/N generator vertikal, foto generator vertikal, S/N generator horizontal, foto generator horizontal.');
  assert.deepEqual(err(rows, { Horizontal: { sn: 'GEN-H', snTabung: ' TB-H ', file: FILE } }), {
    actions: [{ kind: 'isi_awal', posisi: 'Horizontal', sn: 'GEN-H', snTabung: 'TB-H', file: FILE }],
    error: null,
  });
});

test('S/N vertikal dan horizontal sama (beda huruf besar/kecil) ditolak', () => {
  const d = initialGeneratorDrafts(LENGKAP, U);
  d.Horizontal.sn = 'gen-a';
  assert.equal(planGeneratorEdits(LENGKAP, U, d).error, 'S/N generator vertikal dan horizontal tidak boleh sama.');
});

test('migrasi koreksi S/N tabung: pemanggil lama tetap jalan, hanya untuk login, jejak lama tersimpan', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261227120000_koreksi_sn_tabung.sql', import.meta.url), 'utf8');
  assert.match(sql, /drop function if exists public\.koreksi_generator\(uuid, text, text\);/);
  assert.match(sql, /p_sn_tabung text default null/);
  assert.match(sql, /if auth\.uid\(\) is null then/);
  assert.match(sql, /'tabung_lama', v_row\.sn_tabung/);
  assert.match(sql, /revoke all on function public\.koreksi_generator\(uuid, text, text, text\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.koreksi_generator\(uuid, text, text, text\) to authenticated;/);
});

test('migrasi: kolom foto_sn_url, fungsi koreksi_generator hanya untuk login, foto ikut dilindungi', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261220120000_unit_foto_sn_dan_koreksi_generator.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists foto_sn_url text/);
  assert.match(sql, /check \(foto_sn_url is null or foto_sn_url ~ '\^https:\/\/'\)/);
  assert.match(sql, /add column if not exists riwayat_koreksi jsonb not null default '\[\]'::jsonb/);
  assert.match(sql, /if auth\.uid\(\) is null then/);
  assert.match(sql, /if v_row\.dilepas_pada is not null then/);
  assert.match(sql, /revoke all on function public\.koreksi_generator\(uuid, text, text\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.koreksi_generator\(uuid, text, text\) to authenticated;/);
  // referenced_media_urls() dan preview_report_range() sama-sama memuat foto S/N dan foto lama koreksi.
  assert.equal(sql.match(/select foto_sn_url from unit_peralatan/g)?.length, 2);
  assert.equal(sql.match(/k->>'foto_lama' from generator_unit/g)?.length, 2);
});

test('hook bersama useUnitMediaForm: rpc koreksi_generator / isi_generator_awal, foto_url & foto_sn_url', () => {
  const src = readFileSync(new URL('../src/components/features/unit-form/useUnitMediaForm.ts', import.meta.url), 'utf8');
  assert.match(src, /supabase\.rpc\('koreksi_generator', \{ p_id: a\.id, p_sn: a\.sn, p_foto_url: fotoUrl, p_sn_tabung: a\.snTabung \}\)/);
  assert.match(src, /supabase\.rpc\('isi_generator_awal', \{[^}]*p_sn_tabung: a\.snTabung \|\| null \}\)/);
  assert.match(src, /generatorsReady/);
  assert.match(src, /payload\.foto_url = /);
  assert.match(src, /if \(isXRay\) payload\.foto_sn_url = /);
  assert.match(src, /planGeneratorEdits\(generatorRows, unitId, genDrafts\)/);
});

test('form Data › Unit Peralatan dan modal Edit Unit di Penempatan Mesin memakai komponen yang sama', () => {
  for (const file of ['UnitPeralatanManager.tsx', 'AssetManager.tsx']) {
    const src = readFileSync(new URL(`../src/components/features/${file}`, import.meta.url), 'utf8');
    assert.match(src, /<UnitMediaFields media=\{/, file);
    assert.match(src, /\.planGenerators\(/, file);
    assert.match(src, /\.applyPhotos\(payload, /, file);
    assert.match(src, /\.saveGenerators\(/, file);
  }
  const asset = readFileSync(new URL('../src/components/features/AssetManager.tsx', import.meta.url), 'utf8');
  assert.match(asset, /unit_peralatan \( id, serial_number, milik, status, no_sertifikasi, tahun_instalasi, ampere, catatan, kode_sumber, foto_url, foto_sn_url \)/);
});
