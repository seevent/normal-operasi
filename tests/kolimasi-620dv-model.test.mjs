import assert from 'node:assert/strict';
import test from 'node:test';
import { simulate, screenX, rampOutput, matchScore, fitPhoto, DEFAULTS, N_BOARDS, BOARD_DIST } from '../tools/kolimasi-620dv/model.mjs';
import { FOTO_1 } from '../tools/kolimasi-620dv/foto-1.mjs';

// Model simulasi panduan kolimasi 620DV. Tes ini mengunci "ciri khas" tiap penyebab
// yang ditulis di panduan, supaya teks panduan dan simulator tidak saling bertentangan.
// Catatan: ini model ilustrasi (skala dibuat-buat), bukan data mesin.

const run = (over) => simulate({ ...DEFAULTS, noise: 0, ...over });
const avg = (b) => (b.red + b.blue) / 2;
const spread = (boards, f = avg) => Math.max(...boards.map(f)) - Math.min(...boards.map(f));

test('kondisi pas: semua detektor kuat dan lurus', () => {
  const { boards } = run({});
  assert.equal(boards.length, N_BOARDS);
  for (const b of boards) assert.ok(b.red > 0.99 && b.blue > 0.99, `detektor ${b.i}`);
});

test('keluaran generator turun: semua detektor turun bersama, tetap lurus', () => {
  const { boards } = run({ out: 60 });
  for (const b of boards) assert.ok(Math.abs(avg(b) - 0.6) < 0.01);
  assert.ok(spread(boards) < 0.01);
});

test('X-ray mati: jejak di kiri (fakta dari pengguna)', () => {
  const { boards } = run({ out: 0 });
  for (const b of boards) assert.equal(avg(b), 0);
  assert.ok(screenX(0, 'red') < screenX(1, 'red'));
  assert.ok(screenX(0, 'blue') < screenX(1, 'blue'));
});

test('generator bergeser: semua detektor turun sama besar', () => {
  const { boards } = run({ shift: 2 });
  assert.ok(avg(boards[0]) < 0.9);
  assert.ok(spread(boards) < 0.01);
});

test('kolimator terputar: detektor ujung turun, detektor tengah tetap', () => {
  const { boards } = run({ rot: 2 });
  const mid = (avg(boards[4]) + avg(boards[5])) / 2;
  const ends = (avg(boards[0]) + avg(boards[9])) / 2;
  assert.ok(mid > 0.95, `tengah ${mid}`);
  assert.ok(mid - ends > 0.2, `ujung ${ends}`);
});

test('kotoran di celah: lekukan lokal, merah turun lebih banyak dari biru', () => {
  const { boards, channels } = run({ dirt: 80, dirtPos: -0.4 });
  const hit = channels.reduce((m, c) => (c.red < m.red ? c : m));
  assert.ok(1 - hit.red > (1 - hit.blue) * 1.5, 'merah harus turun jauh lebih banyak');
  assert.ok(avg(boards[9]) > 0.99, 'detektor jauh tidak terpengaruh');
});

test('lubang kolimator cacat: lekukan lokal, merah dan biru turun sama besar', () => {
  const { boards, channels } = run({ slit: 80, slitPos: 0.3 });
  const hit = channels.reduce((m, c) => (c.red < m.red ? c : m));
  assert.ok(hit.red < 0.7);
  assert.ok(Math.abs(hit.red - hit.blue) < 0.01);
  assert.ok(avg(boards[0]) > 0.99, 'detektor jauh tidak terpengaruh');
});

test('detektor rusak: kelainan tepat selebar satu papan', () => {
  const { channels } = run({ detBoard: 4, detType: 'mati' });
  for (const c of channels) {
    if (c.board === 4) assert.equal(c.red + c.blue, 0);
    else assert.ok(c.red > 0.99 && c.blue > 0.99);
  }
  const merah = run({ detBoard: 7, detType: 'merah' }).channels.filter((c) => c.board === 7);
  for (const c of merah) assert.ok(c.red === 0 && c.blue > 0.99);
});

