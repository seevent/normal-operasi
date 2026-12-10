// Generator mockup HTML untuk desain Tab Generator (bukan kode aplikasi).
import { writeFileSync, mkdirSync } from 'node:fs';
import { rmSync } from 'node:fs';
rmSync('pages', { recursive: true, force: true });
mkdirSync('pages', { recursive: true });

const P = {
  zap: '<path d="M12 12h.01"/><path d="M14 15.4641a4 4 0 0 1-4 0L7.52786 19.74597 A 1 1 0 0 0 7.99303 21.16211 10 10 0 0 0 16.00697 21.16211 1 1 0 0 0 16.47214 19.74597z"/><path d="M16 12a4 4 0 0 0-2-3.464l2.472-4.282a1 1 0 0 1 1.46-.305 10 10 0 0 1 4.006 6.94A1 1 0 0 1 21 12z"/><path d="M8 12a4 4 0 0 1 2-3.464L7.528 4.254a1 1 0 0 0-1.46-.305 10 10 0 0 0-4.006 6.94A1 1 0 0 0 3 12z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  hist: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4 12 14.01l-3-3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5"/>',
  edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  report: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  brief: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  tri: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  // lucide-static@0.576.0: download, file-spreadsheet, arrow-right-left, file-text
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  dl: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  sheet: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
  move: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  building: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
  ftext: '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
};
const ic = (n, c = 'w-4 h-4') => `<svg class="${c} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;

// Placeholder foto generator (BUKAN foto asli).
const photo = (sn, cls = 'w-16 h-16', tone = '#334155') => `
<div class="${cls} rounded-lg overflow-hidden border border-slate-300 relative shrink-0" style="background:linear-gradient(135deg,${tone},#0f172a)">
  <svg viewBox="0 0 64 64" class="absolute inset-0 w-full h-full">
    <rect x="12" y="18" width="40" height="30" rx="4" fill="#64748b" stroke="#94a3b8"/>
    <rect x="18" y="12" width="28" height="8" rx="2" fill="#475569"/>
    <circle cx="22" cy="33" r="5" fill="#1e293b" stroke="#cbd5e1"/>
    <rect x="31" y="27" width="17" height="9" rx="1" fill="#f8fafc"/>
    <path d="M33 30h13M33 33h9" stroke="#0f172a" stroke-width="1.2"/>
  </svg>
  <span class="absolute bottom-0 inset-x-0 text-[7px] leading-tight text-center font-bold text-white bg-black/55 py-0.5">CONTOH</span>
</div>`;

const mockBanner = `<div class="bg-amber-300 text-amber-950 text-[11px] font-bold text-center py-1 px-2">MOCKUP DESAIN · belum diimplementasikan · S/N &amp; foto generator, S/N tabung, kode sumber = contoh</div>`;

const tabsPage2 = [
  ['Report', 'report', 'from-blue-500 via-blue-600 to-indigo-700'],
  ['TIP', 'tri', 'from-amber-400 via-yellow-500 to-amber-600'],
  ['Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', true],
  ['Data', 'db', 'from-fuchsia-400 via-purple-500 to-indigo-600'],
];
const chrome = (label, iconName, grad, body, { wide = false, showTabs = true, activeTab = 'Generator' } = {}) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../out.css"></head>
<body class="bg-slate-100 font-sans antialiased">${mockBanner}
<div class="min-h-screen py-3 px-2 sm:py-6 sm:px-4 flex justify-center">
<div class="w-full ${wide ? 'max-w-6xl xl:max-w-7xl' : 'max-w-2xl'} bg-white rounded-2xl shadow-xl overflow-clip border border-slate-200">
  <div class="relative overflow-hidden bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 px-4 py-4 border-b border-blue-700/50">
    <div class="flex items-center gap-3">
      <div class="w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-b ${grad} border-t border-white/40 ring-2 ring-white/20 text-white">${ic(iconName, 'w-5 h-5')}</div>
      <div><div class="flex items-center gap-2"><h1 class="text-xl font-black text-white tracking-tight">SSES T2</h1><span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/25 text-blue-100 border border-blue-400/30">${label}</span></div>
      <p class="text-blue-200 text-xs font-medium">WhatsApp Report Generator</p></div>
    </div>
  </div>
  ${showTabs ? `<div class="bg-slate-50 border-b border-slate-200"><div class="grid grid-cols-4">
    ${tabsPage2.map(([l, i, g]) => `<div class="min-h-[70px] py-2 px-1 flex flex-col items-center justify-center gap-1.5 border-r border-b border-slate-200 ${l === activeTab ? 'bg-white' : ''}"><div class="w-7 h-7 rounded-lg flex items-center justify-center bg-gradient-to-b ${g} text-white">${ic(i, 'w-4 h-4')}</div><span class="text-[10px] font-bold ${l === activeTab ? 'text-blue-700' : 'text-slate-600'}">${l}</span>${l === activeTab ? '<span class="h-0.5 w-8 bg-blue-600 rounded"></span>' : ''}</div>`).join('')}
    ${Array.from({ length: 4 }).map(() => '<div class="min-h-[70px] bg-slate-100/60 border-r border-slate-200"></div>').join('')}
  </div><div class="bg-slate-100 px-3 py-1.5 border-t border-slate-200 text-[11px] font-bold text-blue-700">‹ Kembali ke Halaman 1 <span class="float-right text-slate-400">Halaman 2/2</span></div></div>` : ''}
  ${body}
</div></div></body></html>`;

// ---------- Data unit (fakta: SN unit & lokasi dari tabel unit_peralatan/penempatan_peralatan) ----------
const slot = (pos, g) => g
  ? `<div class="flex gap-3 items-start p-2.5 rounded-xl border ${g.recent ? 'border-orange-300 bg-orange-50/60' : 'border-slate-200 bg-white'}">
      ${photo(g.sn, 'w-16 h-16', g.recent ? '#9a3412' : '#334155')}
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap"><span class="text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-800 text-white">${pos}</span>
        ${g.recent ? '<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-500 text-white">Baru diganti</span>' : ''}</div>
        <p class="mt-1 text-sm text-slate-500">S/N Generator</p>
        <p class="font-mono font-bold text-slate-900 text-base leading-tight">${g.sn}</p>
        <p class="text-xs text-slate-500 mt-0.5">S/N tabung: ${g.tb ? `<b class="font-mono text-slate-800">${g.tb}</b>` : '<span class="text-slate-400">—</span>'}</p>
        <p class="text-[11px] text-slate-500 mt-0.5">${g.src}</p>
      </div>
    </div>`
  : `<div class="flex gap-3 items-center p-2.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50">
      <div class="w-16 h-16 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400">${ic('cam', 'w-6 h-6')}</div>
      <div class="min-w-0 flex-1"><span class="text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-300 text-slate-700">${pos}</span>
      <p class="mt-1 text-sm font-semibold text-slate-500">Belum tercatat</p><p class="text-[11px] text-slate-400">Terisi otomatis saat Perbaikan / Kegiatan ganti generator</p></div>
    </div>`;

const milikBadge = (m) => `<span class="text-[11px] font-bold px-2 py-0.5 rounded ${m === 'API' ? 'bg-sky-100 text-sky-800 border border-sky-200' : 'bg-amber-100 text-amber-800 border border-amber-200'}">${m}</span>`;
const ksLine = (ks) => `<div class="mt-1 inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${ks ? 'text-emerald-800 bg-emerald-50 border-emerald-200' : 'text-slate-500 bg-white border-slate-300 border-dashed'} px-2 py-0.5 rounded border">${ic('shield', 'w-3 h-3')} Kode Sumber: ${ks ? `<strong class="font-mono">${ks}</strong>` : '<span class="italic">belum diisi</span>'}</div>`;
const unitCard = (u) => `
<div class="border border-slate-200 rounded-xl bg-white shadow-sm overflow-hidden">
  <div class="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-start gap-2.5">
    <div class="bg-white border border-slate-200 p-2 rounded-lg text-slate-600">${ic('cpu', 'w-4 h-4')}</div>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-1.5 flex-wrap"><span class="text-xs font-bold px-2 py-0.5 bg-slate-800 text-white rounded flex items-center gap-1">${ic('pin', 'w-3 h-3')} ${u.lok || 'PSCP E'} ${u.titik}</span>${milikBadge(u.milik)}</div>
      <p class="text-sm font-bold text-slate-800 mt-1">${u.tipe}</p>
      <div class="flex flex-col items-start"><div class="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60">S/N Unit X-Ray: ${u.sn ? `<strong class="font-mono">${u.sn}</strong>` : '<span class="italic text-slate-500">belum ada</span>'}</div>${ksLine(u.ks)}</div>
    </div>
    ${u.hist ? `<button class="text-[11px] font-bold text-slate-600 bg-white border border-slate-300 rounded-lg px-2 py-1.5 flex items-center gap-1">${ic('hist', 'w-3.5 h-3.5')} Riwayat ${u.hist}</button>` : ''}
  </div>
  <div class="p-2.5 grid grid-cols-1 gap-2">${u.slots.map(([p, g]) => slot(p, g)).join('')}</div>
</div>`;

