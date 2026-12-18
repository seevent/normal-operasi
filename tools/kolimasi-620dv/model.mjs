// Model ilustrasi layar Array Response Rapiscan 620DV untuk panduan kolimasi.
// PENTING: skala dan bentuk dibuat-buat untuk menunjukkan POLA tiap penyebab,
// bukan angka mesin. Yang berstatus fakta: kanan = sinyal kuat, X-ray mati = jejak
// di kiri (dari pengguna); energi rendah (merah) lebih banyak diserap benda
// daripada energi tinggi (biru) (fisika umum). Sisanya dugaan dari geometri.

export const N_BOARDS = 10;
export const CH = 12; // kanal per papan (skema, jumlah asli belum diketahui)

// Skema tampak depan (bukan ukuran asli): titik generator dan pusat tiap papan.
// Papan 1-5 kolom kanan (bawah→atas), 6-10 baris atas (kanan→kiri).
export const SRC = { x: 82, y: 236 };
export const BOARD_POS = [
  ...Array.from({ length: 5 }, (_, k) => ({ x: 352, y: 205 - k * 34 })),
  ...Array.from({ length: 5 }, (_, k) => ({ x: 318 - k * 48, y: 48 })),
];
const dists = BOARD_POS.map((b) => Math.hypot(b.x - SRC.x, b.y - SRC.y));
/** Jarak generator ke tiap papan, dinormalkan ke papan terjauh = 1 (skema). */
export const BOARD_DIST = dists.map((d) => d / Math.max(...dists));

