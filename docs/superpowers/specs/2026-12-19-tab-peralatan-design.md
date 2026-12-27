# Desain: Tab Peralatan (daftar peralatan milik API per lokasi, detail, dan riwayat)

Status: **diimplementasikan 20 Des 2026.** Isi di bawah adalah catatan desain tertanggal 19 Des 2026.

Permintaan pengguna: tab Peralatan berisi daftar peralatan milik API, dibagi per lokasi. Ketuk peralatan → muncul detail semua informasinya. Geser (slide) di detail → daftar riwayat perbaikan, kegiatan, dan kalibrasi peralatan itu.

Screenshot mockup: `assets/2026-12-19-tab-peralatan/` (sumber HTML: `mockup-src/gen.mjs`, dirender Playwright 390 px, skala 2). Di mockup, **unit, S/N, lokasi, jumlah, dan isi riwayat adalah data asli** Supabase per 19 Des 2026. **Gambar foto unit di layar 8–9 adalah contoh** (belum ada unit yang punya foto). Contoh unit: X-Ray Rapiscan 620DV, PSCP F 1, S/N 6154318.

| No | Layar |
|---|---|
| 1 | Daftar per lokasi (PSCP F dibuka: titik → unit, jumlah riwayat per jenis) |
| 2 | Detail, halaman **Info** (semua kolom unit, generator, unit lain di titik yang sama) |
| 3 | Sedang digeser dari Info ke Riwayat |
| 4 | Halaman **Riwayat** (linimasa per bulan, filter Semua/Perbaikan/Kegiatan/Kalibrasi) |
| 5 | Satu Perbaikan dibuka (kerusakan, tindak lanjut, teknisi, foto, generator yang dipasang) |
| 6 | Filter Kalibrasi + tabel parameter X-Ray dari catatan kalibrasi |
| 7 | Desain sistem (tabel, alur data, berkas) |
| 8 | Data › Unit Peralatan: field baru **Foto Unit** + foto di kartu daftar unit |
| 9 | Detail Info setelah foto unit diisi |

---

## 1. Fakta yang dicek