const pscpE = [
  { titik: '1', tipe: 'X-Ray Rapiscan 620DV', sn: '61208N31', milik: 'API', ks: 'KS-0001', slots: [['Vertikal', { sn: 'V-2211-0457', tb: 'TB-22-1104', src: 'Data awal · 1 Des 2026' }], ['Horizontal', { sn: 'H-2211-0462', tb: 'TB-22-1131', src: 'Data awal · 1 Des 2026' }]] },
  { titik: '2', tipe: 'X-Ray Rapiscan 620DV', sn: '6191223', milik: 'API', ks: 'KS-0002', hist: 3, slots: [['Vertikal', { sn: 'V-2108-0193', src: 'Data awal · 1 Des 2026' }], ['Horizontal', { sn: 'H-2305-0711', tb: 'TB-23-0412', src: 'Perbaikan · 9 Des 2026 · Ahmad & Budi', recent: true }]] },
  { titik: '3', tipe: 'X-Ray Rapiscan 620DV', sn: '61208N33', milik: 'API', ks: 'KS-0003', slots: [['Vertikal', { sn: 'V-2004-0088', src: 'Data awal · 1 Des 2026' }], ['Horizontal', null]] },
  { titik: '4', tipe: 'X-Ray Rapiscan 620DV', sn: '6191711', milik: 'API', ks: '', slots: [['Vertikal', null], ['Horizontal', null]] },
];

const groupHeader = (name, units, filled, total, open) => `
<div class="flex items-center justify-between px-3 py-3 ${open ? 'bg-blue-600 text-white' : 'bg-white text-slate-800'} rounded-xl border ${open ? 'border-blue-600' : 'border-slate-200'} shadow-sm">
  <div class="flex items-center gap-2 min-w-0">${ic('pin', 'w-4 h-4')}<span class="font-bold">${name}</span><span class="text-xs font-semibold ${open ? 'text-blue-100' : 'text-slate-500'}">${units} unit</span></div>
  <div class="flex items-center gap-2"><span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${open ? 'bg-white/20' : filled === total ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">${filled}/${total} generator</span>${ic(open ? 'down' : 'right', 'w-4 h-4')}</div>
</div>`;

// Filter kepemilikan (fakta DB 10 Des 2026: 42 unit X-Ray API, 6 Bea Cukai; opsi aplikasi: API, Bea Cukai, Sewa, Lainnya)
let FMILIK = 'Semua';
const milikFilter = (active) => `<div class="flex items-center gap-2 overflow-x-auto"><span class="text-[11px] font-bold text-slate-500 uppercase whitespace-nowrap flex items-center gap-1">${ic('building', 'w-3.5 h-3.5')} Milik</span>
      ${[['Semua', 48], ['API', 42], ['Bea Cukai', 6]].map(([t, n]) => `<span class="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${t === active ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600'}">${t} <span class="${t === active ? 'text-slate-300' : 'text-slate-400'}">${n}</span></span>`).join('')}</div>
    <p class="text-[11px] text-slate-500">Pilihan Milik diambil dari nilai yang ada di data unit (Sewa/Lainnya muncul bila ada unit X-Ray dengan nilai itu).</p>`;

// ---------- Layar 1: Tab Generator ----------
const s1 = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', `
<div class="p-3 sm:p-6 space-y-4">
  <div class="flex items-start justify-between border-b pb-3">
    <div><h2 class="text-lg font-bold text-slate-800 flex items-center gap-2">${ic('zap', 'w-5 h-5 text-orange-500')} Generator X-Ray</h2>
    <p class="text-xs text-slate-500 mt-0.5">S/N &amp; foto generator per unit X-Ray. Diperbarui otomatis dari laporan Perbaikan / Kegiatan yang mengganti generator.</p></div>
  </div>
  <div class="flex gap-2">
    <button class="flex-1 flex justify-center items-center gap-1.5 bg-rose-600 text-white px-3.5 py-2.5 rounded-xl text-sm font-bold shadow-md">${ic('ftext', 'w-4 h-4')} Export PDF</button>
    <button class="flex-1 flex justify-center items-center gap-1.5 bg-blue-600 text-white px-3.5 py-2.5 rounded-xl text-sm font-bold shadow-md">${ic('sheet', 'w-4 h-4')} Export Excel</button>
  </div>
  <p class="-mt-2 text-[11px] text-slate-500">Export mengikuti pencarian &amp; filter yang aktif.</p>
  <div class="grid grid-cols-3 gap-2">
    <div class="rounded-xl bg-slate-50 border border-slate-200 p-2.5"><p class="text-[10px] font-bold text-slate-500 uppercase">Unit X-Ray</p><p class="text-2xl font-black text-slate-800">48</p></div>
    <div class="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5"><p class="text-[10px] font-bold text-emerald-700 uppercase">Generator tercatat</p><p class="text-2xl font-black text-emerald-700">5<span class="text-sm font-bold text-emerald-600">/96</span></p></div>
    <div class="rounded-xl bg-orange-50 border border-orange-200 p-2.5"><p class="text-[10px] font-bold text-orange-700 uppercase">Diganti 30 hari</p><p class="text-2xl font-black text-orange-600">1</p></div>
  </div>
  <div class="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
    <div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${ic('search')}</span><input class="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-base bg-white" placeholder="Cari S/N unit, S/N generator, kode sumber, lokasi…"></div>
    <div class="flex gap-2 overflow-x-auto">
      ${['Semua', 'Belum tercatat', 'Diganti 30 hari'].map((t, i) => `<span class="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${i === 0 ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}">${t}</span>`).join('')}
    </div>
    ${milikFilter(FMILIK)}
  </div>
  <div class="space-y-2.5">
    ${groupHeader('PSCP D', 5, 0, 10, false)}
    ${groupHeader('PSCP E', 5, 5, 10, true)}
    <div class="space-y-2.5 pl-1">${pscpE.map(unitCard).join('')}
      <p class="text-center text-xs text-slate-400">… PSCP E 5</p></div>
    ${groupHeader('PSCP F', 4, 0, 8, false)}
    ${groupHeader('PSCP Umrah', 7, 0, 14, false)}
    ${groupHeader('HBSCP', 14, 0, 28, false)}
    ${groupHeader('SSCP E', 1, 0, 2, false)}
  </div>
