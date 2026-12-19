// Generator mockup HTML untuk desain Tab Peralatan (bukan kode aplikasi).
// Data unit, lokasi, jumlah, dan isi riwayat = data asli Supabase per 19 Des 2026 (lihat dokumen desain).
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
rmSync('pages', { recursive: true, force: true });
mkdirSync('pages', { recursive: true });

// Ikon: path lucide (stroke 2).
const P = {
  pkg: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.16"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  act: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  rad: '<path d="M12 12h.01"/><path d="M14 15.4641a4 4 0 0 1-4 0L7.52786 19.74597 A 1 1 0 0 0 7.99303 21.16211 10 10 0 0 0 16.00697 21.16211 1 1 0 0 0 16.47214 19.74597z"/><path d="M16 12a4 4 0 0 0-2-3.464l2.472-4.282a1 1 0 0 1 1.46-.305 10 10 0 0 1 4.006 6.94A1 1 0 0 1 21 12z"/><path d="M8 12a4 4 0 0 1 2-3.464L7.528 4.254a1 1 0 0 0-1.46-.305 10 10 0 0 0-4.006 6.94A1 1 0 0 0 3 12z"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  img: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  report: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  tri: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4 12 14.01l-3-3"/>',
  doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
  clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
};
const ic = (n, c = 'w-4 h-4') => `<svg class="${c} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;

const GRAD = 'from-stone-400 via-stone-500 to-stone-700'; // usulan warna ikon tab Peralatan
const banner = `<div class="bg-amber-300 text-amber-950 text-[11px] font-bold text-center py-1 px-2">MOCKUP DESAIN · belum diimplementasikan · data unit &amp; riwayat = data asli 19 Des 2026</div>`;

const tabsPage2 = [
  ['BA Serah', 'doc', 'from-teal-400 via-teal-500 to-emerald-600'],
  ['Preventive', 'clip', 'from-lime-400 via-green-500 to-emerald-600'],
  ['Report', 'report', 'from-blue-500 via-blue-600 to-indigo-700'],
  ['TIP', 'tri', 'from-amber-400 via-yellow-500 to-amber-600'],
  ['Generator', 'rad', 'from-amber-600 via-amber-800 to-amber-950'],
  ['Peralatan', 'pkg', GRAD],
  ['Data', 'db', 'from-fuchsia-400 via-purple-500 to-indigo-600'],
];

const shell = (body, { overlay = '', active = 'Peralatan' } = {}) => { const [, AI, AG] = tabsPage2.find((t) => t[0] === active); return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../out.css"></head>
<body class="bg-slate-100 font-sans antialiased"><div class="relative min-h-screen">${banner}
<div class="bg-white">
  <div class="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 px-4 py-4 border-b border-blue-700/50">
    <div class="flex items-center gap-3">
      <div class="w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-b ${AG} border-t border-white/40 ring-2 ring-white/20 text-white">${ic(AI, 'w-5 h-5')}</div>
      <div><div class="flex items-center gap-2"><h1 class="text-xl font-black text-white tracking-tight">SSES T2</h1><span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/25 text-blue-100 border border-blue-400/30">${active}</span></div>
      <p class="text-blue-200 text-xs font-medium">WhatsApp Report Generator</p></div>
    </div>
  </div>
  <div class="bg-slate-50 border-b border-slate-200"><div class="grid grid-cols-4">
    ${Array.from({ length: 8 }).map((_, i) => { const t = tabsPage2[i]; const br = (i + 1) % 4 ? 'border-r' : ''; const bb = i < 4 ? 'border-b' : '';
      if (!t) return `<div class="min-h-[70px] bg-slate-100/60 ${br} ${bb} border-slate-200"></div>`;
      const [l, n, g] = t; const a = l === active;
      return `<div class="min-h-[70px] py-2 px-1 flex flex-col items-center justify-center gap-1.5 ${br} ${bb} border-slate-200 ${a ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'}"><div class="w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-b ${g} text-white">${ic(n, 'w-4 h-4')}</div><span class="text-[10px] font-bold">${l}</span></div>`; }).join('')}
  </div><div class="bg-slate-100 px-3 py-1.5 border-t border-slate-200 text-[11px] font-bold text-blue-700 flex justify-between"><span>‹ Halaman 1</span><span class="text-slate-400">Halaman 2/2</span></div></div>
  ${body}
</div>${overlay}</div></body></html>`; };

