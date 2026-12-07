# Desain: Foto Storing masuk ke Preventive Daily

Status: **usulan, belum diterapkan.** Screenshot mockup: `assets/2026-12-07-storing-preventive-daily/`.

## Maksud

Teknisi yang melakukan Storing di satu lokasi (mis. PSCP E: X-Ray, WTMD, HHMD, Body Scanner) sekaligus memenuhi
bukti foto Preventive Daily aset-aset di lokasi itu, tanpa membuka tab Preventive dan tanpa memotret dua kali.
Tiap foto Storing tercatat sebagai foto Preventive Daily **satu aset tertentu**.

## Fakta yang sudah dicek (7 Des 2026)

Sumber: kode di branch ini dan query baca-saja ke Supabase proyek "SSES T2 Project".

| Fakta | Sumber |
|---|---|
| 170 aset aktif di `prima_assets`; **semua** punya periode `D` (Daily). | `select periods, count(*) from prima_assets where active group by 1` |
| Daily berganti tiap hari pukul 07.00 WIB (hari operasional = sekarang − 7 jam). | `src/lib/utils/preventivePeriod.ts` |
| Server hanya mencatat foto ke periode yang **sedang berjalan**. | `kalibrasiPreventiveSync.ts` (komentar + pengecekan `kalKey !== keys.MONTHLY`) |
| Log Daily 30 Nov–7 Des: jumlah foto = jumlah aset tiap hari (69–168 aset/hari dari 170), artinya praktik saat ini **1 foto per aset per hari**. | `preventive_photo_log` |
| Maks 10 foto per aset per periode. | `MAX_PHOTOS_PER_ASSET` di `preventiveTypes.ts` |
| Storing menyimpan **hanya 1 URL foto per laporan** (kolase atau satu foto); foto aslinya tidak disimpan. 1.384 laporan Storing, 1.163 URL foto. | `TabStoring.tsx` (`finalFilesToShare`), `laporan_operasional` |
| Satu laporan Storing = beberapa jenis peralatan × satu/lebih lokasi, tanpa nomor titik untuk PSCP/SSCP. | `TabStoring.tsx`, 25 laporan terakhir |
| Sudah ada jalur serupa: foto Kalibrasi → Preventive **Monthly** lewat `matchKalibrasiToPreventive` + `usePreventiveStore.upload`. | commit `40791ba`, `kalibrasiPreventiveSync.ts` |
| `preventive_photo_log` tidak punya kolom asal foto (kolom: period, equipment_number, period_key, public_id, secure_url, cloudinary_version, uploaded_at, photo_index). | `information_schema.columns` |

### Uji coba kering pencocokan (dijalankan, bukan perkiraan)

`matchKalibrasiToPreventive` yang sudah ada dijalankan terhadap 35 kombinasi peralatan+lokasi Storing yang benar-benar
tercatat sejak 23 Nov 2026 dan 170 aset aktif (skrip di scratchpad sesi, tidak di-commit). Hasil:

- **168 dari 170** aset Daily tercakup. Dua yang tidak: *WTMD Transfer Desk E* dan *HHMD Transfer Desk 2E* — karena
  tidak ada laporan Storing di Transfer Desk E pada rentang itu (bukan karena gagal cocok).
- Yang tidak cocok hanya jenis yang memang tidak ada di Preventive: ATRS, Extension Conveyor, Mirroring X-Ray.
- Contoh: "X-Ray, WTMD, Body Scanner, HHMD @ PSCP E" → 15 aset; "Access Control @ Aviobridge D" → 7 aset.

Batasan uji ini: log Storing tidak menyimpan nomor titik per lokasi (mis. HBSCP `1.1-1.6`, Rampout `2,4,6`), jadi uji
memakai "semua titik". Ekspansi rentang nomor harus diuji ulang di implementasi (lihat Task 1 plan).

## Masalah inti

Preventive dicatat **per aset**, Storing dicatat **per lokasi**. Foto Storing saat ini tidak punya informasi "ini
foto aset yang mana". Jadi syarat "tiap foto Storing masuk ke Preventive Daily" butuh satu hal baru: **tiap foto
harus bertanda satu aset.**

## Pendekatan yang dipertimbangkan

| | Pendekatan | Untung | Rugi |
|---|---|---|---|
| **A (usulan)** | **Kamera per aset di tab Storing.** Setelah peralatan+lokasi dipilih, muncul panel daftar aset Daily di lokasi itu. Foto diambil per baris aset, langsung diunggah ke Preventive Daily aset itu, dan otomatis ikut ke daftar foto Storing (kolase WA). Ada tombol "Foto berurutan" yang membuka kamera untuk aset berikutnya yang belum berfoto. | Tanda aset melekat sejak foto diambil (tidak ada langkah menandai). Status sama persis dengan tab Preventive (pakai store yang sama). Bila sinyal putus, Retry per aset. | Panel baru cukup besar di layar HP (PSCP Umrah = 23 aset). |
| B | Foto bebas lalu ditandai. Teknisi memotret seperti sekarang; tiap foto diberi tanda aset lewat lembar pilihan. | Alur foto lama tidak berubah. | Satu ketukan + satu pilihan ekstra per foto; mudah lupa menandai. |
| C | Semua foto dikirim ke semua aset yang cocok (cara Kalibrasi → Monthly). | Paling sedikit kode (reuse penuh). | **Ditolak:** foto X-Ray tercatat sebagai bukti HHMD; PSCP E 15 aset × N foto unggahan; cepat mentok batas 10 foto/aset. |