</div>`);

// ---------- Layar 2: Riwayat + pratinjau foto ----------
const s2 = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', `
<div class="relative">
<div class="p-3 space-y-3 opacity-40">${groupHeader('PSCP E', 5, 5, 10, true)}${unitCard(pscpE[1])}</div>
<div class="absolute inset-0 bg-slate-900/50"></div>
<div class="absolute inset-x-0 top-6 mx-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
  <div class="flex items-start justify-between p-4 border-b border-slate-100">
    <div><h4 class="font-bold text-slate-800 flex items-center gap-2">${ic('hist', 'w-5 h-5 text-orange-500')} Riwayat Generator</h4>
    <p class="text-xs text-slate-500 mt-0.5">PSCP E 2 · X-Ray Rapiscan 620DV · S/N unit <b class="font-mono">6191223</b></p></div>
    <span class="p-1.5 text-slate-400">${ic('x', 'w-5 h-5')}</span>
  </div>
  <div class="p-4 space-y-4">
    <div class="rounded-xl overflow-hidden border border-slate-200">${photo('', 'w-full h-44', '#9a3412')}
      <div class="px-3 py-2 bg-slate-50 text-xs text-slate-600 flex justify-between gap-2"><span class="whitespace-nowrap"><b>Horizontal</b> · S/N <b class="font-mono">H-2305-0711</b></span><span class="whitespace-nowrap">ketuk = perbesar</span></div></div>
    <div>
      <p class="text-xs font-black uppercase tracking-wide text-slate-500 mb-2">Horizontal</p>
      <ol class="relative border-l-2 border-slate-200 ml-2 space-y-3">
        <li class="ml-4"><span class="absolute -left-[7px] w-3 h-3 rounded-full bg-orange-500 ring-4 ring-orange-100"></span>
          <div class="flex items-center gap-2"><span class="font-mono font-bold text-slate-900">H-2305-0711</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">TERPASANG</span></div>
          <p class="text-[11px] text-slate-600">S/N tabung: <b class="font-mono">TB-23-0412</b></p>
          <p class="text-[11px] text-slate-500">Dipasang 9 Des 2026 · Perbaikan · Ahmad &amp; Budi</p>
          <p class="text-[11px] font-semibold text-blue-600 flex items-center gap-1">${ic('file', 'w-3 h-3')} Lihat laporan perbaikan</p></li>
        <li class="ml-4"><span class="absolute -left-[7px] w-3 h-3 rounded-full bg-slate-400"></span>
          <div class="flex items-center gap-2"><span class="font-mono font-bold text-slate-500 line-through">H-1904-0031</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">DILEPAS · RUSAK</span></div>
          <p class="text-[11px] text-slate-500">1 Des 2026 – 9 Des 2026 · Data awal</p>
          <p class="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 mt-0.5 w-fit"><b>Catatan:</b> konektor HV retak, tidak bisa dipakai ulang</p></li>
      </ol>
    </div>
    <div>
      <p class="text-xs font-black uppercase tracking-wide text-slate-500 mb-2">Vertikal</p>
      <ol class="relative border-l-2 border-slate-200 ml-2"><li class="ml-4"><span class="absolute -left-[7px] w-3 h-3 rounded-full bg-emerald-500"></span>
        <div class="flex items-center gap-2"><span class="font-mono font-bold text-slate-900">V-2108-0193</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">TERPASANG</span></div>
        <p class="text-[11px] text-slate-500">Sejak 1 Des 2026 · Data awal (diisi admin)</p></li></ol>
    </div>
  </div>
</div>
<div class="h-[220px]"></div>
</div>`);

// ---------- Form perbaikan ----------
const perbaikanTop = (tindak, peralatan = 'X-Ray Rapiscan 620DV', lokasi = ['PSCP E', '2']) => `
<div class="bg-blue-50/50 px-5 py-4 border-b border-slate-200">
  <label class="block text-sm font-bold text-blue-900 mb-2 flex items-center gap-2">${ic('cpu', 'w-5 h-5 text-blue-600')} Pilihan Peralatan</label>
  <div class="w-full px-4 py-3 bg-white border border-blue-300 rounded-xl text-slate-800 font-medium shadow-sm flex justify-between">${peralatan} ${ic('down', 'w-4 h-4 text-slate-400')}</div>
  <label class="mt-3 flex items-center gap-2 text-sm font-bold text-blue-900"><span class="w-5 h-5 rounded border border-blue-300 bg-white"></span> Verifikasi ETD</label>
</div>
<div class="p-5 space-y-6">
  <div class="space-y-3">
    <h2 class="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">${ic('wrench', 'w-5 h-5 text-blue-600')} Informasi Laporan Perbaikan</h2>
    <label class="block text-sm font-medium text-slate-700">Lokasi</label>
    <div class="flex gap-2"><div class="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white flex items-center gap-2">${ic('pin', 'w-4 h-4 text-slate-400')} ${lokasi[0]}</div><div class="w-1/3 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-slate-50">${lokasi[1]}</div></div>
    <p class="text-xs text-slate-400">… Sumber laporan, indikasi awal, waktu, teknisi (tidak berubah)</p>
  </div>
  <div class="space-y-2">
    <h2 class="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">${ic('file', 'w-5 h-5 text-blue-600')} Detail Pekerjaan</h2>
    <label class="block text-sm font-medium text-slate-700">Tindak Lanjut</label>
    <div class="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 whitespace-pre-line">${tindak}</div>
  </div>`;

// Tombol & kotak preview mengikuti markup asli TabPerbaikan.tsx / TabKegiatan.tsx (bg #25D366, preview bg #e5ddd5 + kotak putih font-mono).
const hl = (t) => `<span class="bg-orange-200/80 rounded px-0.5">${t}</span>`;
const share = (kind = 'Perbaikan', wa = '') => `
  <button class="w-full font-bold py-4 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg bg-[#25D366] text-white">${ic('share', 'w-6 h-6')} Share ${kind} ke WA</button>
  ${wa ? `<div class="mt-2 border-t border-slate-200 pt-6">
    <h3 class="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">${ic('file', 'w-5 h-5 text-blue-600')} Preview Laporan ${kind} (Real-time)</h3>
    <div class="bg-[#e5ddd5] p-4 rounded-xl border border-slate-200 shadow-inner overflow-hidden relative">
      <div class="bg-white p-4 rounded-lg shadow-sm text-sm text-slate-800 font-mono whitespace-pre-wrap break-words min-w-full">${wa}</div>
    </div>
    <p class="mt-2 text-[11px] text-slate-500">Bagian berlatar oranye = tambahan baru; baris lain = format yang sudah ada.</p>
  </div>` : `<p class="text-xs text-slate-400 text-center">… Preview Laporan ${kind} (Real-time) di bawah tombol, tidak dipotong di layar ini</p>`}
</div>`;
const shareBtn = share('Perbaikan');
const waPerbaikanHead = (tindak) => `*LAPORAN CORRECTIVE MAINTENANCE SSES T2*

Peralatan : X-Ray Rapiscan 620DV
Lokasi : PSCP E 2
Sumber laporan : Avsec
Indikasi awal : X-Ray subsystem fault

🗓️ Tanggal :  09/12/2026
🕝 Pukul : 08:30 - 11:10
⏰ Lama waktu Pengerjaan : 2 Jam 40 Menit
👨🏻‍🔧 Teknisi : Ahmad &amp; Budi

🪛 Permasalahan :
• X-Ray subsystem fault
🪛 Tindak lanjut  : 
${tindak}
`;
const waPerbaikanTail = (st = '✅ Status : Pekerjaan Selesai') => `
${st}