| Fakta | Sumber |
|---|---|
| Kolom `unit_peralatan`: id, id_tipe, serial_number, no_sertifikasi, tahun_instalasi (integer), milik, status, catatan, foto_url, created_at, updated_at, ampere, kode_sumber. | `information_schema.columns` |
| Kolom `penempatan_peralatan`: id, id_tipe, id_lokasi, id_titik, is_active, created_at, id_unit. `lokasi`: id, nama. `titik_lokasi`: id, id_lokasi, nomor. `tipe_peralatan`: id, id_jenis, nama, varian. `jenis_peralatan`: id, nama, tampil_di_kalibrasi. | sama |
| Kolom `laporan_operasional`: id, tanggal, shift, jenis, waktu, **lokasi (teks)**, **peralatan (teks)**, kategori_maintenance, uraian, tindak_lanjut, status, teknisi, foto_urls, created_at. **Tidak ada kolom yang menunjuk ke unit.** | sama |
| Unit: 129 milik `API`, 6 milik `Bea Cukai`. Tidak ada nilai milik kosong. | query `unit_peralatan` |
| Penempatan aktif unit milik API: **128**, di **19 lokasi**. 1 unit API (Extension Conveyor, tanpa S/N) tidak punya penempatan aktif. | query `penempatan_peralatan` ⨝ `unit_peralatan` |
| Per jenis (128): X-Ray 42, HHMD 26, WTMD 21, Extension Conveyor 12, Access Control 11, Body Scanner 8, ETD 6, Mirroring X-Ray 1, ATRS 1. | query yang sama |
| Per lokasi: Arrival F 3, Arrival Hall F 1, Breakdown Umrah 2, HBSCP 15, HBSCP Umrah 2, PSCP D 24, PSCP E 16, PSCP F 16, PSCP Umrah 23, Redline Arrival F 1, Redline Arrival Umrah 1, Ruang Monitoring Custom 1, Ruang Monitoring E1 4, SSCP E 4, SSCP F 4, Transfer Desk D 2, Transfer Desk E 2, Workshop SSES T2 1, X-Ray Conveyor Belt 6. | query yang sama |
| 25 dari 128 unit API terpasang tidak punya S/N. **0 dari 135 unit** punya `foto_url`. Nilai `status` yang ada: `operasi`, `standby`. | query |
| **68 penempatan aktif Access Control tidak punya `id_unit`** (BL D/E/F, Aviobridge D/E/F, Rampout D/E/F, Lift, Breakdown, Server Access, dll.). Karena tidak ada baris unit, kepemilikannya **tidak tercatat**. | query |
| Jumlah laporan: Storing 1737, Perbaikan 493, Kalibrasi 157, Kegiatan 139 (22 Sep – 19 Des 2026). | query `laporan_operasional` |
| Isi `lokasi` laporan berbentuk "Lokasi Titik" (mis. `PSCP F 1`, `HBSCP 2.5`), tetapi ada variasi: `PSCP F No.1`, `PSCP E No.2`, `HBS 2.4`, lokasi tanpa titik (`PSCP D`), dan teks bebas (`Belt 15 & Belt 16`, `Terminal 2`). | query |
| Isi `peralatan`: Perbaikan = nama tipe (`X-Ray Rapiscan 620DV`); Kalibrasi = daftar jenis (`X-Ray, WTMD, HHMD`); Kegiatan = jenis/tipe atau teks bebas (Kegiatan: Peralatan opsional, Lokasi teks bebas, sudah tercatat di desain Tab Generator v3). | query; `2026-12-10-tab-generator-design.md` |
| Hasil pencocokan teks (lokasi = "lokasi titik" setelah "No." dihapus, peralatan = tipe/jenis; Kalibrasi: tiap jenis di daftar): **Perbaikan** 363/493 tepat 1 unit, 60 hanya cocok titik Access Control tanpa data unit, 70 tidak cocok. **Kalibrasi** 67 → 1 unit, 61 → lebih dari 1 unit (karena 1 kalibrasi mencakup beberapa jenis), 29 tidak cocok. **Kegiatan** 11 → 1 unit, 5 Access Control tanpa data unit, 123 tidak cocok. | query, 19 Des 2026 |
| Catatan kalibrasi X-Ray menyimpan parameter sebagai teks di `uraian`, mis. `- kV Vertikal/Horizontal : 160,8 kV / 170,6 kV`, `- mA …`, `- Ontime …`. Tidak ada kolom terstruktur. | query |
| Riwayat contoh (PSCP F 1, X-Ray): 13 Perbaikan (10 tertulis `PSCP F 1`, 3 tertulis `PSCP F No.1`), 3 Kalibrasi, 0 Kegiatan. Dua pasang laporan pada tanggal & jam yang sama berisi uraian yang sama/mirip (25 Sep 2026, 6 Nov 2026). | query |
| Generator unit contoh: Horizontal `SA13-16-09`, dipasang 13 Des 2026 dari Perbaikan; Vertikal belum tercatat. `generator_unit.id_laporan` sudah ada. | `generator_unit` |
| Geser di `App.tsx` (`onTouchStart/Move/End`) hanya terpasang pada baris tab (navigasi halaman 1/2), bukan pada isi tab. Jadi geser di panel detail tidak bentrok dengan geser halaman tab. | `App.tsx` baris 189–215, 365–369 |
| Tab bar: 8 tab per halaman; halaman 2 saat ini berisi 6 tab (BA Serah Terima, Preventive, Report, TIP, Generator, Data). Tab ke-7 muat tanpa halaman baru. | `App.tsx` baris 37–139, 372–395 |
| Saat ini **tab Data belum bisa menyimpan foto unit**: form Data › Unit Peralatan (`UnitPeralatanManager.tsx` baris 150–159) dan edit unit di Manajemen Aset (`AssetManager.tsx` baris 314–322) tidak mengirim `foto_url`. Tidak ada kode lain yang menulis `unit_peralatan.foto_url`. | grep `foto_url` di `src/` |
| Unggah foto yang sudah ada: `uploadPhotoToCloudinary(file, undefined, { category })` → folder `SSES_T2_Dokumentasi/{category}`; kategori yang diizinkan hanya `Kalibrasi, Storing, Perbaikan, Kegiatan, Generator`; cadangan Supabase Storage bila Cloudinary gagal. | `cloudinaryService.ts` baris 416–431, `documentationPhoto.ts` baris 7 |
| `useMasterDataStore` sudah memuat `penempatan_peralatan` beserta `unit_peralatan (id, serial_number, milik, status, no_sertifikasi, tahun_instalasi, ampere, kode_sumber)`. **Belum memuat** `catatan` dan `foto_url`. | `useMasterDataStore.ts` baris 307–325 |

