# System Architecture Document
## SSES T2 Generator Laporan Operasional

> Menggambarkan kode di branch `main` per 27 Des 2026.

---

## 1. Ikhtisar

Aplikasi satu halaman (*mobile-first*) dengan React 19 dan TanStack Start di Vite, di-hosting di Netlify. Hampir semua kerja terjadi di peramban, yang berbicara langsung dengan Supabase memakai kunci anon. Pekerjaan yang membutuhkan rahasia (tanda tangan unggah Cloudinary, service-role Supabase, API Netlify) berjalan di *server function*.

```mermaid
graph TD
    User([Peramban ponsel]) --> UI[React 19: App.tsx, 15 tab, maskot]
    UI --> Store[6 store Zustand]
    UI --> Svc[src/lib/services]
    UI --> Msg[Pembuat pesan WA]
    Msg --> Share[shareService + shareFlow<br/>Web Share API]
    Share --> WA([WhatsApp])

    Store --> SB[(Supabase<br/>Postgres, Auth, Realtime)]
    Svc --> SB
    Svc -->|unsigned preset| CL[(Cloudinary)]
    Svc -.->|cadangan| SBS[(Supabase Storage<br/>dokumentasi)]

    Svc --> Fn[Server function<br/>src/lib/server]
    Fn -->|tanda tangan, verifikasi, hapus| CL
    Fn -->|service role| SB
    Fn --> NAPI[API Netlify]
    Cron[Fungsi terjadwal<br/>purge-trash.mts] --> CL
    Cron --> SB
```

---

## 2. Stack

