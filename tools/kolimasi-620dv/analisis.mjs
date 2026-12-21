// Analisis foto layar Array Response 620DV: membaca jejak merah/biru dari piksel foto,
// meringkas per detektor, dan menghitung saran takik dari foto-foto uji.
// Semua fungsi murni (tanpa DOM) supaya bisa dites di Node.
//
// Fakta dari teknisi pengguna yang dipakai di sini:
//   - jejak ke kanan = sinyal kuat; X-ray mati = jejak di kiri;
//   - kalau posisi pas, jejak lurus sejajar di semua detektor.
// Anggapan (Dugaan) yang dipakai:
//   - 10 detektor sama tinggi di layar, masing-masing 12 kanal;
//   - ambang warna disetel dari satu foto contoh (17 Des 2026).

export const NB = 10;
export const CH = 12;

const isGreen = (r, g, b) => g > 60 && g > r + 35 && g > b + 30;
const isRed = (r, g, b) => r > 110 && r > g + 50 && r > b + 40;
const isBlue = (r, g, b) => b > 120 && r < 110 && b > g + 30;

// Garis lurus y = a·x + b (kuadrat terkecil), lalu buang titik yang jauh dan cocokkan ulang.
export function robustLine(xs, ys) {
  const fit = (idx) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const i of idx) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
    const n = idx.length, d = n * sxx - sx * sx;
    const a = d ? (n * sxy - sx * sy) / d : 0;
    return { a, b: (sy - a * sx) / n };
  };
  let idx = xs.map((_, i) => i);
  let L = fit(idx);
  for (let k = 0; k < 2; k++) {
    const res = idx.map((i) => Math.abs(ys[i] - (L.a * xs[i] + L.b)));
    const med = res.slice().sort((p, q) => p - q)[Math.floor(res.length / 2)];
    const keep = idx.filter((_, j) => res[j] <= Math.max(3, 3 * med));
    if (keep.length < 5 || keep.length === idx.length) break;
    idx = keep; L = fit(idx);
  }
  const resid = Math.max(...idx.map((i) => Math.abs(ys[i] - (L.a * xs[i] + L.b))));
  return { ...L, resid, n: idx.length };
}

// Potongan terpanjang yang berisi piksel grafik di satu deret.
function longestRun(get, n) {
  let best = [-1, -1], s = -1;
  for (let i = 0; i <= n; i++) {
    const on = i < n && get(i);
    if (on && s < 0) s = i;
    if (!on && s >= 0) { if (i - 1 - s > best[1] - best[0]) best = [s, i - 1]; s = -1; }
  }
  return best;
}

const median = (a) => { const v = a.slice().sort((p, q) => p - q); return v[Math.floor(v.length / 2)]; };

