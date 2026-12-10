# Desain: Tab Generator (S/N & foto generator per unit X-Ray)

Status: **usulan, belum diimplementasikan.** Tidak ada kode aplikasi atau skema database yang diubah.
Screenshot mockup: `assets/2026-12-10-tab-generator/` (sumber HTML: `mockup-src/gen.mjs`).
Pada mockup, **S/N unit X-Ray, lokasi, dan titik adalah data asli** dari database; **S/N dan foto generator adalah contoh** (belum ada data generator di database).

## Permintaan pengguna

1. Tab **Generator**: daftar foto dan S/N generator, dikelompokkan per unit X-Ray, disertai S/N unit X-Ray-nya.
2. Data disimpan sebagai bagian dari data **unit peralatan** X-Ray.
3. Setiap laporan di tab **Perbaikan** yang mengganti generator **wajib** mengunggah foto generator dan menulis S/N-nya.
4. S/N generator tampil juga di tab **Data › Manajemen Aset** (Penempatan Mesin dan Unit Peralatan), **tanpa foto**.
5. Tab Generator terbarui setiap ada perbaikan ganti generator.

## Fakta yang dicek

| Fakta | Sumber |
|---|---|
| Kolom asli `unit_peralatan`: `id, id_tipe, serial_number, no_sertifikasi, tahun_instalasi, milik, status, catatan, foto_url, created_at, updated_at, ampere`. Nama kolom S/N adalah `serial_number` (bukan `sn` seperti tertulis di `database.md` 3.6). Tidak ada kolom generator. | `information_schema.columns` (Supabase, 10 Des 2026) |
| Ada **48 unit** berjenis `X-Ray`; semuanya punya penempatan (0 tanpa penempatan). 7 di antaranya `serial_number` kosong (milik Bea Cukai). Kolom `foto_url` kosong di semua unit X-Ray. | query `unit_peralatan` ⨝ `tipe_peralatan` ⨝ `jenis_peralatan` |
| Sebaran lokasi X-Ray: PSCP D 5, PSCP E 5, PSCP F 4, PSCP Umrah 7, HBSCP 14, X-Ray Conveyor Belt 6, Redline Arrival F 2, Redline Arrival Umrah 2, SSCP E 1, SSCP F 1, Arrival Hall F 1. | query yang sama |
| `laporan_operasional` berisi 455 laporan Perbaikan (22 Sep–10 Des 2026). 9 menyebut "generator"; **4 menyebut penggantian generator**, dan **hanya 1 yang mencatat S/N** generator (di teks bebas: "SN : 12-07-14"). | query `laporan_operasional` |
| Teknisi menyebut posisi generator dengan label berbeda: "generator vertikal/horizontal" (Rapiscan 620DV, Nuctech, HS 6040T-2is di PSCP D) dan "Generator B" (HS 6040T-2is di SSCP E). | teks `tindak_lanjut` laporan tersebut |
| Satu laporan (30 Okt, PSCP E 2) mengganti generator lalu masalah **belum selesai** (status On Progress), disusul laporan lain hari yang sama. Penggantian bisa terjadi lebih dari sekali dalam satu rangkaian perbaikan. | idem |
| Form Perbaikan hanya menyimpan **teks**: `peralatan` = nama tipe, `lokasi` = teks gabungan lokasi + titik. Tidak ada `id` unit yang tersimpan. | `TabPerbaikan.tsx` baris 487–500 |
| `saveOperationalLog` melakukan `insert(...).select()` sehingga `id` laporan baru tersedia untuk dirujuk. | `operationalReportService.ts` |
| Upload & simpan Perbaikan berjalan di latar belakang **setelah** share WA dipicu (aturan user gesture). | `TabPerbaikan.tsx` baris 459–504, `agent.md` 2.7 |
| Tab Perbaikan dipakai **tanpa login** (tidak memakai `useAuthStore`). Tab Data butuh login. | grep `TabPerbaikan.tsx`, `TabData.tsx` |
| **Temuan keamanan yang sudah ada:** `unit_peralatan` punya policy `"Allow all for authenticated"` dengan role `public`, `USING true`, `WITH CHECK true`, dan role `anon` punya hak `INSERT, UPDATE, DELETE, TRUNCATE`. Artinya siapa pun yang memegang anon key aplikasi dapat mengubah/menghapus data unit. | `pg_policies`, `information_schema.role_table_grants` |
| Tab bar: 13 tab, 8 per halaman. Halaman 2 berisi Report, TIP, Data (5 slot kosong), jadi tab ke-14 muat tanpa halaman baru. Tab selain Data/BA memakai lebar `max-w-2xl`. | `App.tsx` baris 130, 252 |
| Pencarian "Daftar Mesin Terpasang" memakai `matchesAssetSearch` yang mencocokkan `unit_peralatan.serial_number`. | `assetSearch.ts` baris 21 |
| Tabel baru yang menyimpan URL media wajib ditambahkan ke `referenced_media_urls()` dan `preview_report_range()` agar fotonya tidak ikut terhapus oleh pembersihan Sampah. | `database.md` 3.12; migrasi `20261115140000_media_references_all_tables.sql` |