Daftar pustaka dan versi ada di [README.md](README.md#stack). Yang perlu diketahui:

* Semua tab diimpor statis di `App.tsx`. Yang dimuat saat dibutuhkan hanya pustaka besar (html2pdf.js, ExcelJS, JSZip, pdfjs-dist). Server function ikut berkas utama lewat impor statis di `App.tsx`: berkas terpisah berganti nama tiap deploy, sehingga halaman yang masih terbuka mendapat 404.
* Kolase, teks di atas foto, dan tanda tangan memakai Canvas 2D bawaan peramban, tanpa pustaka canvas.
* `xlsx` (SheetJS) hanya untuk **membaca** Excel; ekspor Excel memakai ExcelJS.

---

## 3. Struktur Kode

```
src/
├── components/
│   ├── App.tsx                 # Header, navigasi 15 tab (8 per halaman), bar kiriman WA, maskot
│   ├── features/
│   │   ├── Tab*.tsx            # Satu berkas per tab
│   │   ├── AntigravityPet.tsx  # Maskot
│   │   ├── AssetManager, AssetMasterLokasi, AssetMasterPeralatan,
│   │   │   UnitPeralatanManager, SparepartManager, ChecklistDataEditor,
│   │   │   CloudinarySettingsPanel
│   │   ├── ScheduleUploader, PmScheduleUploader, GacScheduleUploader, RosterPenugasanUploader
│   │   ├── ba-serah-terima/    # Dokumen cetak BA
│   │   ├── checklist-editor/   # Bagian Checklist Config
│   │   ├── generator/          # Kartu unit, modal, tabel PDF
│   │   ├── kalibrasi/          # Lampiran, parameter, pratinjau Preventive
│   │   ├── peralatan/          # Detail unit dan riwayat
│   │   ├── personel/           # Kelola personel
│   │   ├── preventive/         # Baris aset, group, hapus foto, unggah massal
│   │   ├── preventive-assets/  # Kelola aset PRIMA dan group di tab Data
│   │   ├── shift-report/       # Diagram kelaikan, dokumen cetak, modal log
│   │   ├── storage-manager/    # Pemakaian penyimpanan dan Sampah
│   │   ├── storing/            # Pratinjau Preventive
│   │   ├── tip-config/         # Unit yang tampil di TIP
│   │   └── unit-form/          # Foto, S/N, dan generator di form unit
│   └── shared/                 # PhotoUploader, LiveCollagePreview, PhotoTextEditorModal, PhotoLightbox,
│                               # SignaturePad, LokasiRowsField, GantiGeneratorSection, PendingShareBar,
│                               # FieldError, MonitorSearchIcon
├── lib/
│   ├── data/                   # Nilai bawaan, konstanta, tipe Preventive, kalimat maskot
│   ├── hooks/                  # Hook bersama
│   ├── server/                 # Server function (*.functions.ts) dan logikanya (*.server.ts)
│   ├── services/               # Supabase, Cloudinary, PDF, Excel, share, Preventive, storage
│   ├── utils/                  # Fungsi murni yang diuji: pesan WA, lokasi, shift, periode, ekspor
│   └── supabaseClient.ts
├── store/                      # Store Zustand
├── routes/                     # __root.tsx dan index.tsx
└── styles.css                  # Tailwind v4, aturan cetak umum, animasi maskot
netlify/functions/purge-trash.mts
supabase/migrations/            # Sebagian migrasi, lihat database.md
tests/                          # *.test.mjs, dijalankan node --test
```

Berkas `*.server.ts` menerima `fetch` dan `env` dari luar agar bisa diuji tanpa jaringan.

---

## 4. State (Zustand)

| Store | Isi |
|---|---|
| `useAppStore` | Tab aktif, pesan maskot (`sayPet`), antrean dan status share WhatsApp, pencarian unit yang dibuka dari tab Peralatan |
| `useAuthStore` | Pengguna Supabase Auth dan status login |
| `useMasterDataStore` | Personel, lokasi, penempatan, unit, jenis, sparepart, checklist, konfigurasi TIP dan PM. Dimuat dari Supabase saat aplikasi dibuka |
| `useGeneratorStore` | Generator aktif dan riwayatnya |
| `useLaporanRiwayatStore` | Log laporan untuk riwayat unit |
| `usePreventiveStore` | Aset, group, periode berjalan, foto tersimpan, serta antrean dan kegagalan unggah |

`useMasterDataStore` tidak menyimpan cache ke `localStorage`. Bila Supabase tidak merespons, yang tersisa hanya nilai bawaan `src/lib/data/masterData.ts`.

`sayPet(pesan, nada)` adalah satu-satunya jalur pesan maskot. Nada: `info`, `success`, `warning`, `error`, `cheer`. Pesan `error` menetap sampai ditutup.

---

## 5. Layanan

### 5.1. Log operasional (`operationalReportService.ts`)

* **Jam dinas**: PS 08.00–20.00, M 20.00–08.00 WIB.
* **Tanggal dan shift awal formulir**: 00.00–09.59 = kemarin, M; 10.00–21.59 = hari ini, PS; 22.00–23.59 = hari ini, M.
* **Shift tempat log ditampilkan** (`shiftAssignment.ts`): mengikuti pukul mulai. Bila selesai lebih dari 7 jam setelah akhir shift itu, log masuk shift berikutnya.
* **Pukul tidak boleh melebihi waktu saat ini** (`timeRange.ts`): yang dibandingkan adalah tanggal + pukul, keduanya waktu lokal (jangan `toISOString()`, itu UTC). Mulai ≥ 20.00 dengan selesai < 08.00 berarti selesai pada hari berikutnya.
* **Simpan ganda**: log identik dalam 10 detik diabaikan.
* **Kelaikan**: data Checklist dan hasil edit manual disimpan di tabel berbeda; edit manual menang. Lihat [database.md](database.md#33-laporan).

### 5.2. Foto dan video laporan (`cloudinaryService.ts`)

1. Foto dikompres: JPEG, maksimal 1280 px, kualitas 0,8.
2. Diunggah langsung dari peramban ke Cloudinary dengan *unsigned preset*, ke `SSES_T2_Dokumentasi/{Kalibrasi|Storing|Perbaikan|Kegiatan|Generator|Unit}` dengan nama `{Kategori}_YYYY-MM-DD_HHmmss`. Video diunggah bertahap per 20 MB.
3. Bila Cloudinary gagal, berkas masuk bucket Supabase `dokumentasi` dan maskot memberi tahu.
4. Hanya URL yang disimpan ke database.

Konfigurasi Cloudinary dibaca dari `master_configs` (`cloudinary_config`), lalu `localStorage`, lalu environment variable.

### 5.3. Foto Preventive

Alurnya terpisah dan **tanpa cadangan**, karena foto harus berada di folder dan nama berkas yang ditentukan server.

```
Peramban: kompres ──► tiket bertanda tangan (server) ──► unggah ke Cloudinary
        ──► konfirmasi (server): cek format, ukuran, usia ──► RPC record_preventive_photo
```

* Lokasi berkas: `PRIMA/PREVENTIVE/MAINTENANCE/{PERIODE}/{JENIS}/{EquipmentNumber}_{YYYYMMDD}`. Foto kedua dan seterusnya memakai nomor tambahan yang dipilih server.
* Paling banyak 10 foto per aset per periode; dua foto diproses serentak di perangkat.
* **Storing → Daily**: peramban mengunggah satu foto arsip per peralatan, server menyalinnya ke tiap aset (maksimal 6 aset per permintaan, foto sumber paling lama 6 jam). Aset yang sudah berfoto mendapat foto tambahan di nomor kosong berikutnya (paling banyak 10); foto yang sama persis (ETag Cloudinary sama) tidak digandakan.
* **Kalibrasi → Monthly**: foto diunggah sekali ke arsip, lalu server menyalinnya ke aset yang cocok. Permintaan yang terputus (mis. saat berpindah ke WhatsApp) diulang sampai 3 kali setelah halaman terlihat lagi; foto tanpa arsip Cloudinary diunggah lewat jalur Preventive biasa.

### 5.4. Share WhatsApp (`shareService.ts`, `shareFlow.ts`)

* `navigator.share` dipanggil **seketika** saat tombol ditekan. Unggah dan simpan database berjalan sesudahnya. Pengecualian: Kehadiran menyimpan jadwal dulu, serta BA dan Report membuat PDF dulu.
* Video memakai salinan MP4 dari Cloudinary bila sudah siap; bila belum, berkas asli.
* Antrean dan tombol kirim ulang dipasang sebelum share dipanggil, karena di iOS promise share bisa tidak pernah selesai.
* Tanpa Web Share API: teks disalin, `wa.me` dibuka, berkas diunduh.

### 5.5. Pesan WhatsApp

| Laporan | Lokasi |
|---|---|
| Storing, Checklist, Kalibrasi, Initial Report, BA Serah Terima, Report | `src/lib/utils/waGenerator.ts` |
| Kehadiran, Briefing, Kegiatan, Perbaikan | `kehadiranMessage.ts`, `briefingMessage.ts`, `kegiatanMessage.ts`, `perbaikanMessage.ts`, diekspor ulang oleh `waGenerator.ts` |

### 5.6. PDF, cetak, dan Excel

* PDF selalu lewat `generatePdfBlob` (`pdfService.ts`), yang mengubah warna `oklch` Tailwind v4 menjadi `rgb` karena html2canvas 1.4.1 tidak mengenalinya.
* Orientasi diatur di tiap tab, tidak di `styles.css`: Report A4 landscape (margin 5 mm), BA A4 portrait (12 mm × 15 mm).
* Tabel dan diagram kelaikan berada di lembar terakhir (`.serviceability-page-sheet`).
* Diagram kelaikan pada PDF dan Excel memakai gaya yang sama dari `SERVICEABILITY_STYLE`.

---

## 6. Server Function

| Berkas | Fungsi | Login |
|---|---|---|
| `preventive.functions.ts` | Tiket dan konfirmasi unggah aset dan group, salin foto arsip Storing/Kalibrasi, daftar QR | Tidak |
| `preventive.functions.ts` | Hapus foto aset dan group, tiket unggah QR | Ya |
| `storageAdmin.functions.ts` | Pemakaian Cloudinary, kredit Netlify, kosongkan Sampah yang jatuh tempo | Ya |

`netlify/functions/purge-trash.mts` berjalan `17 20 * * *` UTC (03.17 WIB).

---

## 7. Keamanan

1. **Rahasia** (`CLOUDINARY_API_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, token Netlify) hanya dibaca `src/lib/server/` dan fungsi Netlify. Jangan diberi awalan `VITE_`, karena variabel `VITE_` ikut terkirim ke peramban.
2. **Kunci anon bersifat publik**, jadi batas akses sebenarnya adalah RLS dan hak eksekusi fungsi di database. Menyembunyikan tombol di UI bukan pengamanan.
3. **Skrip pihak ketiga**: tab TIP memuat html-to-image 1.11.11 dari cdnjs saat ekspor gambar.
4. **Dependensi**: periksa dengan `npm audit --omit=dev`. Pada 27 Des 2026 perintah itu melaporkan 15 kerentanan (6 critical, 7 high, 2 moderate). Sebagian besar punya versi perbaikan yang belum dipasang.
   * **`xlsx` 0.18.5** membawa dua advisory `high` ([GHSA-4r6h-8v6p-xvw6](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6), [GHSA-5pgg-2g8v-p4x9](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9)) tanpa perbaikan di npm. Risikonya diterima: Excel hanya dibaca di peramban, dan pengunggahnya (jadwal shift, PM, GAC, roster) hanya ada di tab Data yang wajib login. Alternatifnya rilis resmi dari CDN SheetJS.

---

## 8. Pengujian dan CI

* `npm test` menjalankan `tests/*.test.mjs`: fungsi murni, logika server dengan `fetch` palsu, dan pemeriksaan teks sumber.
* CI (`.github/workflows/ci.yml`, Node.js 22) menjalankan lint, tes, dan build. Lint tidak memblokir.
* Tidak ada tes otomatis yang menjalankan peramban, sehingga share WhatsApp, kamera, dan hasil cetak harus dicoba di perangkat.