---

## 2. Desain layar

### Daftar (layar 1)
- Ringkasan: unit milik API (128), lokasi (19), S/N kosong (25).
- Kotak cari (font 16 px, aturan iOS `agent.md` 2.1): lokasi, tipe, S/N, no. sertifikasi. Memakai `assetSearch.ts` yang sudah ada bila cocok.
- Chip filter jenis dengan jumlah.
- Akordeon per lokasi (urut abjad), di dalamnya dikelompokkan per **titik**, lalu unit. Tiap baris unit: jenis, tipe, S/N, jumlah Perbaikan/Kegiatan/Kalibrasi, tanggal riwayat terakhir. Tinggi baris ≥ 56 px (target sentuh 44 px).

### Detail (layar 2–6)
- Bottom sheet; header tetap: lokasi-titik, milik, status, tipe, S/N, tombol tutup 44 px.
- Dua halaman **Info** dan **Riwayat**, berpindah dengan **geser kiri/kanan** atau ketuk judul. Teknik: CSS `scroll-snap-type: x mandatory` (geser native browser, tanpa pustaka baru; sesuai `GEMINI.md` "Native").
- **Info**: foto unit (ketuk → `PhotoLightbox`; bila kosong: "Foto unit belum ada · tambahkan di Data › Unit Peralatan" + tombol **Buka Data**), identitas (jenis, tipe, varian, S/N + salin, no. sertifikasi, kode sumber untuk X-Ray, milik), penempatan & teknis (lokasi-titik, status, tahun instalasi + umur, ampere, catatan), generator terpasang (hanya X-Ray, dari `generator_unit`), tautan ke unit lain di titik yang sama, kotak ringkasan jumlah riwayat.
- **Riwayat**: linimasa terbaru di atas, dikelompokkan per bulan; filter Semua/Perbaikan/Kegiatan/Kalibrasi dengan jumlah (filter berisi 0 tampil pudar). Ketuk item → buka uraian, tindak lanjut, teknisi, status, foto (`PhotoLightbox.tsx` yang sudah ada). Perbaikan yang juga mengganti generator diberi label (dari `generator_unit.id_laporan`).
- **Kalibrasi X-Ray**: tabel kV / mA / Ontime per tanggal (lama → baru), dibaca dari teks catatan. Sel kuning = kV/mA berubah atau Ontime turun dibanding kalibrasi sebelumnya. **Aplikasi tidak menilai normal/tidak normal** (saya tidak punya batas nilai pabrikan).
- Laporan kembar (tanggal, waktu, jenis, uraian sama) ditandai "2 laporan mirip", tidak disembunyikan.

### Foto unit lewat tab Data (layar 8, 9) — permintaan pengguna 19 Des 2026
- Foto unit **diisi hanya di Data › Unit Peralatan** (sudah wajib login, seperti kode sumber). Tab Peralatan hanya menampilkan.
- Field baru **Foto Unit (Opsional)** di form tambah/edit unit: 1 foto per unit, dari kamera atau galeri; tombol Ganti foto / Hapus foto (target sentuh 44 px).
- Saat **Simpan**: foto dikompres (pola `canvasUtils` yang ada), diunggah dengan `uploadPhotoToCloudinary(file, undefined, { category: 'Unit' })`, lalu **URL**-nya disimpan ke `unit_peralatan.foto_url` (bukan base64, `agent.md` 2.7). Hapus foto → `foto_url = null`.
- `documentationPhoto.ts`: tambah `'Unit'` ke `DOCUMENTATION_CATEGORIES` → folder `SSES_T2_Dokumentasi/Unit`. *Keputusan saya*: nama folder `Unit`.
- Kartu di daftar Data › Unit Peralatan menampilkan thumbnail (atau kotak kamera bila kosong).
- `useMasterDataStore`: tambahkan `foto_url` (dan `catatan`) ke select `unit_peralatan` di penempatan, agar tab Peralatan bisa menampilkannya tanpa query baru.
- Kolom `unit_peralatan.foto_url` sudah ada → **tidak perlu migrasi** untuk fitur ini.

---

## 3. Desain sistem

### Masalah inti
Riwayat butuh hubungan laporan → unit, dan **hubungan itu belum ada** (hanya teks). Pencocokan teks saja tidak cukup: cakupan Kegiatan hanya 11/139.