## Desain data

### Kenapa tabel anak, bukan kolom di `unit_peralatan`

Satu unit X-Ray dapat punya lebih dari satu generator (fakta: laporan menyebut vertikal/horizontal dan A/B), dan permintaan butuh **riwayat** penggantian. Kolom tunggal di `unit_peralatan` (mis. `generator_sn`) tidak bisa menampung dua posisi sekaligus riwayatnya. Usulan: tabel anak yang menempel ke unit lewat foreign key, sehingga datanya tetap "milik" unit peralatan tersebut dan ikut tampil di semua tempat unit itu ditampilkan.

```mermaid
erDiagram
  TIPE_PERALATAN ||--o{ UNIT_PERALATAN : "tipe"
  UNIT_PERALATAN ||--o{ GENERATOR_UNIT : "punya generator"
  LAPORAN_OPERASIONAL |o--o{ GENERATOR_UNIT : "dicatat oleh"
  TIPE_PERALATAN {
    text_array posisi_generator "BARU, mis. {Vertikal,Horizontal}"
  }
  GENERATOR_UNIT {
    uuid id PK
    uuid id_unit FK "unit_peralatan.id"
    text posisi "salah satu dari tipe.posisi_generator"
    varchar serial_number "NOT NULL"
    text foto_url "NOT NULL, HTTPS, tanpa base64"
    timestamptz dipasang_pada
    timestamptz dilepas_pada "NULL = masih terpasang"
    text kondisi_dilepas "Rusak / Cadangan / Dikembalikan"
    text sumber "perbaikan | data_awal"
    uuid id_laporan FK "laporan_operasional.id, ON DELETE SET NULL"
    text teknisi
    timestamptz created_at
  }
```

Aturan:
- **Indeks unik parsial** `(id_unit, posisi) WHERE dilepas_pada IS NULL`: paling banyak satu generator terpasang per posisi.
- `tipe_peralatan.posisi_generator text[]` (kolom baru) menentukan slot per tipe. Label diisi admin per tipe karena fakta di lapangan memakai "Vertikal/Horizontal" maupun "A/B". Tipe tanpa isi = 1 slot bernama "Generator". *Saya tidak menetapkan jumlah slot per merek; itu diisi admin.*
- Tampilan "generator saat ini" = baris dengan `dilepas_pada IS NULL`.

### Jalur tulis: fungsi server, bukan tulis tabel langsung

Karena tab Perbaikan dipakai tanpa login, penulisan lewat satu fungsi `SECURITY DEFINER` (pola yang sama dengan `record_preventive_photo`):