**Usulan: A sebagai jalur utama, B sebagai jalur cadangan** untuk foto yang ditambah lewat tombol "Tambah foto" biasa
(foto itu memunculkan lembar "Foto ini untuk aset mana?" — layar 3).

## Desain (pendekatan A + B)

Layar ada di `assets/2026-12-07-storing-preventive-daily/`:

1. `1-panel-preventive-daily.png` — panel hijau "Preventive Daily · {hari operasional}" di bawah pilihan Lokasi:
   progres `n/total`, tombol "Foto berurutan", grup per tipe aset (X-Ray Kabin, WTMD, HHMD, Body Scanner), baris
   aset dengan status *Tersimpan / Mengunggah / Gagal + Retry / Belum* dan tombol kamera 44 px.
2. `2-foto-storing-kolase.png` — daftar foto Storing: tiap thumbnail berlabel aset; foto tanpa label diberi bingkai
   kuning "Pilih aset". Foto yang sudah diunggah hari ini dari tab Preventive bisa dicentang "Pakai di kolase".
   Ringkasan di bawah tombol WA: "Preventive Daily: 5 tersimpan · 1 belum ditandai".
3. `3-pilih-aset-per-foto.png` — lembar pilih aset: hanya aset dari peralatan+lokasi yang dicentang; aset yang belum
   berfoto hari ini di atas; aset yang sudah berfoto bisa ditambah foto ke-2 (maks 10).
4. `4-periode-dan-tab-preventive.png` — (A) peringatan bila tanggal/jam Storing berada di periode Daily yang sudah
   tutup; (B) label "via Storing 10:44" di tab Preventive (**Fase 2**, butuh kolom baru); (C) daftar peralatan yang
   tidak ada di Preventive.

### Aturan perilaku

- **Unggah saat foto diambil**, bukan saat "Share Storing ke WA". Alasan: tombol WA wajib memanggil `navigator.share`
  seketika (aturan `agent.md` 2.7); unggahan Preventive tidak boleh menahannya. Akibatnya: foto tetap tercatat di
  Preventive walau laporan Storing tidak jadi dikirim. Ini dianggap benar karena foto itu memang bukti aset hari itu.
- **Satu jalur unggah**: `usePreventiveStore.upload('DAILY', asset, file)` — kompresi ketat, tiket server,
  Cloudinary, konfirmasi, EXIF warning, Retry. Tidak ada jalur unggah Preventive kedua.
- **Kolase WA tetap seperti sekarang** (`processPhotosToCollage`/`LiveCollagePreview`), sumber fotonya = foto per aset
  + foto bebas.
- **Periode**: panel selalu menampilkan hari operasional dari jam server (`keys.DAILY`). Bila tanggal+pukul selesai
  Storing ada di periode Daily lain, tampil peringatan (layar 4A); foto tetap diunggah ke periode berjalan.
- **Aset di gudang** dan aset yang tidak terjadwal Daily tidak ditampilkan (`countedAssetsForPeriod`).
- **Pencocokan**: reuse `matchKalibrasiToPreventive` (normalisasi "PSCP 2E" = "PSCP E", alias Lift/Ruang Monitoring,
  Belt 15/16, Redline). Pembungkus baru mengubah form Storing menjadi entri dan mengembangkan nomor rentang
  (`1.1-1.6`, `2,4,6`, `1-7`, `11-14`).

## Bukan bagian dari pekerjaan ini

- Weekly/Monthly dari Storing.
- Mengubah format pesan WA Storing (`generateWA_Storing`).
- Menyimpan foto asli Storing di `laporan_operasional` (tetap 1 URL kolase).

## Keputusan yang masih milik pengguna

1. **Foto tanpa tanda aset**: boleh dikirim "Hanya untuk WA" (usulan, seperti mockup), atau tombol WA diblokir sampai
   semua foto bertanda?
2. **Fase 2 label "via Storing"** di tab Preventive: perlu? Butuh migrasi kolom `source` di `preventive_photo_log` dan
   `preventive_group_photo_log` serta perubahan server function konfirmasi.
3. **Aset group** (Access Control punya foto per group asset, commit `480a860`): foto Storing Access Control masuk ke
   aset per pintu (usulan) atau ke foto group?