// ---------- Data asli ----------
// Jumlah unit milik API per lokasi (penempatan aktif). Total 128.
const LOKASI = [
  ['Arrival F', 3], ['Arrival Hall F', 1], ['Breakdown Umrah', 2], ['HBSCP', 15], ['HBSCP Umrah', 2],
  ['PSCP D', 24], ['PSCP E', 16], ['PSCP F', 16], ['PSCP Umrah', 23], ['Redline Arrival F', 1],
  ['Redline Arrival Umrah', 1], ['Ruang Monitoring Custom', 1], ['Ruang Monitoring E1', 4], ['SSCP E', 4],
  ['SSCP F', 4], ['Transfer Desk D', 2], ['Transfer Desk E', 2], ['Workshop SSES T2', 1], ['X-Ray Conveyor Belt', 6],
];
const JENIS = [['Semua', 128], ['X-Ray', 42], ['HHMD', 26], ['WTMD', 21], ['Extension Conveyor', 12], ['Access Control', 11], ['Body Scanner', 8], ['ETD', 6], ['Mirroring X-Ray', 1], ['ATRS', 1]];
// PSCP F: unit, S/N, dan jumlah riwayat (aturan pencocokan teks v1, lihat dokumen).
const PSCPF = {
  1: [['X-Ray', 'X-Ray Rapiscan 620DV', '6154318', 13, 3, 0, '19 Des'], ['WTMD', 'WTMD CEIA HI-PE/PZ Multizone', '21106044080', 0, 3, 1, '11 Des'], ['HHMD', 'HHMD CEIA', '36100110975', 0, 1, 0, '11 Des']],
  2: [['X-Ray', 'X-Ray Rapiscan Orion 920DX', '6252342', 4, 4, 1, '19 Des'], ['Body Scanner', 'Body Scanner Leidos Provision 2', 'PV-21037', 0, 4, 0, '12 Des'], ['WTMD', 'WTMD CEIA HI-PE/PZ Multizone', '21706037239', 0, 4, 0, '12 Des'], ['HHMD', 'HHMD CEIA', '36100110968', 1, 1, 0, '12 Des']],
  3: [['X-Ray', 'X-Ray Rapiscan 620DV', '6154266', 2, 4, 0, '19 Des'], ['ETD', 'ETD Leidos B220', '0817-B220-7543', 0, 1, 0, '18 Okt'], ['WTMD', 'WTMD CEIA HI-PE/PZ Multizone', '21106044053', 0, 4, 1, '13 Des'], ['HHMD', 'HHMD CEIA', '36100110963', 0, 1, 0, '13 Des']],
  4: [['X-Ray', 'X-Ray Rapiscan 620DV', '6191221', 0, 3, 0, '14 Des'], ['ATRS', 'ATRS', null, 5, 0, 2, '19 Des'], ['Body Scanner', 'Body Scanner Leidos Provision 2', 'PV-20533', 0, 3, 0, '14 Des'], ['WTMD', 'WTMD CEIA HI-PE/PZ Multizone', '21106044014', 0, 3, 0, '14 Des'], ['HHMD', 'HHMD CEIA', '36100110960', 0, 1, 0, '14 Des']],
};

const jenisColor = { 'X-Ray': 'bg-indigo-100 text-indigo-800', WTMD: 'bg-emerald-100 text-emerald-800', HHMD: 'bg-teal-100 text-teal-800', 'Body Scanner': 'bg-purple-100 text-purple-800', ETD: 'bg-pink-100 text-pink-800', ATRS: 'bg-orange-100 text-orange-800' };
const counts = (p, k, g) => `<div class="flex items-center gap-1.5 text-[11px] font-bold">
  <span class="flex items-center gap-0.5 ${p ? 'text-rose-700' : 'text-slate-300'}">${ic('wrench', 'w-3 h-3')}${p}</span>
  <span class="flex items-center gap-0.5 ${g ? 'text-indigo-700' : 'text-slate-300'}">${ic('act', 'w-3 h-3')}${g}</span>
  <span class="flex items-center gap-0.5 ${k ? 'text-slate-700' : 'text-slate-300'}">${ic('gauge', 'w-3 h-3')}${k}</span></div>`;
const unitRow = ([j, t, sn, p, k, g, last], hl = false) => `
<div class="flex items-center gap-2.5 px-3 py-2.5 min-h-[56px] ${hl ? 'bg-blue-50 ring-2 ring-blue-500 ring-inset' : 'bg-white'} border-t border-slate-100">
  <span class="text-[10px] font-black px-1.5 py-0.5 rounded ${jenisColor[j] || 'bg-slate-100 text-slate-700'} w-[72px] text-center shrink-0">${j}</span>
  <div class="min-w-0 flex-1"><p class="text-[13px] font-bold text-slate-800 truncate">${t}</p>
  <p class="text-[11px] text-slate-500 font-mono">${sn ? 'S/N ' + sn : '<span class="font-sans italic">S/N belum ada</span>'}</p></div>
  <div class="flex flex-col items-end gap-0.5">${counts(p, k, g)}<span class="text-[10px] text-slate-400">terakhir ${last}</span></div>
  ${ic('right', 'w-4 h-4 text-slate-400')}
</div>`;
const lokHeader = (n, c, open) => `
<div class="flex items-center justify-between px-3 py-3 min-h-[48px] ${open ? 'bg-slate-800 text-white' : 'bg-white text-slate-800'} rounded-t-xl ${open ? '' : 'rounded-b-xl'} border ${open ? 'border-slate-800' : 'border-slate-200'}">
  <div class="flex items-center gap-2 min-w-0">${ic('pin', 'w-4 h-4')}<span class="font-bold text-sm">${n}</span></div>
  <div class="flex items-center gap-2"><span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${open ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}">${c} unit</span>${ic(open ? 'down' : 'right', 'w-4 h-4')}</div>
</div>`;