Demikian laporan tindak lanjut kami sampaikan.
Terimakasih atas perhatiannya.`;

const toggle = (on) => `<span class="relative inline-flex h-7 w-12 shrink-0 rounded-full ${on ? 'bg-orange-500' : 'bg-slate-300'}"><span class="absolute top-0.5 ${on ? 'left-[22px]' : 'left-0.5'} h-6 w-6 rounded-full bg-white shadow"></span></span>`;

const switchCard = (on, note = '') => `
  <div class="rounded-2xl border-2 ${on ? 'border-orange-300 rounded-b-none border-b-0' : 'border-slate-200'} bg-white px-4 py-3 flex items-center gap-3">
    <div class="w-10 h-10 rounded-xl flex items-center justify-center ${on ? 'bg-gradient-to-b from-orange-400 to-red-600 text-white' : 'bg-slate-100 text-slate-500'}">${ic('zap', 'w-5 h-5')}</div>
    <div class="flex-1 min-w-0"><p class="font-bold text-slate-800">Ganti Generator</p><p class="text-xs text-slate-500">${on ? 'Aktif · isi data generator baru di bawah' : 'Nyalakan bila ada generator X-Ray yang diganti'}</p></div>
    ${toggle(on)}
  </div>${note}`;

const genBlock = (pos, cur, { sn = '', photoOk = false, err = false, kondisi = 'Rusak', reinstall = '', moved = '', catatan = '', tabung = '' }) => `
  <div class="rounded-xl border ${err ? 'border-rose-400' : 'border-slate-200'} bg-white overflow-hidden">
    <div class="px-3 py-2 bg-slate-800 text-white text-xs font-black uppercase tracking-wide flex flex-wrap justify-between gap-x-2 gap-y-0.5"><span class="whitespace-nowrap">Generator ${pos}</span><span class="normal-case font-semibold text-slate-300 text-[11px] whitespace-nowrap">lama: <span class="font-mono">${cur}</span></span></div>
    <div class="p-3 space-y-3">
      <div><label class="block text-sm font-medium text-slate-700 mb-1">S/N generator baru <span class="text-rose-500">*</span></label>
        <div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${ic('tag')}</span>
        <input class="w-full pl-9 pr-3 py-2.5 border rounded-lg text-base font-mono ${err && !sn ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-slate-300 bg-white'}" value="${sn}" placeholder="Ketik S/N sesuai label"></div>
        ${err && !sn ? `<p class="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">${ic('alert', 'w-3.5 h-3.5')} S/N generator ${pos.toLowerCase()} wajib diisi!</p>` : ''}
        ${reinstall ? `<div class="mt-2 p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 flex gap-2">${ic('hist', 'w-4 h-4 mt-0.5')}<span><b>Generator lama dipasang kembali.</b> ${reinstall} Akan dicatat sebagai <b>"Dipasang kembali"</b>. Foto tetap wajib.</span></div>` : ''}
        ${moved ? `<div class="mt-2 p-2.5 rounded-lg bg-violet-50 border border-violet-200 text-xs text-violet-900 flex gap-2">${ic('move', 'w-4 h-4 mt-0.5')}<span><b>S/N ini sedang tercatat terpasang di ${moved}.</b> Saat laporan dibagikan, generator ini otomatis <b>dilepas dari unit tersebut</b> (dicatat "Dipindah ke PSCP E 4") dan posisi itu menjadi "Belum tercatat".</span></div>` : ''}
        </div>
      <div><label class="block text-sm font-medium text-slate-700 mb-1">S/N tabung <span class="text-slate-400 text-xs font-normal">(Opsional)</span></label>
        <div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${ic('tag')}</span>
        <input class="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono bg-white ${tabung ? 'text-slate-900' : 'text-slate-400'}" value="${tabung || 'Boleh kosong'}"></div></div>
      <div><label class="block text-sm font-medium text-slate-700 mb-1">Foto generator ${reinstall ? 'yang dipasang kembali' : moved ? 'yang dipindah' : 'baru'} (label S/N terlihat) <span class="text-rose-500">*</span></label>
        ${photoOk
          ? `<div class="flex items-center gap-3">${photo('', 'w-24 h-24', '#9a3412')}<div class="text-xs text-slate-500 space-y-1"><p class="font-semibold text-emerald-600 flex items-center gap-1">${ic('check', 'w-3.5 h-3.5')} 1 foto siap</p><p class="font-bold text-blue-600">Ganti foto</p></div></div>`
          : `<div class="h-24 rounded-xl border-2 border-dashed ${err ? 'border-red-400 bg-red-50/50 text-rose-500' : 'border-slate-300 bg-slate-50 text-slate-400'} flex flex-col items-center justify-center">${ic('cam', 'w-7 h-7')}<span class="text-xs font-bold mt-1">Ambil / pilih foto</span></div>${err ? `<p class="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">${ic('alert', 'w-3.5 h-3.5')} Foto generator ${pos.toLowerCase()} wajib diunggah!</p>` : ''}`}</div>
      <div><label class="block text-sm font-medium text-slate-700 mb-1">Kondisi generator lama</label>
        <div class="grid grid-cols-2 gap-2">${['Rusak', 'Normal'].map((k) => `<span class="py-2 text-center rounded-lg text-sm font-bold ${k === kondisi ? 'bg-slate-800 text-white' : 'bg-white border border-slate-300 text-slate-600'}">${k}</span>`).join('')}</div></div>
      <div><label class="block text-sm font-medium text-slate-700 mb-1">Catatan <span class="text-slate-400 text-xs font-normal">(Opsional)</span></label>
        <div class="w-full px-3 py-2 min-h-[44px] border border-slate-300 rounded-lg text-sm ${catatan ? 'bg-white text-slate-800' : 'bg-white text-slate-400'}">${catatan || 'Tulis bila perlu keterangan tambahan…'}</div></div>
    </div>
  </div>`;

const genForm = ({ err = false, blocks = null, unitPicker = false, hint = '', unit = ['PSCP E 2', '6191223'] } = {}) => `
  <div class="rounded-b-2xl border-2 border-t-0 border-orange-300 bg-orange-50/50 -mt-6 p-4 space-y-4">
    ${unitPicker ? `<div><label class="block text-sm font-medium text-slate-700 mb-1">Unit X-Ray <span class="text-rose-500">*</span></label>
      <div class="px-3 py-2.5 border border-slate-300 rounded-lg text-base bg-white flex justify-between items-center"><span>PSCP E 2 · S/N <b class="font-mono">6191223</b></span>${ic('down', 'w-4 h-4 text-slate-400')}</div>
      <p class="text-[11px] text-slate-500 mt-1">Pilih dari semua unit X-Ray di data Penempatan (48 unit; Mirroring X-Ray tidak termasuk). Bila Peralatan diisi tipe X-Ray, daftar disaring ke tipe itu. Lokasi di tab Kegiatan tetap teks bebas.</p></div>`
    : `<div class="rounded-xl bg-white border border-slate-200 p-3">
      <p class="text-[11px] font-bold text-slate-500 uppercase">Unit X-Ray (dari Pilihan Peralatan + Lokasi)</p>
      <p class="font-bold text-slate-800 text-sm mt-0.5">X-Ray Rapiscan 620DV · ${unit[0]}</p>
      <p class="text-xs font-semibold text-blue-700">S/N unit: <span class="font-mono">${unit[1]}</span></p>
    </div>`}
    <div><p class="text-sm font-medium text-slate-700 mb-1">Generator yang diganti <span class="text-rose-500">*</span></p>
      <p class="text-[11px] text-slate-500 mb-2">Boleh pilih keduanya bila 2 generator diganti sekaligus.</p>
      <div class="grid grid-cols-2 gap-2">
        ${['Vertikal', 'Horizontal'].map((p) => (blocks ? blocks.some((b) => b[0] === p) : true)
          ? `<span class="py-2.5 text-center rounded-xl bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-1.5"><span class="w-4 h-4 rounded bg-white text-slate-800 text-[11px] leading-4">✓</span> ${p}</span>`
          : `<span class="py-2.5 text-center rounded-xl bg-white border border-slate-300 text-slate-600 font-bold text-sm flex items-center justify-center gap-1.5"><span class="w-4 h-4 rounded border border-slate-400"></span> ${p}</span>`).join('')}
      </div></div>
    ${(blocks || [['Vertikal', 'V-2108-0193', err ? { err: true } : { sn: 'V-2306-0058', photoOk: true }], ['Horizontal', 'H-1904-0031', { sn: 'H-2305-0711', photoOk: true, err }]]).map(([p, c, o]) => genBlock(p, c, o)).join('')}
    ${hint}
    <p class="text-[11px] text-slate-500">Setelah dibagikan: S/N, foto, kondisi &amp; catatan tiap generator tercatat di unit ini (tab Generator &amp; Data), apa pun status laporannya (termasuk On Progress). S/N generator ikut tampil di pesan WA; fotonya tidak masuk kolase.</p>
  </div>`;

const tindakOk = '• Pengecekan graph generator vertikal & horizontal, kV/mA tidak muncul\n• Penggantian generator vertikal dan horizontal\n• Kolimasi generator, running test normal';
const tindakBiasa = '• Pembersihan sensor\n• Setting channel mapout\n• Running test, normal operasi';
const PB = ['Perbaikan', 'wrench', 'from-rose-400 via-rose-500 to-red-600'];
const pb = (body) => chrome(...PB, body, { showTabs: false });

const waP4 = waPerbaikanHead(tindakOk.replace(/&/g, '&amp;')) + `
${hl(`☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :
• Vertikal : V-2108-0193 ➜ V-2306-0058 (lama: Rusak)
• Horizontal : H-1904-0031 ➜ H-2305-0711, tabung TB-23-0412 (lama: Rusak)
  Catatan : konektor HV retak, tidak bisa dipakai ulang`)}
