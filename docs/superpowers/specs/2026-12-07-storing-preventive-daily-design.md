# Desain: Foto Storing masuk ke Preventive Daily

Status: **diterapkan 7 Des 2026 (PR #5).** Sejak 27 Des 2026 Storing tidak lagi mengirim foto group; bagian itu digantikan
[2026-12-27-storing-foto-per-aset-design.md](2026-12-27-storing-foto-per-aset-design.md). Screenshot mockup: `assets/2026-12-07-storing-preventive-daily/`.

## Revisi v3 (keputusan pengguna, 7 Des 2026) — melengkapi v2

Keputusan pengguna:
1. **Opsi A**: dibuat group per tempat untuk peralatan non-Access Control. QR group dibuat pengguna nanti.
2. **Foto group menjadikan tiap aset anggotanya "Tersimpan".**

Screenshot: `v3-1-tab-data-group-per-tempat.png`, `v3-2-tersimpan-lewat-foto-group.png`, `v3-3-storing-dan-dampak-prima.png`.

### Fakta tambahan yang dicek

| Fakta | Sumber |
|---|---|
| Pengelola group di tab Data menyembunyikan peralatan tempat dari daftar anggota (`.filter((a) => !isPlaceAssetType(a.assetType))`). | `PreventiveGroupManager.tsx` baris 301 |
| Status aset saat ini hanya dari foto aset itu sendiri (`deriveStatus(locals[k], saved[k], key)`). | `usePreventiveStore.ts` baris 50–54, `preventiveStatus.ts` baris 52–61 |
| **8 skill PRIMA/Optima** (5 Daily: daily-submit, daily-start, daily-start-submit, daily-start-tanpa-login, evidence-t2; 3 Weekly: weekly-start, weekly-start-submit, weekly-submit) menyebut `preventive_photo_log`; 0 skill menyebut `preventive_group`. Isi `prima-preventive-daily-evidence-t2` dibaca: memilih aset dari `preventive_photo_log` dan mengambil evidence dari file `DAILY/{TIPE}/{ESE…}_{YYYYMMDD}.jpg`. 7 skill lain hanya dicek lewat grep (belum dibaca isinya). | `~/.claude/skills/synced/*/SKILL.md` (grep) |
| Jumlah anggota bila group dibentuk per tempat sesuai PRIMA: PSCP E 16 (termasuk ETD), PSCP D 16, SSCP F 4. | `prima_assets` (nama aset) |

### Perubahan desain v3

1. **Group untuk peralatan tempat.** Pengelola group di tab Data juga menampilkan X-Ray, WTMD, HHMD, ETD, Body Scanner. Group baru dibuat lewat tab Data (bukan migrasi data otomatis), lalu QR diunggah pengguna. Tanpa QR, slot foto group nonaktif dan Storing melewati group itu dengan pesan (server memang menolak).
2. **Tampilan tab Preventive.** Untuk group yang anggotanya peralatan tempat: kartu tetap berbentuk kartu tempat (urut per line seperti sekarang), ditambah baris "Foto group" di atas. *Ini keputusan saya* agar urutan per line tidak hilang; pengguna bisa mengoreksi.
3. **Status "Tersimpan lewat foto group".** Aset tanpa foto sendiri dianggap tersimpan bila group-nya punya foto pada periode berjalan. Ditampilkan beda tipis ("lewat foto group") agar terlihat sumbernya. Foto sendiri selalu didahulukan. Foto group dihapus → status kembali dihitung ulang.
4. **Semua anggota group ikut Tersimpan**, termasuk peralatan yang tidak dicentang di form Storing (mis. ETD di PSCP E). Ini akibat langsung keputusan no. 2.
5. Aturan v2 lain tetap: kolase seperti sekarang, unggah di latar belakang setelah share, periode tutup → tidak dikirim.

### Keputusan v3 yang masih milik pengguna

**Dampak ke pengisian PRIMA/Optima.** Aset "Tersimpan lewat foto group" tidak punya baris di `preventive_photo_log` maupun file per aset, sehingga skill PRIMA yang ada akan menganggapnya **belum upload** dan tidak mengerjakannya. Pilihan:
- **P1. Ubah skill PRIMA** (di luar repo ini): aset tanpa foto sendiri tetapi group-nya punya foto hari itu → dikerjakan dengan evidence foto group (`preventive_group_photo_log.secure_url`). Satu unggahan per Storing. Usulan saya.
- **P2. Salin foto group ke tiap aset** saat diunggah (server menulis berkas `{ESE…}_{tanggal}` + baris log per aset). Skill PRIMA tidak berubah, tetapi PSCP E = 16 berkas tambahan di Cloudinary per Storing, dan perlu server function baru.
- **P3. Biarkan**: status di aplikasi saja; pengisian Optima untuk aset itu tetap manual.

## Revisi v2 (arahan pengguna, 7 Des 2026) — menggantikan desain v1 di bawah

Arahan: *foto memakai kolase seperti yang sudah ada; kolase itu masuk ke **foto group asset** Preventive Daily.*
Desain v1 (kamera per aset) tidak dipakai; disimpan di bawah sebagai catatan.

### Fakta yang dicek untuk v2

| Fakta | Sumber |
|---|---|
| Hanya ada **4 group asset**, semuanya Access Control: TERMINAL D (17 aset), TERMINAL E (17), TERMINAL F (24), BREAKDOWN & LIFT (11). Total 69 = seluruh aset Access Control. | `preventive_groups` + `prima_assets.group_id` |
| Keempat group sudah punya QR (`qr_public_id` terisi), jadi slot foto group aktif. Server menolak foto group tanpa QR. | `preventive_groups`; `preventiveGroup.server.ts` baris 42 |
| Peralatan tempat (X-Ray Kabin/Bagasi, WTMD, HHMD, ETD, Body Scanner) **sengaja tidak bisa masuk group**: `isGroupedAsset` mengembalikan false untuk tipe ini. | `preventiveGrouping.ts` baris 195–196 |
| Foto group **tidak dihitung** di angka tersimpan/total aset; aset di dalam group tetap "Belum". | komentar `GroupPhotoSection`, `PreventiveGroupCard.tsx` |
| Maks 10 foto per group per periode (constraint DB + server). | migrasi `20261207130000_preventive_groups.sql` baris 61; `preventiveGroup.server.ts` baris 70 |
| `preventive_group_photo_log` masih kosong (fitur foto group belum pernah dipakai). | query `count(*)` |
| Storing Access Control 23 Nov–7 Des: 0–18 laporan/hari. Per group per tanggal form paling banyak 7 (TERMINAL F) → di bawah batas 10. Catatan: dihitung per tanggal form, bukan per hari operasional 07.00–07.00, jadi angka ini perkiraan. | `laporan_operasional`, pencocokan teks lokasi |
| Storing non-Access Control (PSCP/SSCP/HBSCP/Transfer Desk/Belt/Redline) ±8–21 laporan/hari — **tidak punya group tujuan**. | `laporan_operasional` |

### Alur v2

1. Form Storing tidak berubah. Kolase dibuat seperti sekarang (`autoCollageFile` / `processPhotosToCollage`; satu foto = foto itu sendiri; video tidak ikut).
2. Di bawah kolase muncul kotak "Kolase ini juga masuk Preventive Daily" yang menyebut group tujuan dan nomor foto berikutnya (layar `v2-1`).
3. Saat "Share Storing ke WA": `navigator.share` tetap seketika; di latar belakang (bersama unggah Cloudinary yang sudah ada) kolase diunggah sebagai foto group lewat `usePreventiveStore.upload('DAILY', <baris semu GRP:{id}>, kolase)` — jalur, nama file, batas 10, Retry sama dengan foto group dari tab Preventive.
4. Satu laporan bisa menyentuh 2 group (mis. Aviobridge D + Lift D → TERMINAL D dan BREAKDOWN & LIFT) → kolase diunggah ke keduanya.
5. Group ditentukan dari aset yang cocok (pencocok yang sudah ada) → `group_id` aset tersebut. Pemetaan nyata: Aviobridge/BL/Rampout D → TERMINAL D; …E → TERMINAL E; …F dan Arrival F → TERMINAL F; Breakdown, Lift, Lift Difable, Ruang Monitoring E1, HBSCP Umrah → BREAKDOWN & LIFT.
6. Bila tanggal+pukul selesai Storing ada di periode Daily yang sudah tutup, kolase **tidak** dikirim dan muncul pesan (sama seperti Kalibrasi → Monthly).
7. Hasil diberitahukan lewat maskot (`sayPet`), dan terlihat di tab Preventive pada baris "Foto group …" (layar `v2-2`).

### Keputusan v2 yang masih milik pengguna

1. **Storing non-Access Control** (layar `v2-3`):
   - A. Buat group per tempat (PSCP D/E/F/Umrah, SSCP E/F, Transfer Desk D/E, HBSCP, HBSCP Umrah, Breakdown Umrah, Red Lane, Arrival F). Butuh QR per group dan mengubah aturan `isGroupedAsset`; tampilan tab Preventive untuk peralatan tempat ikut berubah.
   - B. Kolase dikirim ke tiap aset yang cocok (PSCP E = 15 unggahan), seperti mode "1 foto → beberapa" yang sudah ada. Aset langsung terhitung Tersimpan.
   - C. Tidak dikirim; hanya Storing Access Control.
2. **Foto group tidak menandai aset sebagai Tersimpan.** Bila Storing seharusnya juga menuntaskan Daily tiap pintu, itu perubahan aturan perhitungan (bukan hanya Storing).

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