// ---------- Layar 1: daftar per lokasi ----------
const listBody = (hlFirst = false) => `
<div class="p-3 space-y-3">
  <div class="grid grid-cols-3 gap-2">
    <div class="rounded-xl border border-slate-200 p-2.5"><p class="text-[10px] font-bold text-slate-500 uppercase">Unit milik API</p><p class="text-xl font-black text-slate-900">128</p></div>
    <div class="rounded-xl border border-slate-200 p-2.5"><p class="text-[10px] font-bold text-slate-500 uppercase">Lokasi</p><p class="text-xl font-black text-slate-900">19</p></div>
    <div class="rounded-xl border border-slate-200 p-2.5"><p class="text-[10px] font-bold text-slate-500 uppercase">S/N kosong</p><p class="text-xl font-black text-amber-600">25</p></div>
  </div>
  <div class="flex items-center gap-2 border border-slate-300 rounded-xl px-3 min-h-[44px] bg-white">${ic('search', 'w-4 h-4 text-slate-400')}<span class="text-base text-slate-400">Cari lokasi, tipe, S/N, no. sertifikasi…</span></div>
  <div class="flex gap-1.5 overflow-hidden">${JENIS.slice(0, 6).map(([t, n], i) => `<span class="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${i === 0 ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600'}">${t} <span class="${i === 0 ? 'text-slate-300' : 'text-slate-400'}">${n}</span></span>`).join('')}</div>
  <div class="flex items-center gap-3 text-[11px] text-slate-500"><span class="flex items-center gap-1 text-rose-700">${ic('wrench', 'w-3 h-3')} Perbaikan</span><span class="flex items-center gap-1 text-indigo-700">${ic('act', 'w-3 h-3')} Kegiatan</span><span class="flex items-center gap-1 text-slate-700">${ic('gauge', 'w-3 h-3')} Kalibrasi</span><span class="ml-auto">jumlah riwayat</span></div>
  ${LOKASI.slice(0, 7).map(([n, c]) => lokHeader(n, c, false)).join('<div class="h-0"></div>')}
  <div>
    ${lokHeader('PSCP F', 16, true)}
    <div class="border-x border-b border-slate-200 rounded-b-xl overflow-hidden">
      ${Object.entries(PSCPF).map(([t, rows]) => `<div class="px-3 py-1.5 bg-slate-100 text-[11px] font-black text-slate-600 uppercase tracking-wide border-t border-slate-200">Titik ${t} · PSCP F ${t}</div>${rows.map((r, i) => unitRow(r, hlFirst && t === '1' && i === 0)).join('')}`).join('')}
    </div>
  </div>
  ${LOKASI.slice(8, 11).map(([n, c]) => lokHeader(n, c, false)).join('')}
  <p class="text-center text-[11px] text-slate-400">… 8 lokasi lain</p>
</div>`;
const s1 = shell(listBody());

// ---------- Panel detail (bottom sheet, 2 halaman geser) ----------
const kv = (k, v, mono = false) => `<div class="py-2 border-b border-slate-100 flex gap-3"><dt class="w-[120px] shrink-0 text-[12px] text-slate-500">${k}</dt><dd class="text-[13px] font-semibold text-slate-900 ${mono ? 'font-mono' : ''} break-all">${v}</dd></div>`;
const empty = (t) => `<span class="italic font-normal text-slate-400">${t}</span>`;

const sheetHead = (page) => `
<div class="pt-2 pb-0 bg-white rounded-t-2xl">
  <div class="mx-auto w-10 h-1.5 rounded-full bg-slate-300"></div>
  <div class="px-4 pt-2 flex items-start gap-3">
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-1.5 flex-wrap"><span class="text-xs font-bold px-2 py-0.5 bg-slate-800 text-white rounded flex items-center gap-1">${ic('pin', 'w-3 h-3')} PSCP F 1</span><span class="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200">API</span><span class="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">operasi</span></div>
      <p class="text-base font-black text-slate-900 mt-1">X-Ray Rapiscan 620DV</p>
      <p class="text-xs text-slate-500 font-mono">S/N 6154318</p>
    </div>
    <button class="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">${ic('x', 'w-5 h-5')}</button>
  </div>
  <div class="mt-3 grid grid-cols-2 px-4">
    <div class="pb-2 text-center text-sm font-bold ${page === 0 ? 'text-blue-700 border-b-2 border-blue-700' : 'text-slate-500 border-b border-slate-200'}">Info</div>
    <div class="pb-2 text-center text-sm font-bold ${page === 1 ? 'text-blue-700 border-b-2 border-blue-700' : 'text-slate-500 border-b border-slate-200'}">Riwayat <span class="text-[11px] px-1.5 py-0.5 rounded-full ${page === 1 ? 'bg-blue-100' : 'bg-slate-100'}">16</span></div>
  </div>
</div>`;

