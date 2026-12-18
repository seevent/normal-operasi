// Bagian "Hasil foto": baca foto layar, gambar jejaknya dengan garis target,
// dan susun langkah perbaikan dari angka yang terukur di foto-foto pengguna.
import { extractTraces, perDetector, targetLines, boundaryJumps, jumpAt, bestTakik, NB, CH } from './analisis.mjs';
import { FOTO_1 } from './foto-1.mjs';
{
const $ = (id) => document.getElementById(id);
const KEY = 'kolimasi620dv.foto.v1';
const KINDS = [
  ['awal', 'Foto awal'], ['bersih', 'Setelah bersihkan celah'], ['kaki', 'Setelah setel kaki'],
  ['ulang', 'Foto ulang tanpa mengubah apa pun'], ['geser', 'Uji geser generator'], ['putar', 'Uji putar kolimator'], ['akhir', 'Foto akhir'],
];
const KL = Object.fromEntries(KINDS);
const UJI = ['geser', 'putar'];
const CONTOH = { id: 'contoh', kind: 'awal', takik: 0, time: '17 Des 2026', bins: FOTO_1.bins, residPx: FOTO_1.residPx, thumb: 'foto-1.jpg', contoh: true };
// Ambang contoh (bisa diubah di kode): lompatan dianggap "tetap" bila berubah < 2% lebar
// di antara foto uji; jejak dianggap "sudah mendekati target" bila semua detektor < 3% dari garis target.
const TETAP = 0.02, DEKAT = 0.03;
let st = { photos: [], skip: [], sel: 'contoh', kind: 'awal', takik: 0 };

const all = () => [CONTOH, ...st.photos];
const cur = () => all().find((p) => p.id === st.sel) || CONTOH;
const num = (x, d = 1) => x.toFixed(d).replace('.', ',');
const pc = (x, d = 0) => num(x * 100, d) + '%';
const sgn = (x, d = 1) => (x > 0.0005 ? '+' : x < -0.0005 ? '−' : '±') + num(Math.abs(x * 100), d);
const tk = (t) => (t > 0 ? '+' : t < 0 ? '−' : '') + num(Math.abs(t), 1).replace(',0', '');
const nama = (p) => (p.contoh ? 'Contoh: foto 17 Des 2026 (0.992 mA / 158.8 kV)' : `${KL[p.kind]}${UJI.includes(p.kind) ? ' · takik ' + tk(p.takik) : ''} · ${p.time}`);
const prev = (p) => { const i = st.photos.findIndex((q) => q.id === p.id); return i > 0 ? st.photos[i - 1] : null; };
const use = (i) => !st.skip.includes(i + 1);
const F = '<span class="tag f">Terukur</span>', D = '<span class="tag d">Dugaan</span>';
const cover = (p) => p.bins.filter((b) => b.red != null && b.blue != null).length;
const msg = (t) => { $('h-msg').textContent = t; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { msg('Foto tidak bisa disimpan di browser ini; hasilnya hilang bila halaman ditutup.'); } };

// ----- layar dari foto -----
const cv = $('hcv');
function drawCanvas(p, q, tl) {
  const w = cv.clientWidth || 600, h = innerWidth <= 900 ? 220 : 300, dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const bh = h / NB, ch = bh / CH;
  for (let i = 0; i < NB; i++) { c.fillStyle = i % 2 ? '#13b33f' : '#0e8f31'; c.fillRect(0, i * bh, w, bh); }
  if (q) q.bins.forEach((m, j) => {
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (const k of ['red', 'blue']) if (m[k] != null) c.fillRect(m[k] * w - 1.5, j * ch, 3, Math.max(1.5, ch - 0.5));
  });
  p.bins.forEach((m, j) => {
    const y = j * ch, hh = Math.max(1.5, ch - 0.5);
    if (m.red != null) { c.fillStyle = '#ff3b2f'; c.fillRect(m.red * w - 2, y, 4, hh); }
    if (m.blue != null) { c.fillStyle = '#1f3dff'; c.fillRect(m.blue * w - 3, y, 6, hh); }
  });
  c.setLineDash([7, 5]); c.lineWidth = 2;
  for (const [k, col] of [['red', '#ffd0cc'], ['blue', '#c9d2ff']]) { c.strokeStyle = col; c.beginPath(); c.moveTo(tl[k] * w, 0); c.lineTo(tl[k] * w, h); c.stroke(); }
  c.setLineDash([]);
  for (let i = 0; i < NB; i++) if (!use(i)) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, i * bh, w, bh); }
  c.fillStyle = 'rgba(255,255,255,.9)'; c.font = '12px Fira Sans, sans-serif';
  for (let i = 0; i < NB; i++) c.fillText(String(i + 1), w - 18, i * bh + bh / 2 + 4);
  c.font = '600 12px Fira Sans, sans-serif';
  c.fillText('target', Math.max(tl.red, tl.blue) * w + 6, 14);
}

