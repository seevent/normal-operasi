import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createClient } from '@supabase/supabase-js';
import { countJadwalShift, savePersonel } from '../src/lib/services/personelService.ts';

// Postgres sungguhan (PGlite) dengan batasan tabel yang sama seperti database live. `fetch` di bawah
// menerjemahkan permintaan supabase-js ke SQL, hanya untuk bentuk yang dipakai personelService.
const pg = new PGlite();
await pg.exec(`
  create table unit_kerja (id uuid primary key default gen_random_uuid(), nama text not null unique);
  create table personel (id uuid primary key default gen_random_uuid(), nik text not null unique, nama text not null,
    no_hp text, unit_id uuid references unit_kerja(id) on delete cascade, jabatan varchar, urutan int);
  create table jadwal_shift (id uuid primary key default gen_random_uuid(),
    personel_id uuid references personel(id) on delete cascade, tanggal date not null);
`);

const reply = (body, status = 200, headers = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

const fetchPg = async (input, init) => {
  const url = new URL(input);
  const table = url.pathname.split('/').pop();
  const params = [];
  const where = [];
  for (const [col, v] of url.searchParams) {
    if (['select', 'columns', 'on_conflict'].includes(col)) continue;
    const list = v.startsWith('in.') ? v.slice(4, -1).split(',') : [v.slice(3)];
    where.push(`${col}::text = any($${params.push(list)})`);
  }
  const filter = where.length ? ` where ${where.join(' and ')}` : '';
  try {
    if (init.method === 'HEAD') {
      const { rows } = await pg.query(`select count(*)::int n from ${table}${filter}`, params);
      return reply(null, 200, { 'content-range': `*/${rows[0].n}` });
    }
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      const cols = Object.keys(body[0]);
      await pg.query(
        `insert into ${table} (${cols}) select ${cols} from json_populate_recordset(null::${table}, $1::json)
         on conflict (id) do update set ${cols.map((c) => `${c} = excluded.${c}`)}`,
        [JSON.stringify(body)],
      );
      return reply(null, 201);
    }
    const sql = init.method === 'DELETE' ? `delete from ${table}${filter} returning id` : `select id from ${table}${filter}`;
    const { rows } = await pg.query(sql, params);
    const single = new Headers(init.headers).get('accept')?.includes('pgrst.object');
    if (single && rows.length !== 1) return reply({ code: 'PGRST116', message: 'unit tidak ditemukan' }, 406);
    return reply(single ? rows[0] : rows);
  } catch (e) {
    return reply({ code: e.code, message: e.message }, 400);
  }
};
const db = createClient('http://uji.local', 'kunci-uji', { global: { fetch: fetchPg }, auth: { persistSession: false } });

const UNIT = 'API T2';
const load = async () =>
  (await pg.query(`select p.id, nik, p.nama as name, no_hp as phone, jabatan from personel p
    join unit_kerja u on u.id = p.unit_id where u.nama = '${UNIT}' order by urutan`)).rows;
const jumlah = async () =>
  (await pg.query('select (select count(*)::int from personel) personel, (select count(*)::int from jadwal_shift) jadwal')).rows[0];
const baru = (over) => ({ id: crypto.randomUUID(), name: 'Orang Baru', phone: '', jabatan: 'Technician', nik: '900', ...over });

// 3 orang API T2 dan 1 orang OM/IAS T2, masing-masing 5 baris jadwal.
beforeEach(async () => {
  await pg.exec(`
    delete from unit_kerja;
    insert into unit_kerja (nama) values ('API T2'), ('OM/IAS T2');
    insert into personel (nik, nama, unit_id, jabatan, urutan)
      select '10' || i, 'Orang ' || i, u.id, 'Technician', i from generate_series(1, 3) i, unit_kerja u where u.nama = 'API T2';
    insert into personel (nik, nama, unit_id, urutan) select '200', 'Orang OM', id, 1 from unit_kerja where nama = 'OM/IAS T2';
    insert into jadwal_shift (personel_id, tanggal) select id, date '2026-12-01' + d from personel, generate_series(0, 4) d;
  `);
});