// Placeholder foto unit (BUKAN foto asli; 0 unit punya foto per 19 Des 2026).
const unitPhoto = (cls) => `<div class="${cls} relative" style="background:linear-gradient(135deg,#475569,#0f172a)"><svg viewBox="0 0 200 120" class="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid meet"><rect x="20" y="52" width="160" height="10" rx="2" fill="#334155"/><rect x="62" y="22" width="76" height="52" rx="6" fill="#cbd5e1" stroke="#e2e8f0"/><rect x="74" y="36" width="52" height="30" rx="3" fill="#1e293b"/><rect x="66" y="74" width="68" height="26" rx="3" fill="#94a3b8"/><rect x="80" y="28" width="40" height="5" rx="1" fill="#0ea5e9"/></svg><span class="absolute top-2 left-2 text-[10px] font-black text-white bg-amber-600 px-1.5 py-0.5 rounded">CONTOH</span></div>`;
const infoPaneF = (withPhoto) => `
<div class="px-4 pb-6">
  ${withPhoto ? `<div class="mt-3 relative rounded-xl overflow-hidden border border-slate-200">${unitPhoto('w-full h-48')}
    <span class="absolute top-2 right-2 bg-black/60 text-white text-[11px] font-bold px-2 py-1 rounded-lg flex items-center gap-1">${ic('img', 'w-3.5 h-3.5')} ketuk untuk perbesar</span>
    <span class="absolute bottom-2 left-2 bg-black/60 text-white text-[11px] px-2 py-1 rounded-lg">Foto unit · diunggah di Data › Unit Peralatan</span></div>`
  : `<div class="mt-3 flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
    <div class="w-14 h-14 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400">${ic('cam', 'w-6 h-6')}</div>
    <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-600">Foto unit belum ada</p><p class="text-[11px] text-slate-500">Tambahkan di <b>Data › Unit Peralatan</b> (wajib login)</p></div>
    <span class="shrink-0 min-h-[44px] px-3 flex items-center rounded-lg bg-white border border-slate-300 text-xs font-bold text-blue-700">Buka Data ›</span>
  </div>`}
  <p class="mt-4 text-[11px] font-black text-slate-500 uppercase tracking-wide">Identitas</p>
  <dl>
    ${kv('Jenis', 'X-Ray')}
    ${kv('Tipe', 'X-Ray Rapiscan 620DV')}
    ${kv('Varian', 'Cabin')}
    ${kv('Serial Number', '6154318 <span class="inline-flex align-middle ml-1 text-slate-400">' + ic('copy', 'w-3.5 h-3.5') + '</span>', true)}
    ${kv('No. Sertifikasi', 'S/XR-C.B012/DKP/XII/2016', true)}
    ${kv('Kode Sumber', empty('belum diisi'))}
    ${kv('Milik', 'API')}
  </dl>
  <p class="mt-4 text-[11px] font-black text-slate-500 uppercase tracking-wide">Penempatan &amp; teknis</p>
  <dl>
    ${kv('Lokasi', 'PSCP F · titik 1')}
    ${kv('Status', 'operasi')}
    ${kv('Tahun instalasi', '2015 <span class="font-normal text-slate-500">(± 11 tahun)</span>')}
    ${kv('Ampere', '8A')}
    ${kv('Catatan', empty('—'))}
  </dl>
  <p class="mt-4 text-[11px] font-black text-slate-500 uppercase tracking-wide flex items-center gap-1">${ic('rad', 'w-3.5 h-3.5')} Generator terpasang</p>
  <div class="mt-1 space-y-2">
    <div class="flex gap-3 items-center p-2.5 rounded-xl border border-slate-200"><div class="w-12 h-12 rounded-lg bg-slate-700 text-white flex items-center justify-center">${ic('img', 'w-5 h-5')}</div><div><span class="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-800 text-white">Horizontal</span><p class="font-mono font-bold text-sm mt-0.5">SA13-16-09</p><p class="text-[11px] text-slate-500">Perbaikan · 13 Des 2026</p></div></div>
    <div class="flex gap-3 items-center p-2.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50"><div class="w-12 h-12 rounded-lg bg-slate-200"></div><div><span class="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-300 text-slate-700">Vertikal</span><p class="text-sm font-semibold text-slate-500 mt-0.5">Belum tercatat</p></div></div>
  </div>
  <p class="mt-4 text-[11px] font-black text-slate-500 uppercase tracking-wide">Satu titik dengan unit ini</p>
  <div class="mt-1 flex gap-2"><span class="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700">WTMD · 21106044080 ›</span><span class="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700">HHMD · 36100110975 ›</span></div>
</div>`;
const infoPane = infoPaneF(false);

const swipeHint = `<div class="flex items-center justify-center gap-2 text-[11px] text-slate-500 py-1.5 bg-slate-50 border-b border-slate-100">${ic('hand', 'w-3.5 h-3.5')} Geser ke kiri untuk riwayat <span class="flex gap-1 ml-1"><span class="w-4 h-1.5 rounded-full bg-blue-600"></span><span class="w-1.5 h-1.5 rounded-full bg-slate-300"></span></span></div>`;
const summaryStrip = `<div class="grid grid-cols-3 gap-2 px-4 pt-3">
  <div class="rounded-xl bg-rose-50 border border-rose-200 p-2 text-center"><p class="text-lg font-black text-rose-700">13</p><p class="text-[10px] font-bold text-rose-800 flex items-center justify-center gap-1">${ic('wrench', 'w-3 h-3')} Perbaikan</p></div>
  <div class="rounded-xl bg-indigo-50 border border-indigo-200 p-2 text-center"><p class="text-lg font-black text-indigo-300">0</p><p class="text-[10px] font-bold text-indigo-800 flex items-center justify-center gap-1">${ic('act', 'w-3 h-3')} Kegiatan</p></div>
  <div class="rounded-xl bg-slate-50 border border-slate-200 p-2 text-center"><p class="text-lg font-black text-slate-800">3</p><p class="text-[10px] font-bold text-slate-700 flex items-center justify-center gap-1">${ic('gauge', 'w-3 h-3')} Kalibrasi</p></div>
</div>`;

