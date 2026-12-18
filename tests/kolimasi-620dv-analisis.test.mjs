import assert from 'node:assert/strict';
import test from 'node:test';
import { extractTraces, perDetector, targetLines, boundaryJumps, jumpAt, fitParabola, bestTakik, NB, CH } from '../tools/kolimasi-620dv/analisis.mjs';
import { FOTO_1 } from '../tools/kolimasi-620dv/foto-1.mjs';

// Foto buatan: grafik hijau miring sedikit, jejak merah/biru di posisi yang diketahui.
function synthPhoto({ W = 800, H = 600, red = () => 0.25, blue = () => 0.35 } = {}) {
  const px = new Uint8ClampedArray(W * H * 4);
  const T = (x) => 90 + 0.03 * x, B = (x) => 520 + 0.03 * x, L = (y) => 110 + 0.04 * (y - 300);
  const ymid = (T(400) + B(400)) / 2, wref = (W - 1) - L(ymid);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const j = (y * W + x) * 4, v = (y - T(x)) / (B(x) - T(x)), u = x - L(y);
    let c = [30, 30, 34];
    if (v >= 0 && v < 1 && u >= 0) {
      c = Math.floor(v * NB) % 2 ? [20, 180, 60] : [10, 140, 45];
      if (Math.abs(u - red(v) * wref) < 2.5) c = [230, 40, 40];
      if (Math.abs(u - blue(v) * wref) < 3) c = [30, 60, 240];
    }
    px[j] = c[0]; px[j + 1] = c[1]; px[j + 2] = c[2]; px[j + 3] = 255;
  }
  return { px, W, H };
}

test('baca foto buatan: posisi jejak per kanal terbaca dalam 1% lebar', () => {
  const red = (v) => 0.2 + 0.1 * v, blue = (v) => 0.4 - 0.08 * Math.sin(v * 6);
  const { px, W, H } = synthPhoto({ red, blue });
  const r = extractTraces(px, W, H);
  assert.ok(r.ok, r.alasan);
  assert.ok(r.residPx < 3, `sisa tepi ${r.residPx}`);
  r.bins.forEach((b, i) => {
    const v = (i + 0.5) / (NB * CH);
    assert.ok(Math.abs(b.red - red(v)) < 0.01, `merah kanal ${i}: ${b.red} vs ${red(v)}`);
    assert.ok(Math.abs(b.blue - blue(v)) < 0.01, `biru kanal ${i}: ${b.blue} vs ${blue(v)}`);
  });
});

test('baca foto tanpa grafik hijau: ditolak dengan alasan', () => {
  const W = 200, H = 150, px = new Uint8ClampedArray(W * H * 4).fill(40);
  const r = extractTraces(px, W, H);
  assert.equal(r.ok, false);
  assert.match(r.alasan, /hijau/);
});

test('ringkasan per detektor dan garis target dari detektor terkuat', () => {
  const det = perDetector(FOTO_1.bins);
  assert.equal(det.length, NB);
  const t = targetLines(det);
  assert.equal(t.red, Math.max(...det.map((d) => d.red)));
  assert.equal(t.blue, Math.max(...det.map((d) => d.blue)));
  const t2 = targetLines(det, [1]);
  assert.ok(t2.blue < t.blue, 'mengabaikan detektor 1 menurunkan target biru');
});

test('foto contoh: lompatan biru terbesar tepat di batas detektor 9→10', () => {
  const j = boundaryJumps(FOTO_1.bins, 'blue');
  assert.equal(j[0].batas, 9);
  assert.equal(j[0].dist, 0);
  assert.ok(j[0].d < -0.09);
  assert.ok(Math.abs(jumpAt(FOTO_1.bins, 'blue', 9) - j[0].d) < 1e-12);
});

test('parabola: tiga titik dicocokkan tepat', () => {
  const [a, b, c] = fitParabola([-1, 0, 2], [2 - 1 - 3, 2, 2 + 2 - 3 * 4]);
  assert.ok(Math.abs(a - 2) < 1e-9 && Math.abs(b - 1) < 1e-9 && Math.abs(c + 3) < 1e-9);
});

// Seri uji buatan: skor tiap detektor = puncak di takik p_i.
const series = (peaks, ts = [-2, -1, 0, 1, 2]) => ts.map((t) => ({
  takik: t,
  det: peaks.map((p) => ({ score: 0.4 - 0.02 * (t - p) ** 2 })),
}));

test('saran takik: maksimin menemukan takik yang membuat detektor terlemah paling kuat', () => {
  const r = bestTakik(series(Array(NB).fill(0.7)));
  assert.equal(r.status, 'ok');
  assert.equal(r.takik, 0.7);
  const r2 = bestTakik(series([...Array(NB - 1).fill(0), 1]));
  assert.equal(r2.takik, 0.5, 'dua kelompok puncak 0 dan 1: kompromi di tengah');
});

test('saran takik: detektor yang diabaikan tidak ikut menentukan', () => {
  const r = bestTakik(series([...Array(NB - 1).fill(0), 1.6]), [NB]);
  assert.equal(r.takik, 0);
});

test('saran takik: kurang dari 3 posisi atau puncak di ujung rentang ditolak', () => {
  assert.equal(bestTakik(series(Array(NB).fill(0), [0, 1])).status, 'kurang');
  assert.equal(bestTakik(series(Array(NB).fill(3))).status, 'ujung');
});

test('saran takik: tidak ada beda berarti antar posisi = datar, bukan saran', () => {
  const flat = [-1, 0, 1].map((t) => ({ takik: t, det: Array.from({ length: NB }, () => ({ score: 0.3 + 0.001 * t })) }));
  assert.equal(bestTakik(flat).status, 'datar');
});