` + waPerbaikanTail();

const s3 = pb(perbaikanTop(tindakBiasa) + switchCard(false) + shareBtn);
const s4 = pb(perbaikanTop(tindakOk) + switchCard(true) + genForm({ blocks: [
  ['Vertikal', 'V-2108-0193', { sn: 'V-2306-0058', photoOk: true }],
  ['Horizontal', 'H-1904-0031', { sn: 'H-2305-0711', tabung: 'TB-23-0412', photoOk: true, catatan: 'konektor HV retak, tidak bisa dipakai ulang' }]] }) + share('Perbaikan', waP4));
const s4b = pb(perbaikanTop(tindakOk) + switchCard(true) + genForm({ err: true }) + shareBtn);
const s4c = pb(perbaikanTop('• Pengecekan WTMD, kalibrasi ulang\n• Running test, normal operasi', 'WTMD CEIA HI-PE/PZ Multizone', ['PSCP E', '2']) + shareBtn);
const s4d = pb(perbaikanTop('• Pengecekan graph generator horizontal\n• Penggantian generator horizontal\n• Running test normal') + switchCard(false, `
  <div class="-mt-4 p-3 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold flex gap-2">${ic('alert', 'w-4 h-4 mt-0.5')}<span>Tindak lanjut menyebut <b>"penggantian generator"</b>, tetapi switch Ganti Generator mati. Nyalakan untuk mencatat S/N &amp; foto, atau tekan Share lalu konfirmasi "generator tidak diganti".</span></div>`) + shareBtn);

// Pasang kembali generator lama (foto wajib)
const tindakRe = '• Generator horizontal baru (H-2305-0711) masih belum normal\n• Pemasangan kembali generator horizontal sebelumnya\n• Running test, normal operasi';
const waP8 = waPerbaikanHead(tindakRe) + `
${hl(`☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :
• Horizontal : H-2305-0711 ➜ H-1904-0031 (dipasang kembali; lama: Rusak)`)}
` + waPerbaikanTail();
const s8 = pb(perbaikanTop(tindakRe) + switchCard(true) +
  genForm({ blocks: [['Horizontal', 'H-2305-0711', { sn: 'H-1904-0031', photoOk: false, err: true, kondisi: 'Rusak', reinstall: 'S/N <b class="font-mono">H-1904-0031</b> pernah terpasang di posisi Horizontal unit ini (dilepas 9 Des 2026).' }]] }) + share('Perbaikan', waP8));

// S/N dipindah dari unit lain (PSCP E 3 -> PSCP E 4)
const perbaikanTopE4 = perbaikanTop('• Generator vertikal tidak keluar kV\n• Pemindahan generator vertikal dari PSCP E 3 (unit tidak dipakai) ke PSCP E 4\n• Running test, normal operasi', 'X-Ray Rapiscan 620DV', ['PSCP E', '4']);
const waP15 = waPerbaikanHead('• Generator vertikal tidak keluar kV\n• Pemindahan generator vertikal dari PSCP E 3 (unit tidak dipakai) ke PSCP E 4\n• Running test, normal operasi')
  .replace('Lokasi : PSCP E 2', 'Lokasi : PSCP E 4').replace('09/12/2026', '10/12/2026') + `
${hl(`☢️ Penggantian Generator X-Ray PSCP E 4 (S/N unit 6191711) :
• Vertikal : (belum tercatat) ➜ V-2004-0088 (dipindah dari PSCP E 3; lama: Rusak)`)}
` + waPerbaikanTail();
const s15 = pb(perbaikanTopE4 + switchCard(true) +
  genForm({ unit: ['PSCP E 4', '6191711'], blocks: [['Vertikal', 'belum tercatat', { sn: 'V-2004-0088', photoOk: true, moved: '<span class="font-mono">PSCP E 3</span> · Vertikal (unit S/N 61208N33)' }]] }) + share('Perbaikan', waP15));

// Riwayat unit asal setelah generator dipindah
const s16 = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', `
<div class="relative">
<div class="p-3 space-y-3 opacity-40">${groupHeader('PSCP E', 5, 5, 10, true)}${unitCard(pscpE[2])}</div>
<div class="absolute inset-0 bg-slate-900/50"></div>
<div class="absolute inset-x-0 top-6 mx-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
  <div class="flex items-start justify-between p-4 border-b border-slate-100">
    <div><h4 class="font-bold text-slate-800 flex items-center gap-2">${ic('hist', 'w-5 h-5 text-orange-500')} Riwayat Generator</h4>
    <p class="text-xs text-slate-500 mt-0.5">PSCP E 3 · X-Ray Rapiscan 620DV · S/N unit <b class="font-mono">61208N33</b></p></div>
    <span class="p-1.5 text-slate-400">${ic('x', 'w-5 h-5')}</span>
  </div>
  <div class="p-4 space-y-4">
    <div>
      <p class="text-xs font-black uppercase tracking-wide text-slate-500 mb-2">Vertikal</p>
      <div class="flex gap-3 items-center p-2.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 mb-3">
        <div class="w-12 h-12 rounded-lg bg-slate-200 flex items-center justify-center text-slate-400">${ic('cam', 'w-5 h-5')}</div>
        <div><p class="text-sm font-semibold text-slate-500">Saat ini: Belum tercatat</p><p class="text-[11px] text-slate-400">Generator sebelumnya dipindah ke unit lain</p></div></div>
      <ol class="relative border-l-2 border-slate-200 ml-2"><li class="ml-4"><span class="absolute -left-[7px] w-3 h-3 rounded-full bg-violet-500"></span>
        <div class="flex items-center gap-2 flex-wrap"><span class="font-mono font-bold text-slate-500">V-2004-0088</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 flex items-center gap-1">${ic('move', 'w-3 h-3')} DIPINDAH KE PSCP E 4 · VERTIKAL</span></div>
        <p class="text-[11px] text-slate-500">1 Des 2026 – 10 Des 2026 · Data awal</p>
        <p class="text-[11px] text-slate-500">Dilepas otomatis oleh laporan Perbaikan PSCP E 4 (10 Des 2026)</p>
        <p class="text-[11px] font-semibold text-blue-600 flex items-center gap-1">${ic('file', 'w-3 h-3')} Lihat laporan perbaikan</p></li></ol>
    </div>
    <div>
      <p class="text-xs font-black uppercase tracking-wide text-slate-500 mb-2">Horizontal</p>
      <p class="text-sm text-slate-400">Belum tercatat · belum ada riwayat</p>
    </div>
  </div>
</div>
<div class="h-[100px]"></div>
</div>`);

// ---------- Tab Kegiatan ----------
const kegiatanTop = (peralatan, kegiatan) => `
<div class="p-5 space-y-6">
  <div class="space-y-3">
    <h2 class="text-lg font-semibold text-slate-800 flex items-center gap-2 border-b pb-2">${ic('brief', 'w-5 h-5 text-blue-600')} Informasi Laporan Kegiatan</h2>
    <div class="grid grid-cols-2 gap-2"><div><p class="text-sm font-medium text-slate-700 mb-1">Tanggal</p><div class="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm">10/12/2026</div></div>
    <div class="grid grid-cols-2 gap-2"><div><p class="text-sm font-medium text-slate-700 mb-1">Mulai</p><div class="px-2 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm">13:00</div></div><div><p class="text-sm font-medium text-slate-700 mb-1">Selesai</p><div class="px-2 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm">14:30</div></div></div></div>
    <p class="text-sm font-medium text-slate-700">Peralatan <span class="text-slate-400 text-xs font-normal">(Opsional)</span></p>
    <div class="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm flex justify-between items-center"><span class="flex items-center gap-2 ${peralatan ? '' : 'text-slate-500'}">${ic('cpu', 'w-4 h-4 text-slate-400')} ${peralatan || '-- Tanpa Peralatan --'}</span>${ic('down', 'w-4 h-4 text-slate-400')}</div>
    <p class="text-sm font-medium text-slate-700">Lokasi</p>
    <div class="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm flex items-center gap-2">${ic('pin', 'w-4 h-4 text-slate-400')} PSCP E 2</div>
    <p class="text-sm font-medium text-slate-700">Kegiatan</p>
    <div class="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm">${kegiatan}</div>
  </div>`;
const fotoKeg = `
  <div class="h-20 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400">Foto dokumentasi kegiatan &amp; kolase (tidak berubah)</div>`;
const KG = ['Kegiatan', 'brief', 'from-indigo-400 via-indigo-500 to-indigo-600'];
const kg = (body) => chrome(...KG, body, { showTabs: false, activeTab: 'Kegiatan' });
const waK = (peralatan, kegiatan, gen) => `*KEGIATAN SSES T2*

Hari/Tanggal/Jam : Kamis, 10 Desember 2026, 13:00 - 14:30
${peralatan ? `Peralatan : ${peralatan}\n` : ''}Lokasi : PSCP E 2
Kegiatan : ${kegiatan}${gen ? `

${hl(gen)}` : ''}`;

const kegA = 'Pengecekan rutin area PSCP E';
const s10a = kg(kegiatanTop('', kegA) + switchCard(false) + fotoKeg + share('Kegiatan', waK('', kegA, '')));
const kegB = 'Uji swap generator vertikal X-Ray PSCP E 2 dengan generator cadangan';
const s10 = kg(kegiatanTop('', kegB) + switchCard(true) + genForm({ unitPicker: true, blocks: [['Vertikal', 'V-2306-0058', { sn: 'V-1812-0044', photoOk: true, kondisi: 'Normal' }]],
    hint: `<p class="text-[11px] font-semibold text-indigo-700">Di tab Kegiatan, kondisi generator lama otomatis "Normal" (bisa diubah).</p>` }) + fotoKeg +
  share('Kegiatan', waK('', kegB, `☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :
• Vertikal : V-2306-0058 ➜ V-1812-0044 (lama: Normal)`)));

// ---------- Layar 5: Data > Manajemen Aset > Penempatan Mesin ----------
const genLine = (v, h) => `<div class="flex items-center gap-1.5 mt-1 text-xs font-semibold text-orange-800 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 w-fit flex-wrap">${ic('zap', 'w-3 h-3')} Generator: <span>Vertikal <strong class="font-mono">${v || '—'}</strong></span><span class="text-orange-400">•</span><span>Horizontal <strong class="font-mono">${h || '—'}</strong></span></div>`;
const placement = (lok, tipe, sn, titik, v, h, ks = '') => `
<div class="flex flex-col md:flex-row md:items-center justify-between p-4 border border-slate-200 rounded-xl bg-white shadow-sm gap-3">
  <div class="flex items-start gap-4 min-w-0 flex-1"><div class="bg-slate-100 p-2.5 rounded-lg text-slate-600">${ic('cpu', 'w-5 h-5')}</div>
  <div class="min-w-0"><div class="flex items-center gap-1.5 mb-1"><span class="text-xs font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded flex items-center gap-1">${ic('pin', 'w-3 h-3')} ${lok}</span><span class="text-xs font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded">X-Ray</span></div>
  <p class="font-bold text-slate-800">${tipe}</p>
  <div class="flex items-center gap-1.5 mt-1 text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200/60 w-fit">S/N: <strong class="font-mono">${sn}</strong> <span class="text-blue-500">• API</span></div>
  ${ksLine(ks)}
  ${genLine(v, h)}
  <div class="flex items-center gap-1 text-sm text-slate-500 mt-1">${ic('hash', 'w-3.5 h-3.5')} Titik: <strong class="text-slate-700">${titik}</strong></div></div></div>
  <div class="flex gap-2 shrink-0">
    <span class="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg">${ic('pin', 'w-3.5 h-3.5')} Edit Penempatan</span>
    <span class="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">${ic('edit', 'w-3.5 h-3.5')} Edit Unit</span>
    <span class="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg">${ic('trash', 'w-3.5 h-3.5')} Hapus</span></div>
</div>`;

const dataTabs = (active) => `
<div class="bg-slate-800 text-white p-2 flex gap-1 overflow-x-auto">${['Upload Jadwal Excel', 'Sparepart List', 'Manajemen Aset (Lokasi & Mesin)', 'Peralatan Preventive', 'Personel', 'Checklist Config'].map((t) => `<span class="px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap ${t.startsWith('Manajemen') ? 'bg-blue-600' : 'text-slate-300'}">${t}</span>`).join('')}</div>
<div class="p-4 md:p-6 bg-slate-50"><div class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
<div class="flex border-b border-slate-200 bg-slate-50">${[['Penempatan Mesin', 'grid'], ['Unit Peralatan', 'layers'], ['Master Lokasi', 'pin'], ['Master Peralatan', 'db']].map(([t, i]) => `<span class="flex items-center gap-2 px-5 py-4 font-bold text-sm ${t === active ? 'text-blue-600 border-b-2 border-blue-600 bg-white' : 'text-slate-500'}">${ic(i)} ${t}</span>`).join('')}</div>`;

const s5 = chrome('Data', 'db', 'from-fuchsia-400 via-purple-500 to-indigo-600', `
${dataTabs('Penempatan Mesin')}
<div class="p-6 grid grid-cols-12 gap-6">
  <div class="col-span-4"><div class="bg-blue-50 p-5 rounded-xl border border-blue-100 space-y-3"><h3 class="font-bold text-blue-900 flex items-center gap-2">${ic('plus', 'w-5 h-5')} Tambah Penempatan</h3>
  ${['Jenis Peralatan', 'Tipe / Model Mesin', 'Pilih Unit Spesifik (S/N)', 'Lokasi', 'Nomor Titik'].map((l) => `<div><p class="text-xs font-semibold text-blue-800 mb-1">${l}</p><div class="h-9 border border-blue-200 rounded-lg bg-white"></div></div>`).join('')}
  <p class="text-[11px] text-blue-800/80">(Form tidak berubah)</p></div></div>
  <div class="col-span-8"><h3 class="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">${ic('layers', 'w-5 h-5 text-slate-500')} Daftar Mesin Terpasang</h3>
  <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4"><p class="text-xs font-semibold text-slate-600 mb-1">Cari Mesin</p><div class="h-9 border border-slate-300 rounded-lg bg-white px-3 flex items-center text-sm text-slate-700">PSCP E</div>
  <p class="text-xs text-slate-500 mt-1.5">(Daftar dipotong untuk mockup) · pencarian juga mencocokkan S/N generator &amp; kode sumber</p></div>
  <div class="space-y-3">
    ${placement('PSCP E', 'X-Ray Rapiscan 620DV', '61208N31', '1', 'V-2211-0457', 'H-2211-0462', 'KS-0001')}
    ${placement('PSCP E', 'X-Ray Rapiscan 620DV', '6191223', '2', 'V-2108-0193', 'H-2305-0711', 'KS-0002')}
    ${placement('PSCP E', 'X-Ray Rapiscan 620DV', '61208N33', '3', 'V-2004-0088', '', 'KS-0003')}
    ${placement('PSCP E', 'X-Ray Rapiscan 620DV', '6191711', '4', '', '')}
  </div></div>
</div></div></div>`, { wide: true, showTabs: false });

// ---------- Layar 6: Data > Unit Peralatan ----------
const unitBox = (tipe, sn, lok, v, h, ks = '') => `
<div class="border border-slate-200 rounded-xl bg-white p-4 shadow-sm space-y-2">
  <div class="flex items-center justify-between"><span class="text-xs font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded">X-Ray · Cabin</span><span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Beroperasi</span></div>
  <p class="font-bold text-slate-800">${tipe}</p>
  <div class="text-sm space-y-1">
    <p class="flex items-center gap-2 text-slate-600">${ic('tag', 'w-3.5 h-3.5 text-blue-600')} S/N: <b class="font-mono text-slate-800">${sn}</b></p>
    <p class="flex items-center gap-2 text-slate-600">${ic('pin', 'w-3.5 h-3.5 text-slate-400')} ${lok}</p>
  </div>
  <div class="text-xs bg-slate-50/80 p-2.5 rounded-xl border border-slate-100 space-y-1">
    <div class="flex justify-between"><span class="text-slate-400 font-medium">Kepemilikan:</span><b class="text-slate-700">API</b></div>
    <div class="flex justify-between gap-2"><span class="text-slate-400 font-medium">Kode Sumber (Bapeten):</span>${ks ? `<b class="font-mono text-emerald-700">${ks}</b>` : '<span class="italic text-slate-400">belum diisi</span>'}</div>
    <div class="flex justify-between"><span class="text-slate-400 font-medium">No. Sertifikasi:</span><span class="text-slate-400">(tidak berubah)</span></div>
  </div>
  <div class="rounded-lg bg-orange-50 border border-orange-200 p-2.5">
    <p class="text-[11px] font-black uppercase text-orange-700 flex items-center gap-1">${ic('zap', 'w-3 h-3')} S/N Generator</p>
    <div class="grid grid-cols-2 gap-2 mt-1 text-xs"><div><p class="text-slate-500">Vertikal</p><p class="font-mono font-bold text-slate-800">${v || '<span class="text-slate-400 font-sans font-semibold">Belum tercatat</span>'}</p></div><div><p class="text-slate-500">Horizontal</p><p class="font-mono font-bold text-slate-800">${h || '<span class="text-slate-400 font-sans font-semibold">Belum tercatat</span>'}</p></div></div>
    <p class="text-[10px] text-orange-700/80 mt-1.5">Hanya dibaca · diubah lewat Perbaikan / tab Generator</p>
  </div>
  <div class="flex gap-2 pt-1"><span class="flex-1 text-center text-xs font-bold py-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">Edit</span><span class="flex-1 text-center text-xs font-bold py-2 rounded-lg bg-red-50 text-red-600 border border-red-200">Hapus</span></div>