// Riwayat asli (lokasi PSCP F 1 / "PSCP F No.1", peralatan X-Ray), terbaru di atas.
const H = [
  ['P', '19 Des 2026', 'M', '03:00 - 03:15', 'X-ray off; saklar stabilizer turun/off; UPS off', 'Pekerjaan Selesai', 'Agus'],
  ['P', '14 Des 2026', 'M', '07:00 - 07:18', 'Muncul notifikasi "Control panel not functional or bad connection"', 'Pekerjaan Selesai', 'Rifan'],
  ['P', '13 Des 2026', 'PS', '12:50 - 15:45', 'Notifikasi Control Panel Bad Connection dan Subsystem Fault', 'Pekerjaan Selesai', 'Dwisasono, Dimas, Sayuti, Gusmada & Rifan', 'gen'],
  ['K', '11 Des 2026', 'PS', '17:40 - 18:35', 'Pembersihan & kalibrasi X-Ray Rapiscan 620DV (bersama WTMD, HHMD)', 'Normal Operasi', '-'],
  ['P', '2 Des 2026', 'PS', '10:30 - 10:50', 'Perlu pemasangan harddisk eksternal', 'Pekerjaan Selesai', 'Yuli, Nandio, Sayuti & Wellynthon'],
  ['P', '28 Nov 2026', 'PS', '11:30 - 11:45', 'Terdapat notifikasi AA', 'Pekerjaan Selesai', 'Aly & Wellynthon'],
  ['K', '11 Nov 2026', 'PS', '18:40 - 19:50', 'Pembersihan & kalibrasi X-Ray Rapiscan 620DV (bersama WTMD)', 'Normal Operasi', '-'],
  ['P', '6 Nov 2026', 'PS', '15:00 - 15:11', 'Indikator lampu sensor nyala ketika tidak ada barang', 'Normal Operasi', 'Rifky', 'dup'],
];
const kind = { P: ['Perbaikan', 'wrench', 'bg-rose-600', 'text-rose-700'], K: ['Kalibrasi', 'gauge', 'bg-slate-700', 'text-slate-700'], G: ['Kegiatan', 'act', 'bg-indigo-600', 'text-indigo-700'] };
const histItem = ([k, d, sh, w, u, st, tk, flag], open = false) => { const [lbl, icn, bg, tx] = kind[k];
  return `<div class="relative pl-9">
  <div class="absolute left-0 top-1 w-7 h-7 rounded-full ${bg} text-white flex items-center justify-center ring-4 ring-white">${ic(icn, 'w-3.5 h-3.5')}</div>
  <div class="rounded-xl border ${open ? 'border-blue-400 shadow-md' : 'border-slate-200'} bg-white p-3">
    <div class="flex items-center gap-1.5 flex-wrap"><span class="text-[11px] font-black ${tx} uppercase">${lbl}</span><span class="text-[11px] text-slate-500">· ${d} · ${sh} · ${w}</span></div>
    <p class="text-[13px] font-semibold text-slate-800 mt-1 ${open ? '' : 'line-clamp-2'}">${u}</p>
    <div class="flex items-center gap-1.5 mt-1.5 flex-wrap"><span class="text-[10px] font-bold px-1.5 py-0.5 rounded ${st === 'Pekerjaan Selesai' || st === 'Normal Operasi' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${st}</span>
    ${tk !== '-' ? `<span class="text-[11px] text-slate-500 flex items-center gap-1 truncate">${ic('user', 'w-3 h-3')} ${tk}</span>` : ''}
    ${flag === 'gen' ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 flex items-center gap-1">${ic('rad', 'w-3 h-3')} ganti generator</span>` : ''}
    ${flag === 'dup' ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-300">2 laporan mirip</span>` : ''}</div>
  </div></div>`; };
const chips = (active) => `<div class="flex gap-1.5 px-4 pt-3 overflow-hidden">${[['Semua', 16], ['Perbaikan', 13], ['Kegiatan', 0], ['Kalibrasi', 3]].map(([t, n]) => `<span class="whitespace-nowrap px-3 py-2 rounded-full text-xs font-bold ${t === active ? 'bg-slate-800 text-white' : n ? 'bg-white border border-slate-300 text-slate-600' : 'bg-slate-50 border border-slate-200 text-slate-300'}">${t} ${n}</span>`).join('')}</div>`;
const monthHead = (m) => `<p class="pl-9 text-[11px] font-black text-slate-400 uppercase tracking-wide pt-1">${m}</p>`;
const riwayatPane = `
${chips('Semua')}
<div class="px-4 pt-3 pb-6 relative space-y-2.5">
  <div class="absolute left-[29px] top-5 bottom-6 w-0.5 bg-slate-200"></div>
  ${monthHead('Desember 2026')}
  ${H.slice(0, 5).map((h) => histItem(h)).join('')}
  ${monthHead('November 2026')}
  ${H.slice(5, 8).map((h) => histItem(h)).join('')}
  <p class="pl-9 text-[11px] text-slate-400">… 8 riwayat lebih lama (sejak 24 Sep 2026)</p>
</div>`;

// Panel detail digambar mengalir (bukan absolute) agar tinggi screenshot = tinggi isi panel.
const backdrop = (sheet) => `<div class="absolute inset-0 bg-slate-900/50"></div><div class="relative z-10 -mt-[230px] bg-white rounded-t-2xl shadow-2xl overflow-hidden">${sheet}</div>`;

const s2 = shell('', { overlay: backdrop(`${sheetHead(0)}${swipeHint}${summaryStrip}${infoPane}`) });

// Layar 3: sedang digeser (dua halaman terlihat sebagian)
const s3 = shell('', { overlay: backdrop(`${sheetHead(1)}
<div class="flex items-center justify-center gap-2 bg-slate-900 text-white text-xs font-bold py-2">${ic('left', 'w-4 h-4')} ${ic('hand', 'w-4 h-4')} jari menggeser ke kiri · panel Info bergeser keluar, Riwayat masuk</div>
<div class="relative overflow-hidden" style="height:1180px">
  <div class="absolute top-0 flex" style="width:200%;transform:translateX(-38%)">
    <div class="w-1/2 opacity-70">${summaryStrip}${infoPane}</div>
    <div class="w-1/2 border-l-4 border-blue-200">${riwayatPane}</div>
  </div>
</div>`) });

// Layar 4: halaman Riwayat
const s4 = shell('', { overlay: backdrop(`${sheetHead(1)}${riwayatPane}`) });

// Layar 5: satu Perbaikan dibuka
const detailP = `<div class="relative pl-9">
  <div class="absolute left-0 top-1 w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center ring-4 ring-white">${ic('wrench', 'w-3.5 h-3.5')}</div>
  <div class="rounded-xl border border-blue-400 shadow-md bg-white p-3 space-y-2">
    <div class="flex items-center gap-1.5 flex-wrap"><span class="text-[11px] font-black text-rose-700 uppercase">Perbaikan</span><span class="text-[11px] text-slate-500">· 13 Des 2026 · Shift PS · 12:50 - 15:45</span></div>
    <div><p class="text-[11px] font-bold text-slate-500 uppercase">Kerusakan</p><p class="text-[13px] text-slate-800">• Notifikasi Control Panel Bad Connection dan Subsystem Fault</p></div>
    <div><p class="text-[11px] font-bold text-slate-500 uppercase">Tindak lanjut</p><p class="text-[13px] text-slate-800">• Pengecekan Xray<br>• Replug LVDS<br>• Cek diagnostics, ditemukan array response horizontal tidak ada hasil grafik dan KV/mA tidak … <span class="text-blue-700 font-bold">selengkapnya</span></p></div>
    <div class="flex items-center gap-2"><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Pekerjaan Selesai</span><span class="text-[11px] text-slate-500 flex items-center gap-1">${ic('user', 'w-3 h-3')} Dwisasono, Dimas, Sayuti, Gusmada &amp; Rifan</span></div>
    <div class="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[12px] text-amber-900 flex items-start gap-1.5">${ic('rad', 'w-4 h-4')}<span>Generator <b>Horizontal</b> dipasang: <b class="font-mono">SA13-16-09</b> (dari data Generator)</span></div>
    <div class="flex gap-2"><div class="w-20 h-20 rounded-lg bg-slate-700 text-white flex items-center justify-center">${ic('img', 'w-6 h-6')}</div><p class="text-[11px] text-slate-500 self-end">1 foto · ketuk untuk perbesar</p></div>
  </div></div>`;
const s5 = shell('', { overlay: backdrop(`${sheetHead(1)}${chips('Semua')}
<div class="px-4 pt-3 pb-6 relative space-y-2.5">
  <div class="absolute left-[29px] top-5 bottom-6 w-0.5 bg-slate-200"></div>
  ${monthHead('Desember 2026')}
  ${H.slice(0, 2).map((h) => histItem(h)).join('')}
  ${detailP}
  ${histItem(H[3])}
</div>`) });

// Layar 6: filter Kalibrasi + tren parameter X-Ray (nilai asli dari catatan kalibrasi)
// Kolom = tanggal kalibrasi (lama → baru). Nilai V/H asli dari catatan kalibrasi PSCP F 1.
const PAR_D = ['11 Okt', '11 Nov', '11 Des'];
const PAR = [['kV', ['160,8/160,8', '160,8/170,6', '160,8/170,6'], [false, true, false]], ['mA', ['0,992/0,992', '0,992/0,992', '0,992/0,992'], [false, false, false]], ['Ontime h', ['861/862', '121/121', '251/252'], [false, true, false]]];
const s6 = shell('', { overlay: backdrop(`${sheetHead(1)}${chips('Kalibrasi')}
<div class="px-4 pt-3">
  <div class="rounded-xl border border-slate-200 overflow-hidden">
    <div class="px-3 py-2 bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5">${ic('gauge', 'w-3.5 h-3.5')} Parameter X-Ray · Vertikal/Horizontal</div>
    <table class="w-full text-[12px]"><tr class="bg-slate-100 text-slate-600"><th class="text-left px-2 py-1.5">2026</th>${PAR_D.map((d) => `<th class="text-left px-1.5 whitespace-nowrap">${d}</th>`).join('')}</tr>
    ${PAR.map(([n, v, hl]) => `<tr class="border-t border-slate-100"><td class="px-2 py-1.5 font-bold whitespace-nowrap">${n}</td>${v.map((x, i) => `<td class="px-1.5 font-mono text-[11px] whitespace-nowrap ${hl[i] ? 'bg-amber-100 text-amber-900 font-bold' : ''}">${x}</td>`).join('')}</tr>`).join('')}</table>
    <p class="px-3 py-2 text-[11px] text-slate-500 border-t border-slate-100">Kuning = kV/mA berubah, atau Ontime turun, dibanding kalibrasi sebelumnya. Dibaca dari teks catatan kalibrasi; aplikasi tidak menilai normal/tidak normal.</p>
  </div>
</div>
<div class="px-4 pt-3 pb-6 relative space-y-2.5">
  <div class="absolute left-[29px] top-5 bottom-6 w-0.5 bg-slate-200"></div>
  ${histItem(['K', '11 Des 2026', 'PS', '17:40 - 18:35', 'Pembersihan & kalibrasi X-Ray Rapiscan 620DV (bersama WTMD, HHMD) · 3 foto', 'Normal Operasi', '-'])}
  ${histItem(['K', '11 Nov 2026', 'PS', '18:40 - 19:50', 'Pembersihan & kalibrasi X-Ray Rapiscan 620DV (bersama WTMD) · tanpa foto', 'Normal Operasi', '-'])}
  ${histItem(['K', '11 Okt 2026', 'PS', '16:00 - 17:30', 'Pembersihan & kalibrasi X-Ray Rapiscan 620DV (bersama WTMD) · 1 foto', 'Normal Operasi', '-'])}
</div>`) });

// Layar 7: desain sistem (diagram)
const box = (t, lines, cls) => `<div class="rounded-xl border-2 ${cls} p-3 bg-white"><p class="font-black text-sm">${t}</p>${lines.map((l) => `<p class="text-[12px] text-slate-700 font-mono leading-snug">${l}</p>`).join('')}</div>`;
const arrow = (t) => `<div class="flex flex-col items-center justify-center text-slate-500 text-[11px] font-bold px-1"><span class="text-center">${t}</span><span class="text-2xl leading-none">→</span></div>`;
const s7 = `<!doctype html><html lang="id"><head><meta charset="utf-8"><link rel="stylesheet" href="../out.css"></head>
<body class="bg-slate-100 font-sans antialiased">${banner}
<div class="p-6 w-[1280px] space-y-5">
  <h1 class="text-2xl font-black text-slate-900">Desain sistem · Tab Peralatan</h1>
  <div class="grid grid-cols-[1fr_auto_1fr_auto_1fr] gap-2 items-stretch">
    <div class="space-y-2">
      <p class="text-[11px] font-black text-slate-500 uppercase">Supabase · sudah ada</p>
      ${box('unit_peralatan', ['id, id_tipe, serial_number,', 'no_sertifikasi, tahun_instalasi,', 'milik, status, ampere, catatan,', 'foto_url, kode_sumber'], 'border-slate-400')}
      ${box('penempatan_peralatan', ['id_unit, id_lokasi, id_titik,', 'id_tipe, is_active'], 'border-slate-400')}
      ${box('lokasi · titik_lokasi · tipe · jenis', ['nama, nomor, varian'], 'border-slate-400')}
      ${box('generator_unit', ['id_unit, posisi, serial_number,', 'dipasang_pada, id_laporan'], 'border-slate-400')}
      ${box('laporan_operasional', ['jenis, tanggal, shift, waktu,', 'lokasi (teks), peralatan (teks),', 'uraian, tindak_lanjut, status,', 'teknisi, foto_urls'], 'border-slate-400')}
    </div>
    ${arrow('dimuat<br>useMasterDataStore<br>(sudah ada)')}
    <div class="space-y-2">
      <p class="text-[11px] font-black text-blue-600 uppercase">Baru</p>
      ${box('laporan_unit (tabel baru)', ['id_laporan → laporan_operasional', 'id_unit → unit_peralatan', 'cara: form | cocok_teks | manual', 'unique (id_laporan, id_unit)'], 'border-blue-500')}
      ${box('Saat simpan (ke depan)', ['Perbaikan: lokasi+titik+tipe → 1 unit', 'Kalibrasi: titik + tiap jenis → n unit', 'Kegiatan: pilih unit (opsional)', 'lewat saveOperationalLog'], 'border-blue-500')}
      ${box('Isi riwayat lama (sekali)', ['lokasi = "Lokasi Titik" (hapus "No.")', 'peralatan = tipe/jenis (Kalibrasi: daftar jenis)', 'hasil 0 unit: dibiarkan, tidak ditebak', 'per jenis → laporan_unit'], 'border-blue-500')}
    </div>
    ${arrow('dibaca saat<br>detail dibuka')}
    <div class="space-y-2">
      <p class="text-[11px] font-black text-stone-600 uppercase">UI · src/components/features/</p>
      ${box('TabPeralatan.tsx', ['ringkasan, cari, filter jenis', 'akordeon per lokasi → titik → unit'], 'border-stone-500')}
      ${box('peralatan/UnitDetailSheet.tsx', ['bottom sheet, 2 halaman', 'CSS scroll-snap-x (geser native)', 'Info ⇄ Riwayat'], 'border-stone-500')}
      ${box('peralatan/UnitRiwayat.tsx', ['filter Semua/Perbaikan/Kegiatan/Kalibrasi', 'linimasa per bulan, buka detail', 'tren parameter kalibrasi X-Ray'], 'border-stone-500')}
      ${box('lib/utils/unitHistoryMatch.ts', ['aturan cocok teks (murni, dites)', 'tests/unit-history-match.test.mjs'], 'border-stone-500')}
    </div>
  </div>
  <div class="grid grid-cols-3 gap-3 text-[12px]">
    <div class="rounded-xl bg-white border border-slate-200 p-3"><p class="font-black">Fakta cakupan cocok teks (19 Des 2026)</p><p>Perbaikan: 363 dari 493 → tepat 1 unit (+60 hanya cocok titik Access Control tanpa data unit)</p><p>Kalibrasi: 128 dari 157 → 1 unit atau lebih (per jenis)</p><p>Kegiatan: 11 dari 139 → tepat 1 unit (+5 Access Control)</p></div>
    <div class="rounded-xl bg-white border border-slate-200 p-3"><p class="font-black">Yang tidak cocok</p><p>Lokasi tanpa titik ("PSCP D"), ejaan lain ("PSCP E No.2", "HBS 2.4"), lokasi di luar data penempatan ("Belt 15 &amp; Belt 16", "Terminal 2"). Tidak ditebak.</p></div>
    <div class="rounded-xl bg-white border border-slate-200 p-3"><p class="font-black">Cakupan daftar</p><p>128 penempatan aktif unit milik API, 19 lokasi. Bea Cukai (6) tidak tampil. 68 titik Access Control tanpa data unit: belum diputuskan.</p></div>
  </div>
</div></body></html>`;


// ---------- Layar 8: Data › Unit Peralatan, field Foto Unit (BARU) ----------
const fld = (label, val, cls = '') => `<div class="${cls}"><label class="block text-xs font-bold text-blue-900 mb-1">${label}</label><div class="w-full p-2.5 border border-blue-200 rounded-xl text-base bg-white text-slate-800 min-h-[44px]">${val}</div></div>`;
const s8 = shell(`
<div class="p-3 space-y-4">
  <div class="flex items-center justify-between text-xs"><span class="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">● Login admin</span><span class="text-slate-500">Sub-menu: Manajemen Aset › Unit Peralatan</span></div>
  <div><h3 class="text-lg font-bold text-slate-800">Manajemen Unit Fisik Peralatan</h3><p class="text-xs text-slate-500">Kelola data fisik setiap unit mesin (S/N, sertifikasi, status operasional &amp; kepemilikan).</p></div>
  <div class="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-3">
    <p class="font-black text-blue-900">Edit Unit · X-Ray Rapiscan 620DV</p>
    ${fld('Tipe Peralatan', 'X-Ray Rapiscan 620DV')}
    ${fld('Serial Number', '<span class="font-mono">6154318</span>')}
    <div class="grid grid-cols-2 gap-2">${fld('Kepemilikan', 'API')}${fld('Status', 'operasi')}</div>
    ${fld('No. Sertifikasi', '<span class="font-mono text-sm">S/XR-C.B012/DKP/XII/2016</span>')}
    <div class="grid grid-cols-2 gap-2">${fld('Tahun Instalasi', '2015')}${fld('Ampere', '8A')}</div>
    <div class="rounded-xl border-2 border-blue-500 bg-white p-3 space-y-2 relative">
      <span class="absolute -top-2.5 right-3 text-[10px] font-black bg-blue-600 text-white px-2 py-0.5 rounded">BARU</span>
      <label class="block text-xs font-bold text-blue-900 flex items-center gap-1">${ic('cam', 'w-3.5 h-3.5 text-blue-600')} Foto Unit (Opsional)</label>
      <div class="flex gap-3 items-start">
        <div class="w-28 h-28 rounded-xl overflow-hidden border border-slate-200 shrink-0">${unitPhoto('w-full h-full')}</div>
        <div class="flex-1 space-y-2">
          <span class="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 text-sm font-bold text-blue-700">${ic('cam', 'w-4 h-4')} Ganti foto</span>
          <span class="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700">${ic('x', 'w-4 h-4')} Hapus foto</span>
        </div>
      </div>
      <p class="text-[11px] text-slate-500">1 foto per unit (kamera atau galeri). Dikompres lalu diunggah saat <b>Simpan Perubahan</b> ke Cloudinary <span class="font-mono">SSES_T2_Dokumentasi/Unit</span>; cadangan Supabase Storage bila Cloudinary gagal. Yang disimpan di database hanya URL.</p>
    </div>
    ${fld('Catatan Tambahan (Opsional)', '<span class="text-slate-400">—</span>')}
    <div class="flex justify-end gap-2 pt-2 border-t border-blue-200"><span class="px-5 min-h-[44px] flex items-center rounded-xl font-bold text-sm text-slate-600">Batal</span><span class="px-5 min-h-[44px] flex items-center rounded-xl font-bold text-sm text-white bg-blue-600">Simpan Perubahan</span></div>
  </div>
  <p class="text-[11px] font-black text-slate-500 uppercase">Daftar unit (kartu menampilkan foto)</p>
  <div class="rounded-2xl border border-slate-200 p-3 flex gap-3">
    <div class="w-16 h-16 rounded-lg overflow-hidden shrink-0">${unitPhoto('w-full h-full')}</div>
    <div class="min-w-0"><p class="font-bold text-slate-800 text-sm">X-Ray Rapiscan 620DV</p><p class="text-xs font-mono text-slate-500">S/N 6154318</p><p class="text-[11px] text-slate-500">PSCP F 1 · API · operasi</p></div>
  </div>
  <div class="rounded-2xl border border-slate-200 p-3 flex gap-3">
    <div class="w-16 h-16 rounded-lg bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">${ic('cam', 'w-5 h-5')}</div>
    <div class="min-w-0"><p class="font-bold text-slate-800 text-sm">WTMD CEIA HI-PE/PZ Multizone</p><p class="text-xs font-mono text-slate-500">S/N 21106044080</p><p class="text-[11px] text-slate-500">PSCP F 1 · API · operasi · <span class="italic">belum ada foto</span></p></div>
  </div>
</div>`, { active: 'Data' });

// ---------- Layar 9: Info setelah foto diisi ----------
const s9 = shell('', { overlay: backdrop(`${sheetHead(0)}${swipeHint}${infoPaneF(true).replace('<div class="px-4 pb-6">', '<div class="px-4 pb-6">' + summaryStrip.replace('px-4 pt-3', 'pt-3'))}`) });

const pages = { '1-daftar-per-lokasi': s1, '2-detail-info': s2, '3-geser-ke-riwayat': s3, '4-riwayat-semua': s4, '5-riwayat-perbaikan-dibuka': s5, '6-riwayat-kalibrasi-parameter': s6, '7-desain-sistem': s7, '8-data-unit-foto': s8, '9-detail-info-berfoto': s9 };
for (const [k, v] of Object.entries(pages)) writeFileSync(`pages/${k}.html`, v);
console.log(Object.keys(pages).join('\n'));