`ganti_generator(p_unit uuid, p_posisi text, p_sn text, p_foto_url text, p_id_laporan uuid, p_teknisi text, p_kondisi_lama text)`
1. Validasi: unit ada dan jenisnya `X-Ray`; `p_posisi` termasuk slot tipe; S/N tidak kosong; `p_foto_url` cocok pola Cloudinary/Supabase Storage aplikasi; laporan ada.
2. Dalam satu transaksi: baris aktif posisi itu diberi `dilepas_pada = now()` + `kondisi_dilepas`; baris baru disisipkan.
3. Tabel `generator_unit`: `SELECT` publik; `INSERT/UPDATE/DELETE` hanya lewat fungsi (anon tidak diberi hak tulis tabel).

`isi_generator_awal(...)` terpisah untuk data awal, hanya untuk pengguna login (lihat layar 7).

Wajib juga: tambahkan `generator_unit.foto_url` ke `referenced_media_urls()` dan `preview_report_range()`.

## Alur

```mermaid
sequenceDiagram
  participant T as Teknisi (tab Perbaikan)
  participant WA as WhatsApp
  participant CL as Cloudinary
  participant DB as Supabase
  T->>T: Pilih X-Ray + lokasi/titik → unit ditemukan dari penempatan
  T->>T: "Ya, ganti generator" → posisi, S/N baru, foto (wajib)
  T->>WA: Bagikan (seketika, seperti sekarang)
  par latar belakang
    T->>CL: unggah foto laporan + foto generator (kategori "Generator")
    T->>DB: saveOperationalLog → id laporan
    T->>DB: rpc ganti_generator(unit, posisi, S/N, foto_url, id laporan)
  end
  DB-->>T: tab Generator & Data membaca generator_unit (generator aktif)
```

## Layar

### 1. Tab Generator (baru) — `1-tab-generator.png`
- Posisi tab: halaman 2, antara TIP dan Data. Lebar `max-w-2xl` seperti tab operasional lain.
- Ringkasan: jumlah unit X-Ray, generator tercatat / jumlah slot, jumlah penggantian 30 hari. (Angka 48 di mockup adalah fakta; "96 slot" di mockup **mengasumsikan 2 posisi per unit**, jumlah sebenarnya mengikuti `posisi_generator` tiap tipe.)
- Pencarian (S/N unit, S/N generator, lokasi) dan filter cepat: Semua / Belum tercatat / Diganti 30 hari.
- Dikelompokkan per **lokasi** (bisa dilipat), lalu per **unit** (diurutkan per titik). Tiap kartu unit: titik, tipe, **S/N unit X-Ray**, lalu satu baris per posisi generator berisi **foto, S/N generator, sumber & tanggal**. Posisi kosong tampil "Belum tercatat".
- Penggantian ≤ 30 hari ditandai "Baru diganti".
- Bisa dibuka tanpa login (hanya baca).

### 2. Riwayat & foto besar — `2-riwayat-generator.png`
Ketuk kartu/foto → foto besar + riwayat per posisi (terpasang, dilepas + kondisinya, sumber, teknisi, tautan ke laporan Perbaikan).

### 3. Tab Perbaikan: bagian "Penggantian Generator" — `3-perbaikan-ganti-generator.png`
- Muncul **hanya bila peralatan yang dipilih berjenis X-Ray**.
- Pertanyaan wajib "Apakah ada generator yang diganti?" (Ya / Tidak).
- Unit ditentukan otomatis dari **Pilihan Peralatan + Lokasi + titik** lewat `penempatanData` (kecocokan nama tipe, nama lokasi, nomor titik); S/N unit ditampilkan untuk dicek teknisi. Bila tidak ditemukan tepat satu unit (lokasi manual, lebih dari satu lokasi dipilih), teknisi memilih unit dari daftar.
- Ya → wajib: posisi, **S/N generator baru**, **foto generator baru** (1 foto, label S/N terlihat). Opsional: kondisi generator lama (default Rusak). S/N generator yang sedang terpasang ditampilkan.
- Foto generator **tidak** masuk kolase WA dan **format pesan WA tidak diubah** (aturan `agent.md` 2.4). Bila S/N generator ingin ikut di pesan WA, itu perlu keputusan pengguna.