// ----- langkah perbaikan, disusun dari angka foto -----
const change = (a, b) => perDetector(a.bins).map((d, i) => { const e = perDetector(b.bins)[i]; return d.score != null && e.score != null ? d.score - e.score : null; });
function changeText(kind) {
  const ps = st.photos.filter((x) => x.kind === kind);
  if (!ps.length) return '';
  const p = ps[ps.length - 1], q = prev(p);
  if (!q) return `<p class="k">${F} Ada fotonya, tapi belum ada foto sebelumnya untuk dibandingkan.</p>`;
  const dv = change(p, q).map((v, i) => [v, i + 1]).filter(([v], i) => v != null && use(i));
  const top = dv.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 3);
  return `<p class="k">${F} Dibanding foto sebelumnya (${nama(q)}): perubahan terbesar ${top.map(([v, n]) => `detektor ${n} ${sgn(v)}%`).join(', ')} lebar.${noise() != null ? ` Beda antar foto tanpa mengubah apa pun: ${num(noise() * 100)}% — perubahan sekecil itu belum tentu nyata.` : ''}</p>`;
}
function noise() {
  const ps = st.photos.filter((x) => x.kind === 'ulang');
  let m = null;
  for (let i = 1; i < ps.length; i++) for (const v of change(ps[i], ps[i - 1])) if (v != null) m = Math.max(m ?? 0, Math.abs(v));
  return m;
}
function ujiText(kind, alat) {
  const ps = st.photos.filter((x) => x.kind === kind);
  const r = bestTakik(ps.map((x) => ({ takik: x.takik, det: perDetector(x.bins) })), st.skip);
  if (r.status === 'kurang') return `<p class="k"><b>Belum bisa dihitung:</b> perlu foto di minimal 3 posisi takik berbeda${r.ts.length ? ` (sekarang: ${r.ts.map(tk).join(', ')})` : ''}.</p>`;
  const tabel = r.measured.map((m) => `takik ${tk(m.takik)}: ${pc(m.weakest, 1)}`).join(' · ');
  if (r.status === 'datar') return `<p class="k">${F} Detektor terlemah per posisi — ${tabel}.</p><p class="k"><b>Tidak ada posisi yang jelas lebih baik</b> (beda kurang dari 0,5% lebar di rentang ini). Perluas uji ke ${tk(r.ts[0] - 1)} dan ${tk(r.ts[r.ts.length - 1] + 1)}; bila tetap datar, ${kind === 'geser' ? 'posisi geser generator' : 'putaran kolimator'} kemungkinan bukan penyebab utamanya ${D}.</p>`;
  if (r.status === 'ujung') return `<p class="k">${F} Detektor terlemah per posisi — ${tabel}.</p><p class="k"><b>Terbaik ada di ujung rentang uji (takik ${tk(r.takik)}).</b> Puncaknya mungkin di luar rentang: tambah foto di takik ${tk(r.takik + (r.takik >= r.ts[r.ts.length - 1] ? 1 : -1))}, lalu lihat lagi.</p>`;
  return `<p class="k">${F} Detektor terlemah per posisi — ${tabel}.</p><p class="k"><b>Saran: ${alat} ke takik ${tk(r.takik)}</b> (setengah takik terdekat: ${tk(Math.round(r.takik * 2) / 2)}). Di situ detektor terlemah diperkirakan ${pc(r.weakest, 1)} ${D} perkiraan dari parabola yang dicocokkan ke foto-foto uji, bukan ukuran. Setelah disetel, foto lagi untuk memastikan.</p>`;
}
function jumpText(p) {
  const js = ['blue', 'red'].flatMap((k) => boundaryJumps(p.bins, k)).filter((j) => j.batas != null);
  if (!js.length) return `<p class="k">${F} Tidak ada lompatan ≥ 4% lebar tepat di batas detektor pada foto ini.${cover(p) < 72 ? ` Tapi hanya ${cover(p)} dari ${NB * CH} kanal terbaca, jadi lompatan bisa terlewat; foto ulang lebih dekat dan tajam.` : ''}</p>`;
  const uji = st.photos.filter((x) => UJI.includes(x.kind));
  return js.map((j) => {
    const w = j.k === 'blue' ? 'biru' : 'merah';
    let t = `${F} Lompatan ${w} ${sgn(j.d)}% lebar di batas detektor ${j.batas}→${j.batas + 1}.`;
    if (uji.length >= 2) {
      const v = uji.map((x) => jumpAt(x.bins, j.k, j.batas)).filter((x) => x != null);
      const sp = Math.max(...v) - Math.min(...v);
      t += ` Di ${v.length} foto uji besarnya ${v.map((x) => sgn(x)).join(', ')} (rentang ${num(sp * 100)}%).`;
      t += sp < TETAP
        ? ` ${D} Tetap walau pancaran digeser → penyebabnya papan detektor ${j.batas} atau ${j.batas + 1}, bukan arah pancaran. Ketuk nama detektor itu di atas untuk mengabaikannya, lalu laporkan ke vendor atau teknisi detektor.`
        : ` ${D} Berubah saat pancaran digeser → ikut arah pancaran; lanjutkan setelan geser/putar.`;
    } else t += ` Lakukan uji geser (langkah 6): bila lompatan ini tetap sama besar di semua posisi, ${D} penyebabnya papan detektor ${j.batas} atau ${j.batas + 1}, bukan arah pancaran.`;
    return `<p class="k">${t}</p>`;
  }).join('');
}
function steps(p, det, tl) {
  const gap = det.map((d, i) => (use(i) && d.score != null ? Math.max(tl.red - d.red, tl.blue - d.blue) : null));
  const worst = gap.map((g, i) => [g, i + 1]).filter(([g]) => g != null).sort((a, b) => b[0] - a[0]);
  const weak = worst.slice(0, 3).map(([, n]) => n);
  const akhir = st.photos.filter((x) => x.kind === 'akhir').pop();
  let akhirT = '';
  if (akhir) {
    const da = perDetector(akhir.bins), ta = targetLines(da, st.skip);
    const g = Math.max(...da.map((d, i) => (use(i) && d.score != null ? Math.max(ta.red - d.red, ta.blue - d.blue) : 0)));
    akhirT = `<p class="k">${F} Foto akhir: jarak terjauh ke garis target ${pc(g, 1)} lebar. ${g < DEKAT ? 'Di bawah 3%: jejak sudah mendekati lurus sejajar.' : 'Masih di atas 3%: belum lurus.'} (Batas 3% adalah nilai contoh, bukan dari pabrik.)</p>`;
  }
  return [
    ['Catat kondisi awal', `Foto layar <i>Array Response</i> (jenis "Foto awal"). Catat angka kV/mA di bawah layar dan nilai HTR STBY di kontrol generator; jangan ubah setting generator tanpa manual.`,
      `<p class="k">${F} Foto yang dipilih: detektor terjauh dari garis target ${weak.join(', ')} (terjauh ${pc(worst[0][0], 1)} lebar).</p>`],
    ['Bersihkan celah pancaran', 'X-ray mati (kunci off). Bersihkan celah tempat pancaran keluar di tunnel dari benda, debu, stiker, atau lakban. Nyalakan, lalu foto dengan jenis "Setelah bersihkan celah".', changeText('bersih')],
    ['Setel kaki mesin rata', 'Waterpass di rangka atau belt, memanjang dan melintang; tidak ada kaki yang goyang. Foto dengan jenis "Setelah setel kaki".', changeText('kaki')],
    ['Kencangkan baut dudukan, foto ulang 2–3 kali', 'X-ray mati, tandai posisi baut slot dengan spidol, kencangkan. Nyalakan lalu foto 2–3 kali tanpa mengubah apa pun (jenis "Foto ulang tanpa mengubah apa pun"). Bedanya menunjukkan ketelitian foto; bila besar, dudukan mungkin masih longgar.',
      noise() != null ? `<p class="k">${F} Beda terbesar antar foto tanpa mengubah apa pun: ${num(noise() * 100)}% lebar.</p>` : ''],
    ['Periksa rangka dan bracket generator', 'X-ray mati. Tempelkan siku atau penggaris lurus ke rangka atau bracket, cari bengkok, retak las, baut hilang, atau bekas benturan. Bila baut slot sudah mentok, kemungkinan rangkanya bergeser; perbaikan rangka biasanya pekerjaan vendor.', ''],
    ['Uji geser generator', 'Tempel skala kertas di samping slot: posisi sekarang = takik 0, tentukan sisi "+". X-ray mati tiap kali menggeser. Foto di −2, −1, 0, +1, +2 takik dengan jenis "Uji geser generator" dan isi posisi takiknya. Halaman memilih posisi yang membuat detektor terlemah paling kuat.', ujiText('geser', 'geser generator')],
    ['Uji putar kolimator', 'Setelah geser diterapkan. Tandai cincin kolimator = takik 0, tentukan sisi "+". Foto di −2, −1, 0, +1, +2 takik dengan jenis "Uji putar kolimator".', ujiText('putar', 'putar cincin kolimator')],
    ['Periksa lompatan di batas detektor', 'Lompatan tajam tepat di batas dua detektor tidak cocok dengan pancaran yang bergeser (yang berubah halus). Cek dengan foto uji dari langkah 6.', jumpText(p)],
    ['Cek akhir', 'Foto akhir (jenis "Foto akhir"): jejak harus mendekati garis target, lurus sejajar. Uji citra dengan test piece, lalu ukur kebocoran radiasi dengan survey meter. Simpan foto sebelum dan sesudah.', akhirT],
  ];
}