export const DEFAULTS = {
  out: 100, // keluaran generator, % normal
  htr: 0, // HTR STBY relatif terhadap nilai biasa mesin, % (-50..+50)
  shift: 0, // geser generator, takik
  rot: 0, // putar kolimator, takik
  slit: 0, // penyempitan lubang kolimator, %
  slitPos: 0.3, // letak cacat di sepanjang kipas (-1..1)
  mount: 0, // kelonggaran baut dudukan generator, %
  frame: 0, // rangka/dudukan generator bengkok (generator miring tetap), -3..3
  dirt: 0, // kepadatan kotoran di celah pancaran, %
  dirtPos: -0.4, // letak kotoran di sepanjang kipas (-1..1)
  detBoard: 0, // papan detektor rusak (0 = tidak ada)
  detType: 'mati', // mati | lemah | berisik | merah
  feet: 0, // kaki mesin tidak rata (-3..3)
  seed: 1, // nomor "foto" (untuk dudukan longgar dan derau)
  noise: 1, // derau tampilan (0 = tanpa derau)
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W0 = 0.6; // setengah lebar pancaran (satuan: setengah lebar detektor = 1)
const bell = (x, w) => Math.exp(-((x / w) ** 2));
const clamp = (v) => Math.max(0, Math.min(1.1, v));

/** Geser bidang pancaran di posisi u (-1..1 sepanjang kipas), dalam setengah lebar detektor. */
export function beamOffset(p, u, js = 0, jr = 0, dist = 1) {
  const f = p.feet / 3;
  return 0.45 * (p.shift + js) + 0.55 * (p.rot + jr) * u + 0.35 * f + 0.3 * f * u + 0.5 * p.frame * dist;
}

/** Jarak generator (dinormalkan) di posisi u, diinterpolasi antar pusat papan. */
function distAt(u) {
  const f = ((u + 1) / 2) * N_BOARDS - 0.5;
  const i = Math.max(0, Math.min(N_BOARDS - 2, Math.floor(f)));
  const t = Math.max(0, Math.min(1, f - i));
  return BOARD_DIST[i] * (1 - t) + BOARD_DIST[i + 1] * t;
}

export function simulate(input) {
  const p = { ...DEFAULTS, ...input };
  const r = rng(p.seed * 7919 + 13);
  const m = p.mount / 100;
  const js = m * (r() * 2 - 1) * 1.2;
  const jr = m * (r() * 2 - 1) * 1.2;
  const o = p.out / 100;
  const channels = [];
  const total = N_BOARDS * CH;
  for (let j = 0; j < total; j++) {
    const u = ((j + 0.5) / total) * 2 - 1;
    const board = Math.floor(j / CH) + 1;
    const off = beamOffset(p, u, js, jr, distAt(u));
    const wb = W0 * (1 - 0.9 * (p.slit / 100) * bell(u - p.slitPos, 0.08));
    const overlap = Math.max(0, Math.min(off + wb, 1) - Math.max(off - wb, -1));
    const geom = overlap / (2 * W0);
    const g = bell(u - p.dirtPos, 0.06);
    let red = geom * (1 - (p.dirt / 100) * 0.85 * g) * o;
    let blue = geom * (1 - (p.dirt / 100) * 0.4 * g) * o;
    const n1 = r() - 0.5, n2 = r() - 0.5, n3 = r() - 0.5, n4 = r() - 0.5;
    if (p.detBoard === board) {
      if (p.detType === 'mati') red = blue = 0;
      else if (p.detType === 'lemah') { red *= 0.45; blue *= 0.45; }
      else if (p.detType === 'berisik') { red += n3 * 0.9; blue += n4 * 0.9; }
      else if (p.detType === 'merah') red = 0;
    }
    if (o > 0) { red += n1 * 0.03 * p.noise; blue += n2 * 0.03 * p.noise; }
    channels.push({ u, board, off, wb, red: clamp(red), blue: clamp(blue) });
  }
  const boards = [];
  for (let i = 1; i <= N_BOARDS; i++) {
    const cs = channels.filter((c) => c.board === i);
    const mean = (k) => cs.reduce((s, c) => s + c[k], 0) / cs.length;
    boards.push({ i, red: mean('red'), blue: mean('blue'), off: mean('off') });
  }
  return { channels, boards, jitter: { js, jr } };
}

/** Posisi jejak di layar sebagai pecahan lebar grafik (0 = kiri). Biru di kanan merah. */
export function screenX(sig, kind) {
  return kind === 'red' ? 0.06 + 0.4 * sig : 0.08 + 0.5 * sig;
}

/**
 * Pecahan mA terhadap nilai target, t milidetik setelah X-ray dinyalakan (ilustrasi).
 * htrRel = HTR STBY relatif terhadap nilai biasa mesin, dalam % (-50..+50).
 * Dugaan dari prinsip umum: filamen yang dijaga lebih dingin butuh waktu lebih lama
 * untuk mencapai arus kerja. Konstanta waktu dibuat-buat, bukan data 620DV.
 */
export function rampOutput(t, htrRel = 0) {
  if (t <= 0) return 0;
  const h = Math.max(-50, Math.min(50, htrRel)) / 50; // -1..1
  const tau = h < 0 ? 250 * (1 + 4 * -h) : 250 * (1 - 0.5 * h);
  return 1 - Math.exp(-t / tau);
}

// ---------------------------------------------------------------------------
// Mencocokkan foto layar dengan simulator.
// Skala foto tidak diketahui (letak "sinyal nol" dan "sinyal penuh" di layar belum
// diketahui), jadi untuk tiap warna dicari peta lurus posisi = a + b·sinyal (b ≥ 0)
// yang paling cocok. Akibatnya penurunan merata (keluaran generator, geser murni)
// tidak bisa dibedakan dari foto saja; yang dibandingkan hanya BENTUK jejak.

function fitLine(pts) {
  const n = pts.length;
  if (n < 2) return { a: 0, b: 0, e: 0 };
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const d = n * sxx - sx * sx;
  let b = d > 1e-12 ? (n * sxy - sx * sy) / d : 0;
  if (b < 0) b = 0;
  const a = (sy - b * sx) / n;
  let e = 0;
  for (const [x, y] of pts) e += (y - a - b * x) ** 2;
  return { a, b, e };
}

/** Selisih bentuk antara foto (meas: [{red, blue}] per kanal) dan simulasi params. */
export function matchScore(meas, params) {
  const sim = simulate({ ...DEFAULTS, ...params, noise: 0, mount: 0 }).channels;
  const flat = simulate({ ...DEFAULTS, noise: 0 }).channels;
  let err = 0, base = 0;
  const maps = {};
  for (const k of ['red', 'blue']) {
    const pts = [], ptsFlat = [];
    meas.forEach((m, i) => { if (m[k] != null) { pts.push([sim[i][k], m[k]]); ptsFlat.push([flat[i][k], m[k]]); } });
    const f = fitLine(pts);
    maps[k] = { a: f.a, b: f.b };
    err += f.e;
    base += fitLine(ptsFlat).e;
  }
  return { err, base, pct: base > 0 ? (100 * err) / base : 0, maps };
}

const RANGES = { shift: [-3, 3], rot: [-3, 3], frame: [-3, 3], feet: [-3, 3], slit: [0, 100], slitPos: [-0.95, 0.95], dirt: [0, 100], dirtPos: [-0.95, 0.95] };

/** Cari nilai parameter `keys` yang paling mirip foto (acak lalu dipersempit; deterministik). */
export function fitPhoto(meas, keys, iters = 4000) {
  let s = 12345;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let best = { p: Object.fromEntries(keys.map((k) => [k, DEFAULTS[k]])) };
  best.err = matchScore(meas, best.p).err;
  for (let i = 0; i < iters; i++) {
    const p = {};
    for (const k of keys) {
      const [lo, hi] = RANGES[k];
      p[k] = i < iters / 2 ? lo + rnd() * (hi - lo) : Math.max(lo, Math.min(hi, best.p[k] + (rnd() - 0.5) * (hi - lo) * 0.1));
    }
    const e = matchScore(meas, p).err;
    if (e < best.err) best = { p, err: e };
  }
  const r = matchScore(meas, best.p);
  return { p: best.p, err: r.err, base: r.base, pct: r.pct };
}