// px: RGBA (Uint8ClampedArray) seperti dari canvas getImageData.
// Hasil: bins[120] = {red, blue} posisi jejak sebagai pecahan lebar grafik (null bila < 3 piksel).
export function extractTraces(px, W, H) {
  const N = W * H, cls = new Uint8Array(N); // 1 hijau, 2 merah, 3 biru
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    const r = px[j], g = px[j + 1], b = px[j + 2];
    cls[i] = isRed(r, g, b) ? 2 : isBlue(r, g, b) ? 3 : isGreen(r, g, b) ? 1 : 0;
  }
  const plot = (x, y) => cls[y * W + x] > 0;
  // Kolom yang sebagian besar hijau = daerah grafik.
  const colHas = [];
  for (let x = 0; x < W; x++) { let c = 0; for (let y = 0; y < H; y++) if (cls[y * W + x]) c++; if (c > 0.25 * H) colHas.push(x); }
  if (colHas.length < 0.15 * W) return { ok: false, alasan: 'Grafik hijau tidak ditemukan. Foto layar lebih dekat dan tegak, grafik hijau mengisi sebagian besar foto.' };
  const x0 = colHas[0], x1 = colHas[colHas.length - 1];
  // Tepi atas/bawah: di bagian kanan grafik yang bebas jejak.
  const cx = [], ct = [], cb = [], stepX = Math.max(1, Math.round((x1 - x0) / 120));
  for (let x = Math.round(x0 + 0.55 * (x1 - x0)); x <= x1 - 2; x += stepX) {
    const [t, b] = longestRun((y) => plot(x, y), H);
    if (b - t > 0.25 * H) { cx.push(x); ct.push(t); cb.push(b); }
  }
  if (cx.length < 8) return { ok: false, alasan: 'Tepi atas dan bawah grafik tidak terbaca.' };
  const T = robustLine(cx, ct), B = robustLine(cx, cb);
  const Ty = (x) => T.a * x + T.b, By = (x) => B.a * x + B.b;
  // Tepi kiri: tiap baris di tengah tinggi grafik.
  const xm = (x0 + x1) / 2, top = Ty(xm), bot = By(xm);
  const ry = [], rl = [], stepY = Math.max(1, Math.round((bot - top) / 120));
  for (let y = Math.round(top + 0.08 * (bot - top)); y <= bot - 0.08 * (bot - top); y += stepY) {
    let [l, r] = longestRun((x) => plot(x, y), W);
    // Garis putih atau jejak bisa memutus hijau: lanjutkan ke kiri melewati celah kecil.
    for (let x = l - 1, gap = 0; x >= 0 && gap <= 0.03 * W; x--) { if (plot(x, y)) { l = x; gap = 0; } else gap++; }
    if (r - l > 0.25 * W) { ry.push(y); rl.push(l); }
  }
  if (ry.length < 8) return { ok: false, alasan: 'Tepi kiri grafik tidak terbaca.' };
  const Lf = robustLine(ry, rl), Lx = (y) => Lf.a * y + Lf.b;
  const ymid = Math.round((top + bot) / 2);
  const right = longestRun((x) => plot(x, ymid), W)[1];
  const wref = right - Lx(ymid);
  if (!(wref > 0.2 * W)) return { ok: false, alasan: 'Lebar grafik tidak terbaca.' };
  const acc = { red: Array.from({ length: NB * CH }, () => []), blue: Array.from({ length: NB * CH }, () => []) };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = cls[y * W + x];
    if (c < 2) continue;
    const v = (y - Ty(x)) / (By(x) - Ty(x)), u = x - Lx(y);
    if (v < 0 || v >= 1 || u <= 0) continue;
    acc[c === 2 ? 'red' : 'blue'][Math.floor(v * NB * CH)].push(u);
  }
  const bins = acc.red.map((_, i) => {
    const o = {};
    for (const k of ['red', 'blue']) o[k] = acc[k][i].length >= 3 ? Math.round((median(acc[k][i]) / wref) * 1e4) / 1e4 : null;
    return o;
  });
  const isi = perDetector(bins).filter((d) => d.score != null).length;
  if (isi < NB - 3) return { ok: false, alasan: `Jejak merah dan biru hanya terbaca di ${isi} dari ${NB} detektor. Pastikan seluruh grafik masuk foto, tajam, dan tidak silau.` };
  return { ok: true, bins, residPx: Math.round(Math.max(T.resid, B.resid, Lf.resid) * 10) / 10, wrefPx: Math.round(wref) };
}

// Ringkasan per detektor: median merah, median biru, skor = rata-rata keduanya.
export function perDetector(bins) {
  return Array.from({ length: NB }, (_, i) => {
    const part = bins.slice(i * CH, i * CH + CH);
    const m = (k) => { const v = part.map((b) => b[k]).filter((x) => x != null); return v.length ? median(v) : null; };
    const red = m('red'), blue = m('blue');
    return { red, blue, score: red != null && blue != null ? (red + blue) / 2 : null };
  });
}

// Garis target: lurus tegak (fakta pengguna: pas = lurus sejajar). Letak kiri-kanannya
// diambil dari detektor terkuat yang terukur sekarang (Dugaan: sinyal maksimum mesin belum diketahui).
export function targetLines(det, skip = []) {
  const use = det.filter((d, i) => !skip.includes(i + 1) && d.score != null);
  return { red: Math.max(...use.map((d) => d.red)), blue: Math.max(...use.map((d) => d.blue)) };
}