### 4. Validasi wajib — `4-perbaikan-wajib-diisi.png`
- "Ya" tanpa S/N atau foto → tombol Bagikan ditolak dengan pesan merah (pola `validatePerbaikan` + `FieldError` yang sudah ada).
- Bila teks Tindak Lanjut cocok `/(ganti|penggantian)\s+(\w+\s+)?generator/i` tetapi jawaban belum dipilih, muncul peringatan dan pengiriman ditahan sampai teknisi memilih Ya (lalu mengisi) atau Tidak. Ini menutup celah fakta di atas (3 dari 4 penggantian tidak mencatat S/N).

### 5. Data › Manajemen Aset › Penempatan Mesin — `5-data-penempatan-mesin.png`
Kartu mesin X-Ray mendapat satu baris "Generator: Vertikal … • Horizontal …" (**S/N saja, tanpa foto**). Pencarian juga mencocokkan S/N generator (`matchesAssetSearch`).

### 6. Data › Manajemen Aset › Unit Peralatan — `6-data-unit-peralatan.png`
Kartu unit X-Ray mendapat kotak "S/N Generator" per posisi, **hanya baca**, tanpa foto. Form Edit Unit tidak mengubah generator (agar riwayat tidak terlewati).

### 7. Isi data awal (admin) — `7-isi-data-awal-admin.png`
Database saat ini belum punya data generator, jadi tab Generator akan kosong sampai ada penggantian. Slot kosong di tab Generator punya tombol "Isi data awal" yang **hanya tampil bila login**; tercatat dengan sumber `data_awal`.

## Rencana file (saat diimplementasikan)

| Bagian | File |
|---|---|
| Migrasi: `generator_unit`, `tipe_peralatan.posisi_generator`, fungsi `ganti_generator` & `isi_generator_awal`, RLS, update `referenced_media_urls()`/`preview_report_range()` | `supabase/migrations/2026121xxxxxxx_generator_unit.sql` |
| Tab baru | `src/components/features/TabGenerator.tsx` (+ `generator/` untuk kartu & modal), entri di `ALL_TABS` (`App.tsx`) |
| Bagian form Perbaikan | `src/components/features/perbaikan/GeneratorReplacementSection.tsx`, dipanggil dari `TabPerbaikan.tsx`; validasi di `formValidation.ts` |
| Pencocokan unit & deteksi teks | `src/lib/utils/generatorUnit.ts` (fungsi murni, dites) |
| Data tab | `AssetManager.tsx`, `UnitPeralatanManager.tsx`, `assetSearch.ts`, query di `useMasterDataStore.ts` |
| Kategori foto | kategori `Generator` di `cloudinaryService.ts` |
| Dokumen | `database.md`, `README.md` (14 tab) |
| Tes | `tests/generator-unit.test.mjs` (pencocokan unit, deteksi teks, validasi wajib), tes SQL fungsi |

## Keputusan yang masih milik pengguna

1. **Tabel anak `generator_unit`** (usulan) vs. kolom langsung di `unit_peralatan`. Kolom langsung tidak bisa menyimpan 2 posisi + riwayat.
2. **Label posisi per tipe**: siapa yang mengisi `posisi_generator` (Vertikal/Horizontal atau A/B) untuk tiap tipe X-Ray?
3. **Penggantian saat status "On Progress"** (fakta: pernah terjadi): tetap dicatat (usulan, dengan riwayat yang bisa dilepas lagi di laporan berikutnya), atau hanya dicatat bila status "Pekerjaan Selesai"?
4. **Pesan WA**: tetap tanpa baris generator (usulan, karena format WA di-parse sistem rekap), atau ditambah baris S/N lama → baru?
5. **Temuan keamanan `unit_peralatan`** (anon bisa ubah/hapus): diperbaiki bersamaan atau terpisah?