// ----- tampilan -----
function render() {
  const p = cur(), q = p.contoh ? null : prev(p), det = perDetector(p.bins), tl = targetLines(det, st.skip);
  const qd = q ? perDetector(q.bins) : null;
  $('h-nama').textContent = nama(p);
  $('h-vs').textContent = q ? `Abu-abu = foto sebelumnya (${nama(q)}); Δ = perubahan skor detektor dibanding foto itu, dalam % lebar.` : '';
  drawCanvas(p, q, tl);
  const at = (x) => Math.min(100, (x / 0.5) * 100);
  $('hbars').innerHTML = det.map((d, i) => `<div class="fb${use(i) ? '' : ' off'}"><button class="dk" data-skip="${i + 1}" aria-pressed="${!use(i)}" title="Ketuk untuk ${use(i) ? 'mengabaikan' : 'memakai lagi'} detektor ini">Detektor ${i + 1}</button>
    <div class="tr"><i class="t" style="left:${at(tl.red)}%"></i><i class="t b2" style="left:${at(tl.blue)}%"></i>${d.red != null ? `<i class="r" style="left:${at(d.red)}%"></i>` : ''}${d.blue != null ? `<i class="b" style="left:${at(d.blue)}%"></i>` : ''}</div>
    <span>${d.red != null ? `m ${pc(d.red)} · b ${pc(d.blue)}` : 'tidak terbaca'}${qd && d.score != null && qd[i].score != null ? `<br>Δ ${sgn(d.score - qd[i].score)}` : ''}</span></div>`).join('');
  const sc = det.map((d, i) => [d.score, i + 1]).filter(([s], i) => s != null && use(i)).sort((a, b) => b[0] - a[0]);
  const flip = det.map((d, i) => (d.blue != null && d.blue < d.red ? i + 1 : 0)).filter(Boolean);
  $('hfind').innerHTML = [
    `${F} Paling kanan (sinyal terkuat): detektor ${sc.slice(0, 2).map((o) => o[1]).join(' dan ')}. Paling kiri: detektor ${sc.slice(-3).map((o) => o[1]).sort((a, b) => a - b).join(', ')}.`,
    flip.length ? `${F} Biru berada di kiri merah hanya di detektor ${flip.join(', ')}.` : '',
    `${F} ${cover(p)} dari ${NB * CH} kanal terbaca merah dan biru; garis tepi grafik diluruskan dengan sisa ±${num(p.residPx)} piksel.${cover(p) < 72 ? ' Kanal terbaca sedikit: angka per detektor masih bisa dipakai, tapi lompatan di batas detektor bisa terlewat.' : ''}`,
  ].filter(Boolean).map((t) => `<li>${t}</li>`).join('');
  $('h-steps').innerHTML = steps(p, det, tl).map(([t, k, r]) => `<li><div><h3>${t}</h3><p class="k">${k}</p>${r ? `<div class="res">${r}</div>` : ''}</div></li>`).join('');
  $('h-list').innerHTML = all().map((x) => `<span class="chip"><button data-sel="${x.id}" aria-pressed="${x.id === p.id}">${nama(x)}</button>${x.contoh ? '' : `<button class="del" data-del="${x.id}" aria-label="Hapus foto ${nama(x)}">×</button>`}</span>`).join('');
  $('himg').src = p.thumb;
  $('h-kind').value = st.kind; $('h-takik').value = st.takik;
  $('h-tk').hidden = !UJI.includes(st.kind);
}