// Lompatan tajam pada satu warna, dicari di antara rata-rata 3 kanal sebelum dan sesudahnya.
export function boundaryJumps(bins, k, min = 0.04) {
  const v = bins.map((b) => b[k]), out = [];
  for (let i = 3; i < v.length - 2; i++) {
    const A = v.slice(i - 3, i).filter((x) => x != null), Bv = v.slice(i, i + 3).filter((x) => x != null);
    if (A.length >= 2 && Bv.length >= 2) out.push({ i, d: Bv.reduce((s, x) => s + x, 0) / Bv.length - A.reduce((s, x) => s + x, 0) / A.length });
  }
  const pick = [];
  for (const o of out.sort((p, q) => Math.abs(q.d) - Math.abs(p.d))) if (Math.abs(o.d) >= min && pick.every((x) => Math.abs(x.i - o.i) >= 4)) pick.push(o);
  return pick.map((o) => {
    const nb = Math.round(o.i / CH), dist = Math.abs(o.i - nb * CH);
    return { ...o, k, batas: nb >= 1 && nb < NB && dist <= 1 ? nb : null, dist };
  });
}

// Besar lompatan di batas detektor nb→nb+1 pada satu foto (untuk membandingkan antar foto).
export function jumpAt(bins, k, nb) {
  const i = nb * CH, v = bins.map((b) => b[k]);
  const A = v.slice(i - 3, i).filter((x) => x != null), Bv = v.slice(i, i + 3).filter((x) => x != null);
  if (A.length < 2 || Bv.length < 2) return null;
  return Bv.reduce((s, x) => s + x, 0) / Bv.length - A.reduce((s, x) => s + x, 0) / A.length;
}

// Parabola y = c0 + c1·t + c2·t² (kuadrat terkecil).
export function fitParabola(ts, ys) {
  const S = Array(5).fill(0), Y = Array(3).fill(0);
  ts.forEach((t, i) => { for (let p = 0; p < 5; p++) S[p] += t ** p; for (let p = 0; p < 3; p++) Y[p] += ys[i] * t ** p; });
  const M = [[S[0], S[1], S[2], Y[0]], [S[1], S[2], S[3], Y[1]], [S[2], S[3], S[4], Y[2]]];
  for (let c = 0; c < 3; c++) {
    let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}

// Saran takik dari foto-foto uji (geser generator atau putar kolimator).
// series: [{takik, det}] ; skip: nomor detektor yang diabaikan.
// Aturan: tiap detektor dicocokkan parabola skor-vs-takik; saran = takik yang membuat
// detektor terlemah paling kuat (maksimin), hanya di dalam rentang yang diuji.
// Status: ok | ujung (terbaik di tepi rentang) | datar (beda < 0,5% lebar) | kurang (< 3 posisi).
export function bestTakik(series, skip = []) {
  const ts = [...new Set(series.map((s) => s.takik))].sort((p, q) => p - q);
  if (ts.length < 3) return { status: 'kurang', ts };
  const dets = Array.from({ length: NB }, (_, i) => i).filter((i) => !skip.includes(i + 1));
  const curves = dets.map((i) => {
    const pts = series.filter((s) => s.det[i].score != null);
    return pts.length >= 3 ? fitParabola(pts.map((s) => s.takik), pts.map((s) => s.det[i].score)) : null;
  }).filter(Boolean);
  if (!curves.length) return { status: 'kurang', ts };
  const lo = ts[0], hi = ts[ts.length - 1];
  let best = null, worst = Infinity;
  for (let t = lo; t <= hi + 1e-9; t += 0.1) {
    const w = Math.min(...curves.map(([a, b, c]) => a + b * t + c * t * t));
    worst = Math.min(worst, w);
    if (!best || w > best.w + 1e-12) best = { t: Math.round(t * 10) / 10, w };
  }
  const measured = ts.map((t) => {
    const ss = series.filter((s) => s.takik === t);
    const weakest = Math.min(...ss.map((s) => Math.min(...dets.map((i) => s.det[i].score ?? Infinity))));
    return { takik: t, weakest, n: ss.length };
  });
  const atEdge = best.t <= lo + 0.05 || best.t >= hi - 0.05;
  // Beda kurang dari 0,5% lebar di seluruh rentang = tidak ada posisi yang jelas lebih baik.
  const flat = best.w - worst < 0.005;
  return { status: flat ? 'datar' : atEdge ? 'ujung' : 'ok', takik: best.t, weakest: best.w, ts, measured };
}