test('tambah orang dengan NIK: tersimpan di unit yang benar dan jadwal lain utuh', async () => {
  await savePersonel(db, [...(await load()), baru()], [], UNIT);
  assert.deepEqual((await load()).map((p) => p.name), ['Orang 1', 'Orang 2', 'Orang 3', 'Orang Baru']);
  assert.deepEqual(await jumlah(), { personel: 5, jadwal: 20 });
});

test('tambah orang tanpa NIK: ditolak dengan pesan jelas, tidak ada yang tersimpan', async () => {
  await assert.rejects(savePersonel(db, [...(await load()), baru({ nik: ' ' })], [], UNIT), /Baris 4: nama dan NIK wajib diisi/);
  assert.deepEqual(await jumlah(), { personel: 4, jadwal: 20 });
});

test('hapus: hanya orang yang dihapus di layar yang hilang, beserta jadwalnya', async () => {
  const [first, ...rest] = await load();
  await savePersonel(db, rest, [first.id], UNIT);
  assert.deepEqual((await load()).map((p) => p.name), ['Orang 2', 'Orang 3']);
  assert.deepEqual(await jumlah(), { personel: 3, jadwal: 15 });
});

test('orang yang ditambahkan dari perangkat lain tidak ikut terhapus', async () => {
  const layarLama = (await load()).slice(0, 2);
  await savePersonel(db, layarLama, [], UNIT);
  assert.deepEqual(await jumlah(), { personel: 4, jadwal: 20 });
});

test('ganti nama dan urutan: tersimpan tanpa menyentuh jadwal', async () => {
  const [a, b, c] = await load();
  await savePersonel(db, [b, { ...a, name: 'Nama Baru' }, c], [], UNIT);
  assert.deepEqual((await load()).map((p) => p.name), ['Orang 2', 'Nama Baru', 'Orang 3']);
  assert.deepEqual(await jumlah(), { personel: 4, jadwal: 20 });
});

test('NIK orang lama dikosongkan: ditolak, perubahan lain di simpanan yang sama juga tidak masuk', async () => {
  const [a, b, c] = await load();
  await assert.rejects(savePersonel(db, [{ ...a, name: 'Nama Baru' }, { ...b, nik: '' }, c], [], UNIT), /Baris 2: nama dan NIK wajib diisi/);
  assert.deepEqual((await load()).map((p) => p.name), ['Orang 1', 'Orang 2', 'Orang 3']);
});

test('data bawaan tanpa id (server belum termuat): ditolak, tidak ada yang terhapus', async () => {
  await assert.rejects(savePersonel(db, [{ name: 'Bawaan', phone: '08', nik: '1' }], [], UNIT), /belum termuat dari server/);
  assert.deepEqual(await jumlah(), { personel: 4, jadwal: 20 });
});

test('NIK kembar: ditolak, baik di daftar yang sama maupun milik unit lain, dan penghapusan ikut batal', async () => {
  const [a, b, c] = await load();
  await assert.rejects(savePersonel(db, [a, { ...b, nik: a.nik }, c], [], UNIT), /NIK 101 dipakai lebih dari satu orang/);
  await assert.rejects(savePersonel(db, [a, b, baru({ nik: '200' })], [c.id], UNIT), /NIK sudah dipakai personel lain/);
  assert.deepEqual(await jumlah(), { personel: 4, jadwal: 20 });
});

test('hapus yang tidak mengenai baris apa pun (sesi habis atau sudah dihapus) dilaporkan sebagai gagal', async () => {
  await assert.rejects(savePersonel(db, await load(), [crypto.randomUUID()], UNIT), /tidak terhapus/);
});

test('unit kerja tidak ada: gagal, bukan membuat unit baru', async () => {
  await assert.rejects(savePersonel(db, await load(), [], 'Unit Lain'), { message: 'unit tidak ditemukan' });
});

test('countJadwalShift menghitung baris jadwal milik satu orang', async () => {
  const [a] = await load();
  assert.equal(await countJadwalShift(db, a.id), 5);
});