</div>`;
const s6 = chrome('Data', 'db', 'from-fuchsia-400 via-purple-500 to-indigo-600', `
${dataTabs('Unit Peralatan')}
<div class="p-6"><h3 class="text-lg font-bold text-slate-800 flex items-center gap-2">${ic('layers', 'w-5 h-5')} Unit Peralatan</h3>
<p class="text-sm text-slate-500 mb-4">Kelola data fisik setiap unit mesin (S/N, sertifikasi, status operasional &amp; kepemilikan).</p>
<div class="grid grid-cols-3 gap-4">
${unitBox('X-Ray Rapiscan 620DV', '61208N31', 'PSCP E 1', 'V-2211-0457', 'H-2211-0462', 'KS-0001')}
${unitBox('X-Ray Rapiscan 620DV', '6191223', 'PSCP E 2', 'V-2108-0193', 'H-2305-0711', 'KS-0002')}
${unitBox('X-Ray Rapiscan 620DV', '61208N33', 'PSCP E 3', 'V-2004-0088', '', 'KS-0003')}
</div></div></div></div>`, { wide: true, showTabs: false });

// ---------- Layar 7: Isi data awal (admin login) ----------
const s7 = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', `
<div class="relative">
<div class="p-3 space-y-3 opacity-40">${groupHeader('PSCP E', 5, 5, 10, true)}${unitCard(pscpE[3])}</div>
<div class="absolute inset-0 bg-slate-900/50"></div>
<div class="absolute inset-x-0 top-6 mx-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
  <div class="flex items-start justify-between p-4 border-b border-slate-100">
    <div><h4 class="font-bold text-slate-800 flex items-center gap-2">${ic('plus', 'w-5 h-5 text-orange-500')} Isi Data Awal Generator</h4>
    <p class="text-xs text-slate-500 mt-0.5">PSCP E 4 · X-Ray Rapiscan 620DV · S/N unit <b class="font-mono">6191711</b></p></div>
    <span class="p-1.5 text-slate-400">${ic('x', 'w-5 h-5')}</span></div>
  <div class="p-4 space-y-4">
    <div class="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 flex gap-2">${ic('lock', 'w-4 h-4')}<span>Hanya untuk admin (login di tab Data). Dipakai sekali untuk mencatat generator yang <b>sudah terpasang</b> sebelum fitur ini ada. Penggantian berikutnya wajib lewat tab Perbaikan.</span></div>
    <div><p class="text-sm font-medium text-slate-700 mb-2">Posisi</p><div class="grid grid-cols-2 gap-2"><span class="py-2.5 text-center rounded-xl bg-slate-800 text-white font-bold text-sm">Vertikal ✓</span><span class="py-2.5 text-center rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm">Horizontal</span></div></div>
    <div><label class="block text-sm font-medium text-slate-700 mb-1">S/N generator <span class="text-rose-500">*</span></label><input class="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono" value="V-1911-0302"></div>
    <div><label class="block text-sm font-medium text-slate-700 mb-1">S/N tabung <span class="text-slate-400 text-xs font-normal">(Opsional)</span></label><input class="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono text-slate-400" value="Boleh kosong"></div>
    <div><label class="block text-sm font-medium text-slate-700 mb-1">Foto generator <span class="text-rose-500">*</span></label><div class="flex items-center gap-3">${photo('', 'w-24 h-24')}<span class="text-xs font-bold text-blue-600">Ganti foto</span></div></div>
    <button class="w-full py-3 bg-orange-500 text-white font-bold rounded-xl">Simpan Data Awal</button>
  </div>
</div>
<div class="h-[380px]"></div>
</div>`);

// ---------- Filter Milik = Bea Cukai (fakta DB: 6 unit X-Ray Bea Cukai, semua X-Ray Smith Heimann HS 100100T-2is, S/N unit kosong) ----------
const bcUnits = ['11', '12', '13', '14'].map((t) => ({ lok: 'X-Ray Conveyor Belt', titik: t, tipe: 'X-Ray Smith Heimann HS 100100T-2is', sn: '', milik: 'Bea Cukai', ks: '', slots: [['Vertikal', null], ['Horizontal', null]] }));
const sBC = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', `
<div class="p-3 sm:p-6 space-y-4">
  <div class="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2.5">
    <div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${ic('search')}</span><input class="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-base bg-white" placeholder="Cari S/N unit, S/N generator, kode sumber, lokasi…"></div>
    <div class="flex gap-2 overflow-x-auto">${['Semua', 'Belum tercatat', 'Diganti 30 hari'].map((t, i) => `<span class="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold ${i === 0 ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600'}">${t}</span>`).join('')}</div>
    ${milikFilter('Bea Cukai')}
  </div>
  <p class="text-xs font-semibold text-slate-600">6 unit X-Ray milik Bea Cukai</p>
  <div class="space-y-2.5">
    ${groupHeader('X-Ray Conveyor Belt', 4, 0, 8, true)}
    <div class="space-y-2.5 pl-1">${bcUnits.slice(0, 2).map(unitCard).join('')}<p class="text-center text-xs text-slate-400">… X-Ray Conveyor Belt 13, 14</p></div>
    ${groupHeader('Redline Arrival F', 1, 0, 2, false)}
    ${groupHeader('Redline Arrival Umrah', 1, 0, 2, false)}
  </div>
</div>`);

// ---------- Data > Unit Peralatan: form edit dengan Kode Sumber ----------
const fld = (label, val, { icon = '', mono = false, err = '', isNew = false, hint = '' } = {}) => `
<div class="${isNew ? 'p-2.5 -mx-2.5 rounded-xl bg-emerald-50 ring-2 ring-emerald-300' : ''}">
  <label class="block text-xs font-bold text-blue-900 mb-1 flex items-center gap-1">${icon ? ic(icon, 'w-3.5 h-3.5 text-blue-600') : ''} ${label}${isNew ? ' <span class="ml-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white">BARU</span>' : ''}</label>
  <div class="w-full p-2.5 border ${err ? 'border-red-500 ring-2 ring-red-300 bg-red-50/50' : 'border-blue-200 bg-white'} rounded-xl text-sm ${mono ? 'font-mono' : 'font-medium'} text-slate-800">${val}</div>
  ${err ? `<p class="text-xs font-semibold text-rose-500 flex items-center gap-1 mt-1">${ic('alert', 'w-3.5 h-3.5')} ${err}</p>` : ''}
  ${hint ? `<p class="text-[11px] text-slate-500 mt-1">${hint}</p>` : ''}
</div>`;
const sEdit = chrome('Data', 'db', 'from-fuchsia-400 via-purple-500 to-indigo-600', `
${dataTabs('Unit Peralatan')}
<div class="p-6 grid grid-cols-12 gap-6">
  <div class="col-span-5"><div class="bg-blue-50 p-5 rounded-xl border border-blue-100 space-y-3">
    <h3 class="font-bold text-blue-900 flex items-center gap-2">${ic('edit', 'w-5 h-5')} Edit Unit Peralatan</h3>
    ${fld('Jenis Peralatan *', 'X-Ray')}
    ${fld('Tipe / Model Mesin *', 'X-Ray Rapiscan 620DV')}
    ${fld('Serial Number (S/N)', '6191711', { icon: 'tag', mono: true })}
    ${fld('Kepemilikan Mesin', 'API', { icon: 'building' })}
    ${fld('Status Operasional *', '🟢 Operasi')}
    ${fld('Nomor Sertifikasi', '(nilai yang ada, tidak berubah)', { icon: 'shield' })}
    ${fld('Kode Sumber (Bapeten)', 'KS-0002', { icon: 'shield', mono: true, isNew: true, err: 'Kode sumber KS-0002 sudah dipakai unit PSCP E 2 (S/N 6191223). 1 kode sumber hanya untuk 1 unit.', hint: 'Hanya tampil bila Jenis = X-Ray. Tidak wajib; boleh dikosongkan bila belum terdaftar.' })}
    ${fld('Tahun Instalasi', '—', { icon: 'hash' })}
    <button class="w-full py-3 bg-blue-600 text-white font-bold rounded-xl opacity-60">Simpan Perubahan</button>
  </div></div>
  <div class="col-span-7 space-y-3">
    <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-2">
      <p class="font-bold text-slate-800">Aturan Kode Sumber (usulan)</p>
      <p>• Disimpan di kolom baru <code class="font-mono text-xs bg-white px-1 rounded border">unit_peralatan.kode_sumber</code>.</p>
      <p>• <b>Unik</b>: indeks unik di database (spasi di awal/akhir dibuang, huruf besar/kecil dianggap sama), jadi 1 kode sumber = 1 unit walau dua orang menyimpan bersamaan.</p>
      <p>• Boleh kosong. Unit X-Ray yang belum punya kode tampil "belum diisi" di tab Generator dan Data.</p>
      <p>• Diubah hanya di sini (tab Data, wajib login), bukan dari Perbaikan/Kegiatan.</p>
    </div>
  </div>