### Usulan: tabel `laporan_unit`
```sql
create table laporan_unit (
  id_laporan uuid not null references laporan_operasional(id) on delete cascade,
  id_unit    uuid not null references unit_peralatan(id) on delete cascade,
  cara       text not null check (cara in ('form','cocok_teks','manual')),
  created_at timestamptz not null default now(),
  primary key (id_laporan, id_unit)
);
create index on laporan_unit (id_unit);
```
- Tabel penghubung (bukan kolom `id_unit` di `laporan_operasional`) karena **satu Kalibrasi mencakup beberapa unit** (fakta di atas).
- `laporan_operasional` tidak diubah, jadi pesan WA, Report, dan PDF tidak tersentuh.

### Pengisian
1. **Ke depan (saat simpan)**, di alur `saveOperationalLog` yang sudah ada:
   - Perbaikan: lokasi + titik + tipe terpilih → 1 unit dari penempatan (`cara='form'`). Pola sama dengan Ganti Generator (`generatorUnit.ts`).
   - Kalibrasi: titik + tiap jenis yang dikalibrasi → n unit (pola sama dengan `kalibrasiPreventiveMatch.ts`).
   - Kegiatan: tambahan pilihan **"Peralatan terkait (opsional)"** dari daftar unit. Tanpa ini Kegiatan dengan lokasi teks bebas tidak bisa masuk riwayat.
2. **Riwayat lama (sekali jalan)**: aturan pencocokan teks di modul murni `src/lib/utils/unitHistoryMatch.ts` (dites di `tests/unit-history-match.test.mjs`), hasilnya disimpan dengan `cara='cocok_teks'`. Hanya hasil yang cocok pasti yang disimpan; yang tidak cocok **tidak ditebak** (aturan yang sama dengan `kalibrasiPreventiveMatch.ts`).
3. **Manual** (opsional, nanti): menautkan laporan yang tidak cocok dari layar detail.

### Pemuatan data
- Daftar: dari `penempatanData` di `useMasterDataStore` (sudah dimuat). Tambah `catatan, foto_url` ke select.
- Jumlah riwayat per unit: satu query agregat `laporan_unit` ⨝ `laporan_operasional` group by `id_unit, jenis`.
- Riwayat satu unit: dimuat saat detail dibuka (bukan semua laporan di awal).
- Bila Supabase gagal: daftar tetap tampil dari cache master data; halaman Riwayat menampilkan pesan gagal muat (`agent.md` checklist 4).

### Berkas
| Berkas | Isi |
|---|---|
| `supabase/migrations/<tgl>_laporan_unit.sql` | tabel + indeks + RLS |
| `src/components/features/TabPeralatan.tsx` | daftar, cari, filter |
| `src/components/features/peralatan/UnitDetailSheet.tsx` | sheet Info ⇄ Riwayat |
| `src/components/features/peralatan/UnitRiwayat.tsx` | linimasa, filter, tabel parameter |
| `src/lib/utils/unitHistoryMatch.ts` | aturan cocok teks + parser parameter kalibrasi (murni) |
| `src/components/features/UnitPeralatanManager.tsx` | field Foto Unit + thumbnail di kartu |
| `src/lib/utils/documentationPhoto.ts` | kategori `'Unit'` |
| `src/store/useMasterDataStore.ts` | select `foto_url, catatan` |
| `src/components/App.tsx` | tab baru `peralatan`, ikon `Package`, gradien usulan `from-stone-400 via-stone-500 to-stone-700` |
| `tests/unit-history-match.test.mjs` | tes aturan cocok & parser |

---

## 4. Cara memeriksa hasilnya benar (bukan oleh saya atau pengguna)
- **Database**: untuk sampel unit, jumlah riwayat di aplikasi = hasil query SQL langsung ke `laporan_unit`.
- **Tes**: `node --test` untuk `unitHistoryMatch` memakai contoh lokasi asli (`PSCP F No.1` → PSCP F 1; `PSCP D` → tidak cocok; Kalibrasi `X-Ray, WTMD, HHMD` di PSCP F 1 → 3 unit).
- **Pembanding fisik**: S/N dan no. sertifikasi di layar dicocokkan dengan pelat nama unit di lapangan oleh teknisi untuk sampel lokasi.
- **Dokumen sumber**: tabel parameter kalibrasi dicocokkan dengan teks laporan kalibrasi asli di grup WhatsApp.
- `npm run build` dan cek tampilan 375–430 px.