test('dudukan longgar: foto ulang di posisi sama hasilnya berbeda', () => {
  const a = run({ mount: 80, seed: 1 }).boards;
  const b = run({ mount: 80, seed: 2 }).boards;
  assert.ok(Math.max(...a.map((x, i) => Math.abs(avg(x) - avg(b[i])))) > 0.02);
  const c = run({ mount: 0, seed: 1 }).boards;
  const d = run({ mount: 0, seed: 2 }).boards;
  assert.deepEqual(c, d);
});

test('kaki tidak rata: pola berubah dan kembali saat kaki disetel', () => {
  assert.ok(spread(run({ feet: 3 }).boards) > 0.05 || avg(run({ feet: 3 }).boards[0]) < 0.95);
  assert.deepEqual(run({ feet: 0 }).boards, run({}).boards);
});

test('rangka/dudukan bengkok: miring tetap, detektor terjauh dari generator paling mundur', () => {
  const a = run({ frame: 2, seed: 1 }).boards;
  const b = run({ frame: 2, seed: 2 }).boards;
  assert.deepEqual(a, b, 'tetap sama walau difoto ulang');
  const far = BOARD_DIST.indexOf(Math.max(...BOARD_DIST));
  const near = BOARD_DIST.indexOf(Math.min(...BOARD_DIST));
  assert.ok(avg(a[near]) - avg(a[far]) > 0.1, `dekat ${avg(a[near])} jauh ${avg(a[far])}`);
});

test('HTR STBY rendah: mA lebih lambat naik setelah X-ray nyala, akhirnya sama', () => {
  assert.equal(rampOutput(0, 0), 0);
  assert.ok(rampOutput(300, -50) < rampOutput(300, 0), 'lebih rendah = lebih lambat');
  assert.ok(rampOutput(300, 50) > rampOutput(300, 0), 'lebih tinggi = lebih cepat');
  for (const h of [-50, 0, 50]) assert.ok(rampOutput(10000, h) > 0.999, `akhir ${h}`);
});

test('HTR STBY tidak mengubah bentuk: semua detektor naik bersama', () => {
  const { boards } = run({ out: 100 * rampOutput(300, -50) });
  assert.ok(spread(boards) < 0.01);
  assert.ok(avg(boards[0]) < 0.9);
});

// ---- Mencocokkan foto layar dengan simulator ----
const synth = (params, a = 0.15, b = 0.25) =>
  run(params).channels.map((c) => ({ red: a + b * c.red, blue: a + 0.05 + b * 1.2 * c.blue }));

test('skor kecocokan: data hasil simulasi sendiri cocok sempurna', () => {
  const p = { shift: 1, rot: 1.5 };
  const r = matchScore(synth(p), p);
  assert.ok(r.err < 1e-9, `err ${r.err}`);
  assert.ok(r.base > 0);
});

test('skor kecocokan: arah geser/putar tidak bisa dibedakan dari satu foto', () => {
  const m = synth({ shift: 1, rot: 1.5 });
  const a = matchScore(m, { shift: 1.2, rot: 1 }).err;
  const b = matchScore(m, { shift: -1.2, rot: -1 }).err;
  assert.ok(Math.abs(a - b) < 1e-12);
});

test('pencarian kombinasi terdekat: bentuk tertiru, tapi angkanya tidak selalu tunggal', () => {
  const m = synth({ shift: 1, rot: 1.5 });
  const f = fitPhoto(m, ['shift', 'rot']);
  assert.ok(f.err / f.base < 0.01, `sisa ${f.err / f.base}`);
  // Angka hasil boleh berbeda dari 1 / 1,5: beberapa kombinasi menghasilkan bentuk yang
  // sama miripnya. Karena itu halaman tidak boleh menyebut angka hasil cocokkan sebagai diagnosis.
  assert.ok(matchScore(m, f.p).pct < 1);
});

test('data foto contoh: 10 detektor x 12 kanal, nilai 0..1 atau kosong', () => {
  assert.equal(FOTO_1.bins.length, N_BOARDS * 12);
  for (const b of FOTO_1.bins) for (const k of ['red', 'blue']) assert.ok(b[k] === null || (b[k] > 0 && b[k] < 1));
});
