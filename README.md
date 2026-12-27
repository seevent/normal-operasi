# SSES T2 - Generator Laporan Operasional

Aplikasi web *mobile-first* untuk personel **T2 Safety & Security Electronic Services (SSES T2)** di Bandara Soekarno-Hatta Terminal 2. Aplikasi ini membuat laporan harian berformat baku dan mengirimnya ke WhatsApp, menyimpan log pekerjaan ke **Supabase** dan foto ke **Cloudinary**, serta mengumpulkan bukti foto *preventive maintenance*. Ada **15 tab**.

---

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [prd.md](prd.md) | Kebutuhan produk: pengguna, fungsi tiap tab, kebutuhan non-fungsional, roadmap |
| [architecture.md](architecture.md) | Arsitektur, struktur kode, store, layanan, alur foto/share/PDF, keamanan |
| [database.md](database.md) | Skema Supabase, isi `master_configs`, fungsi database, `localStorage` |
| [agent.md](agent.md) | Aturan pengembangan dan checklist verifikasi untuk AI agent dan pengembang |
| [design-system/sses-t2-report/MASTER.md](design-system/sses-t2-report/MASTER.md) | Gaya visual yang dipakai aplikasi |
| [docs/prima-skills/README.md](docs/prima-skills/README.md) | Draf skill PRIMA per group asset (bukan bagian aplikasi) |
| [docs/superpowers/](docs/superpowers) | Catatan desain dan rencana per fitur. Ini arsip keputusan pada tanggalnya, bukan gambaran kondisi terkini |

---

## Tab

Urutan sesuai aplikasi (`src/components/App.tsx`), 8 tab per halaman, bisa digeser.

| Tab | Fungsi | Disimpan ke database |
|---|---|---|
| **Kehadiran** | Laporan kehadiran shift personel API T2 dan OM IAS T2, terisi dari jadwal shift, dengan rencana kegiatan dari jadwal PM dan GAC | Status kehadiran ke `jadwal_shift` |
| **Briefing** | Laporan briefing Unit atau MOT, dengan daftar stok sparepart dan foto | Tidak |
| **Storing** | Laporan kegiatan storing beberapa peralatan sekaligus. Foto disalin ke aset Preventive Daily yang cocok | Ya |
| **Checklist** | Status peralatan per lokasi; toggle tersinkron antar perangkat | Ringkasan kelaikan ke `laporan_checklist` |
| **Initial Report** | Laporan awal gangguan, dengan pintasan mitigasi dan dampak sesuai peralatan dan lokasi | Tidak |
| **Perbaikan** | Laporan perbaikan; sumber laporan Avsec/Custom otomatis dari lokasi; bisa mencatat penggantian generator X-Ray | Ya |
| **Kalibrasi** | Laporan PM dan kalibrasi multi-lokasi dengan parameter per peralatan. Foto masuk ke aset Preventive Monthly yang cocok | Ya |
| **Kegiatan** | Laporan kegiatan harian; bisa mencatat pemasangan generator X-Ray | Ya |
| **BA Serah Terima** | Berita acara barang masuk/keluar dengan tanda tangan digital dan PDF A4 portrait | Tidak |
| **Preventive** | Bukti foto Daily/Weekly/Monthly per aset PRIMA dan per group asset | Ya, log foto |
| **Report** | Rekap log per shift, diagram kelaikan, tambah/ubah/hapus log, ekspor PDF A4 landscape dan Excel | Ya |
| **TIP** | Daftar centang unit X-Ray per bulan (*Threat Image Projection*), ekspor gambar | Ya, `master_configs` |
| **Generator** | S/N dan foto generator tiap unit X-Ray, riwayat pemasangan, ekspor PDF/Excel | Ya, isi data awal (wajib login) |
| **Peralatan** | Daftar unit milik API per lokasi, detail, dan riwayat pekerjaan | Hanya membaca |
| **Data** | Panel admin (wajib login): jadwal, sparepart, aset, aset preventive, personel, konfigurasi, storage | Ya |

"Tidak" berarti laporan hanya dibagikan ke WhatsApp. Rincian tiap tab ada di [prd.md](prd.md).

---

## Stack

Versi yang terpasang menurut `package-lock.json`, 27 Des 2026.

| Bagian | Teknologi |
|---|---|
| Framework | React 19.2.5, TanStack Start 1.168.59, TanStack Router 1.170.40, TypeScript 5.9.3 |
| Build | Vite 7.3.6; HTTPS lokal lewat `@vitejs/plugin-basic-ssl` 2.3.0 |
| Tampilan | Tailwind CSS 4.2.2, Lucide React 0.576.0 |
| State | Zustand 5.0.14 |
| Backend | Supabase (PostgreSQL 17, Auth, Realtime, Storage), `@supabase/supabase-js` 2.108.2 |
| Foto dan video | Cloudinary, cadangan Supabase Storage |
| PDF | html2pdf.js 0.14.0, html2canvas 1.4.1 |
| Excel | ExcelJS 4.4.0 (ekspor), SheetJS `xlsx` 0.18.5 (impor) |
| Lain-lain | pdfjs-dist 6.4.299 (baca roster PDF), jsQR 1.4.0 (baca QR), JSZip 3.10.2 (arsip laporan) |
| Tes | Node.js test runner |
| Hosting | Netlify (SSR dan fungsi terjadwal) |

---

## Menjalankan secara lokal

CI memakai Node.js 22.

```bash
npm ci
npm run dev     # https://localhost:3000, juga lewat IP LAN
npm test        # node --test
npm run lint
npm run build
```

Server lokal memakai HTTPS karena Web Share API dan kamera memerlukannya di ponsel.

### Environment variables

Buat `.env` di root project (jangan di-commit):

```env
# Dibaca browser
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_UPLOAD_PRESET=

# Hanya server. Jangan diawali VITE_
CLOUDINARY_CLOUD_NAME=          # kosong: memakai VITE_CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
SUPABASE_URL=                   # kosong: memakai VITE_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=

# Opsional: kartu kredit Netlify di Data › Storage
NETLIFY_API_TOKEN=              # atau NETLIFY_AUTH_TOKEN
NETLIFY_ACCOUNT_SLUG=
```

Variabel server diperlukan oleh tab Preventive, salinan foto Storing/Kalibrasi ke Preventive, dan Data › Storage. Untuk produksi, isi di pengaturan environment variables situs Netlify.

---

## Deployment

`netlify.toml` menjalankan `vite build` dan menerbitkan `dist/client`. Fungsi terjadwal `netlify/functions/purge-trash.mts` berjalan setiap hari pukul 03.17 WIB untuk mengosongkan Sampah laporan yang sudah berumur 7 hari.

`.github/workflows/ci.yml` menjalankan `npm ci`, lint (tidak memblokir), tes, dan build.