</div></div></div>`, { wide: true, showTabs: false });

// ---------- Export (usulan isi berkas) ----------
const rows = [
  ['1', 'PSCP E 1', 'X-Ray Rapiscan 620DV', '61208N31', 'API', 'KS-0001', 'Vertikal', 'V-2211-0457', 'TB-22-1104', '01/12/2026', 'Data awal', ''],
  ['2', 'PSCP E 1', 'X-Ray Rapiscan 620DV', '61208N31', 'API', 'KS-0001', 'Horizontal', 'H-2211-0462', 'TB-22-1131', '01/12/2026', 'Data awal', ''],
  ['3', 'PSCP E 2', 'X-Ray Rapiscan 620DV', '6191223', 'API', 'KS-0002', 'Vertikal', 'V-2108-0193', '', '01/12/2026', 'Data awal', ''],
  ['4', 'PSCP E 2', 'X-Ray Rapiscan 620DV', '6191223', 'API', 'KS-0002', 'Horizontal', 'H-2305-0711', 'TB-23-0412', '09/12/2026', 'Perbaikan · Ahmad &amp; Budi', 'Generator lama: konektor HV retak'],
  ['5', 'PSCP E 3', 'X-Ray Rapiscan 620DV', '61208N33', 'API', 'KS-0003', 'Vertikal', '', '', '', '', ''],
  ['6', 'PSCP E 3', 'X-Ray Rapiscan 620DV', '61208N33', 'API', 'KS-0003', 'Horizontal', '', '', '', '', ''],
  ['7', 'PSCP E 4', 'X-Ray Rapiscan 620DV', '6191711', 'API', '', 'Vertikal', 'V-2004-0088', '', '10/12/2026', 'Perbaikan · dipindah dari PSCP E 3', ''],
  ['8', 'PSCP E 4', 'X-Ray Rapiscan 620DV', '6191711', 'API', '', 'Horizontal', '', '', '', '', ''],
];
const heads = ['No', 'Lokasi', 'Tipe X-Ray', 'S/N Unit', 'Milik', 'Kode Sumber', 'Posisi', 'S/N Generator', 'S/N Tabung', 'Foto', 'Dipasang', 'Sumber', 'Catatan'];
const exportDialog = `
<div class="relative">
<div class="p-3 space-y-3 opacity-40">${groupHeader('PSCP E', 5, 5, 10, true)}${unitCard(pscpE[0])}</div>
<div class="absolute inset-0 bg-slate-900/50"></div>
<div class="absolute inset-x-0 top-6 mx-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
  <div class="flex items-start justify-between p-4 border-b border-slate-100">
    <div><h4 class="font-bold text-slate-800 flex items-center gap-2">${ic('dl', 'w-5 h-5 text-orange-500')} Export Data Generator</h4>
    <p class="text-xs text-slate-500 mt-0.5">Mengikuti pencarian &amp; filter aktif: <b>PSCP E</b> · Semua · Milik: Semua</p></div>
    <span class="p-1.5 text-slate-400">${ic('x', 'w-5 h-5')}</span></div>
  <div class="p-4 space-y-4">
    <div><p class="text-sm font-medium text-slate-700 mb-2">Isi</p>
      <div class="space-y-2">${[['Generator terpasang saat ini (1 baris per posisi)', true], ['Sertakan riwayat penggantian', false], ['Sertakan foto generator', true]].map(([t, on]) => `<label class="flex items-center gap-2 text-sm text-slate-700"><span class="w-5 h-5 rounded ${on ? 'bg-blue-600 text-white' : 'border border-slate-400 bg-white'} flex items-center justify-center text-[11px]">${on ? '✓' : ''}</span>${t}</label>`).join('')}</div></div>
    <p class="text-[11px] text-slate-500">Foto ditanam di sel Excel / halaman PDF (diperkecil, seperti export Laporan Shift). Posisi yang belum tercatat tetap muncul sebagai baris kosong.</p>
    <div class="grid grid-cols-2 gap-2">
      <button class="flex justify-center items-center gap-1.5 bg-rose-600 text-white px-3.5 py-3 rounded-xl text-sm font-bold">${ic('ftext', 'w-4 h-4')} Unduh PDF</button>
      <button class="flex justify-center items-center gap-1.5 bg-blue-600 text-white px-3.5 py-3 rounded-xl text-sm font-bold">${ic('sheet', 'w-4 h-4')} Unduh Excel</button>
    </div>
  </div>
</div>
<div class="h-[120px]"></div>
</div>`;
const s17 = chrome('Generator', 'zap', 'from-orange-400 via-orange-500 to-red-600', exportDialog);

const cell = (v, i) => i === 9
  ? `<td class="border border-slate-300 p-1 w-[64px]">${v ? photo('', 'w-14 h-14', '#334155') : ''}</td>`
  : `<td class="border border-slate-300 px-2 py-1 align-middle ${[3, 5, 7, 8].includes(i) ? 'font-mono' : ''} ${!v && (i === 7 || i === 5) ? 'text-slate-400 italic' : ''}">${v || (i === 7 ? 'Belum tercatat' : i === 5 ? 'belum diisi' : '')}</td>`;
const rowCells = (r) => [...r.slice(0, 9), r[7] ? 'x' : '', ...r.slice(9)].map(cell).join('');
const s18 = `<!doctype html><html lang="id"><head><meta charset="utf-8"><link rel="stylesheet" href="../out.css"></head>
<body class="bg-slate-200 font-sans antialiased">${mockBanner}
<div class="p-6"><div class="bg-white shadow-xl border border-slate-300 rounded">
  <div class="flex items-center gap-2 px-3 py-1.5 bg-[#217346] text-white text-xs font-bold">${ic('sheet', 'w-4 h-4')} Generator_XRay_SSES_T2_2026-12-10.xlsx · Sheet "Generator Terpasang" (USULAN TATA LETAK)</div>
  <table class="w-full text-[12px] text-slate-800 border-collapse">
    <tr><td colspan="13" class="px-3 py-2 border border-slate-300"><p class="font-black text-base">DATA GENERATOR X-RAY · SSES T2</p><p class="text-slate-500">Dicetak 10/12/2026 · Filter: PSCP E · Semua · Milik: Semua</p></td></tr>
    <tr class="bg-slate-800 text-white">${heads.map((h) => `<th class="border border-slate-600 px-2 py-1.5 text-left">${h}</th>`).join('')}</tr>
    ${rows.map((r) => `<tr>${rowCells(r)}</tr>`).join('')}
  </table>
</div></div></body></html>`;

const s19 = `<!doctype html><html lang="id"><head><meta charset="utf-8"><link rel="stylesheet" href="../out.css"></head>
<body class="bg-slate-500 font-sans antialiased">${mockBanner}
<div class="p-6 flex justify-center"><div class="bg-white shadow-2xl w-[1400px] min-h-[794px] p-10">
  <div class="flex items-end justify-between border-b-2 border-slate-800 pb-2 mb-4">
    <div><p class="text-lg font-black text-slate-900">DATA GENERATOR X-RAY</p><p class="text-xs text-slate-600">SSES T2</p></div>
    <p class="text-xs text-slate-600 text-right">A4 lanskap (USULAN TATA LETAK)<br>Dicetak 10/12/2026 · Filter: PSCP E · Semua · Milik: Semua</p></div>
  <table class="w-full text-[11px] text-slate-800 border-collapse">
    <tr class="bg-slate-100">${heads.map((h) => `<th class="border border-slate-400 px-2 py-1.5 text-left">${h}</th>`).join('')}</tr>
    ${rows.map((r) => `<tr>${rowCells(r)}</tr>`).join('')}
  </table>
  <p class="text-[10px] text-slate-500 mt-3">Halaman 1/1</p>
</div></div></body></html>`;

const pages = {
  '1-tab-generator': s1, '2-filter-milik-bea-cukai': sBC, '3-riwayat-generator': s2, '4-riwayat-dipindah': s16,
  '5-export-pilihan': s17, '6-export-excel': s18, '7-export-pdf': s19,
  '8-perbaikan-xray-switch-mati': s3, '9-perbaikan-ganti-2-generator': s4, '10-perbaikan-wajib-diisi': s4b,
  '11-perbaikan-bukan-xray': s4c, '12-perbaikan-peringatan-teks': s4d, '13-perbaikan-pasang-kembali': s8,
  '14-perbaikan-sn-dipindah': s15, '15-kegiatan-switch-mati': s10a, '16-kegiatan-ganti-generator': s10,
  '17-data-penempatan-mesin': s5, '18-data-unit-peralatan': s6, '19-data-edit-kode-sumber': sEdit, '20-isi-data-awal-admin': s7 };
for (const [k, v] of Object.entries(pages)) writeFileSync(`pages/${k}.html`, v);
console.log(Object.keys(pages).join('\n'));