---

## 5. Keputusan saya (perlu dikonfirmasi pengguna)
- Hanya `milik = 'API'`; 6 unit Bea Cukai tidak tampil.
- Riwayat hanya Perbaikan, Kegiatan, Kalibrasi (sesuai permintaan). **Storing (1737 laporan) tidak ditampilkan.**
- Urutan lokasi abjad; dalam lokasi urut titik lalu jenis.
- Warna ikon tab (stone/abu-coklat), ikon `Package`.
- Tabel parameter kalibrasi hanya X-Ray (kV, mA, Ontime). Parameter WTMD/ETD tidak dibuat tabel.
- Tanda "2 laporan mirip" bukan penghapusan.

## 6. Belum diputuskan
0. Foto unit: cukup di Data › Unit Peralatan, atau edit unit di Manajemen Aset (`AssetManager.tsx`) juga perlu field foto? Saran saya cukup satu tempat agar tidak dobel.
1. **68 titik Access Control tanpa data unit**: tampilkan (dengan label "milik belum tercatat"), sembunyikan, atau buat dulu data unitnya di tab Data?
2. Pilihan "Peralatan terkait" di form Kegiatan: setuju ditambahkan?
3. Storing ikut di riwayat atau tidak?
4. Siapa yang boleh menautkan laporan secara manual (wajib login, seperti tab Data)?
5. Ontime X-Ray turun (861 h → 121 h, Okt → Nov 2026, PSCP F 1): **saya tidak tahu sebabnya** dan tidak menafsirkannya; tampil hanya sebagai tanda perubahan.

---

## 7. Implementasi tahap 1 (20 Des 2026)

Yang dibuat, **tanpa migrasi database**:
- Tab **Peralatan** (`TabPeralatan.tsx`, ikon `Package`, gradien stone) di halaman 2 setelah Generator.
- Detail unit `peralatan/UnitDetailSheet.tsx` (Info ⇄ Riwayat dengan CSS scroll-snap) dan `peralatan/UnitRiwayat.tsx`.
- Modul murni `peralatanUnit.ts` (daftar unit API, kelompok lokasi/titik, cari, umur) dan `unitHistoryMatch.ts` (aturan cocok, laporan mirip, parameter Kalibrasi X-Ray), dites di `tests/unit-history-match.test.mjs`.
- `useLaporanRiwayatStore.ts`: memuat semua laporan Perbaikan/Kegiatan/Kalibrasi (per halaman 1000) lalu dicocokkan di klien.
- Foto unit: field **Foto Unit** di Data › Manajemen Aset › Unit Peralatan, unggah saat Simpan (`category: 'Unit'`), URL ke `unit_peralatan.foto_url`; thumbnail di kartu.

Yang **belum** dibuat (butuh keputusan pengguna, lihat bagian 6): tabel `laporan_unit`, isian "Peralatan terkait" di Kegiatan, penautan manual, Storing di riwayat.

Aturan cocok yang dipakai (ketat, tidak menebak):
- Lokasi laporan dipecah per koma, dirapikan dengan `normalizeLokasi`, harus **sama persis** dengan lokasi-titik unit. Bagian dengan "&" (mis. `HBSCP 2.4 & 2.5`) dan lokasi tanpa titik tidak dicocokkan.
- Peralatan dipecah per "," dan "&", dibandingkan tanpa spasi/tanda baca dengan jenis atau tipe unit (`Xray` = `X-Ray`; `Mirroring X-Ray` ≠ `X-Ray`; `X-Ray Rapiscan` ≠ `X-Ray Rapiscan 620DV`).
- Fakta 20 Des 2026: tidak ada lokasi-titik dengan lebih dari satu unit API berjenis sama, jadi satu laporan tidak menunjuk dua unit sejenis.

Pemeriksaan yang sudah dijalankan:
- Jumlah riwayat di layar untuk PSCP F 1 (X-Ray 14/0/3, WTMD 0/1/3, HHMD 0/0/1 untuk Perbaikan/Kegiatan/Kalibrasi) sama dengan query SQL terpisah yang menerapkan aturan yang sama langsung di database.
- `node --test`, `npm run build`, tampilan 390 px (Chromium) dengan data asli.