async function baca(file) {
  msg('Membaca foto…');
  await new Promise((r) => setTimeout(r, 30));
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const W = Math.round(img.naturalWidth * s), H = Math.round(img.naturalHeight * s);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
    const r = extractTraces(x.getImageData(0, 0, W, H).data, W, H);
    if (!r.ok) { msg(r.alasan); return; }
    const t = document.createElement('canvas'); t.width = 360; t.height = Math.round((H * 360) / W);
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    const p = { id: String(Date.now()), kind: st.kind, takik: st.takik, time: new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      bins: r.bins, residPx: r.residPx, thumb: t.toDataURL('image/jpeg', 0.7) };
    st.photos.push(p); st.sel = p.id;
    msg(`Terbaca: ${cover(r)} dari ${NB * CH} kanal, garis tepi ±${num(r.residPx)} px.`);
    save(); render();
  } catch {
    msg('Foto tidak bisa dibuka. Coba foto JPEG atau PNG.');
  } finally { URL.revokeObjectURL(url); $('h-file').value = ''; }
}

let armed = 0;
function bind() {
  $('h-file').addEventListener('change', (e) => { if (e.target.files[0]) baca(e.target.files[0]); });
  $('h-kind').addEventListener('change', (e) => { st.kind = e.target.value; save(); render(); });
  $('h-takik').addEventListener('input', (e) => { const v = Number(e.target.value); if (Number.isFinite(v)) { st.takik = v; save(); } });
  $('h-list').addEventListener('click', (e) => {
    const s = e.target.closest('[data-sel]'), d = e.target.closest('[data-del]');
    if (s) { st.sel = s.dataset.sel; save(); render(); }
    if (d) { st.photos = st.photos.filter((x) => x.id !== d.dataset.del); if (st.sel === d.dataset.del) st.sel = 'contoh'; save(); render(); }
  });
  $('hbars').addEventListener('click', (e) => {
    const b = e.target.closest('[data-skip]'); if (!b) return;
    const n = Number(b.dataset.skip);
    st.skip = st.skip.includes(n) ? st.skip.filter((x) => x !== n) : [...st.skip, n];
    if (st.skip.length >= NB - 2) st.skip = st.skip.filter((x) => x !== n);
    save(); render();
  });
  $('h-clear').addEventListener('click', (e) => {
    if (Date.now() - armed > 4000) { armed = Date.now(); e.target.textContent = 'Yakin? Ketuk lagi untuk menghapus'; setTimeout(() => { e.target.textContent = 'Hapus semua foto saya'; }, 4000); return; }
    st.photos = []; st.skip = []; st.sel = 'contoh'; armed = 0; e.target.textContent = 'Hapus semua foto saya'; save(); render(); msg('Semua foto Anda dihapus dari browser ini.');
  });
  new ResizeObserver(() => drawCanvas(cur(), cur().contoh ? null : prev(cur()), targetLines(perDetector(cur().bins), st.skip))).observe(cv);
}

function start(d) {
  let s = d && Array.isArray(d.photos) ? d : null;
  if (!s) { try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; } }
  if (s && Array.isArray(s.photos)) st = { ...st, ...s };
  if (!all().some((p) => p.id === st.sel)) st.sel = 'contoh';
  bind(); render();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => st);
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
