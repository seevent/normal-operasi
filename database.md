# Database & Data Schema Specification
## SSES T2 Generator Laporan Operasional

> Kolom, tipe, default, dan constraint di dokumen ini dibaca langsung dari database Supabase produksi (Postgres 17) pada **27 Des 2026**. Bila dokumen dan database berbeda, **database yang benar**.

---

## 1. Ringkasan Arsitektur Data

1. **Supabase PostgreSQL**: 26 tabel di skema `public` (RLS aktif di semuanya) dan satu view, `current_stock`. Menyimpan master data, jadwal, laporan, foto Preventive (URL-nya), generator, sparepart, dan konfigurasi.
2. **Cloudinary**: berkas foto/video. Database hanya menyimpan URL-nya.
3. **Supabase Storage** bucket `dokumentasi`: cadangan bila unggah ke Cloudinary gagal.
4. **`localStorage`**: hanya dua kunci konfigurasi Cloudinary (bagian 6). Tidak ada draf formulir maupun cache master data di peramban.

**Migrasi.** `supabase/migrations/` berisi 18 berkas, sedangkan riwayat migrasi database mencatat 27 entri (terakhir `20261227043326`). Tabel dasar (`jenis_peralatan`, `personel`, `laporan_operasional`, `spareparts`, dll.) **tidak** punya berkas migrasi pembuatan di repo, jadi database tidak dapat dibangun ulang dari repo saja.

**RLS.** Hak baca dan tulis berbeda per tabel. Dokumen ini hanya menyebut yang memengaruhi cara kerja kode; sumber kebenarannya `pg_policies`.

---

## 2. Diagram Relasi

```mermaid
erDiagram
    jenis_peralatan ||--o{ tipe_peralatan : id_jenis
    tipe_peralatan ||--o{ unit_peralatan : id_tipe
    tipe_peralatan ||--o{ penempatan_peralatan : id_tipe
    unit_peralatan |o--o{ penempatan_peralatan : id_unit
    lokasi ||--o{ titik_lokasi : id_lokasi
    lokasi ||--o{ penempatan_peralatan : id_lokasi
    titik_lokasi |o--o{ penempatan_peralatan : id_titik
    unit_peralatan ||--o{ generator_unit : id_unit
    laporan_operasional |o--o{ generator_unit : id_laporan

    unit_kerja ||--o{ personel : unit_id
    personel ||--o{ jadwal_shift : personel_id
    tipe_peralatan |o--o{ jadwal_pm : id_tipe
    lokasi |o--o{ jadwal_pm : id_lokasi
    tipe_peralatan |o--o{ jadwal_gac : id_tipe
    lokasi |o--o{ jadwal_gac : id_lokasi

    tipe_peralatan |o--o{ spareparts : id_tipe
    spareparts ||--o{ sparepart_compatibility : sparepart_id
    tipe_peralatan ||--o{ sparepart_compatibility : id_tipe
    spareparts ||--o{ stock_mutations : sparepart_id
    unit_peralatan |o--o{ stock_mutations : unit_id
    personel |o--o{ stock_mutations : personel_id

    preventive_groups |o--o{ prima_assets : group_id
    prima_assets ||--o{ preventive_photo_log : equipment_number
    preventive_groups ||--o{ preventive_group_photo_log : group_id

    storage_cleanup_jobs ||--o{ storage_cleanup_items : job_id
    storage_cleanup_jobs ||--o{ laporan_operasional_sampah : job_id
```

`laporan_checklist`, `laporan_checklist_manual`, dan `master_configs` berdiri sendiri tanpa foreign key. `prima_assets` (daftar aset PRIMA) dan `unit_peralatan` (unit fisik) juga **tidak** terhubung foreign key; aplikasi mencocokkannya lewat jenis, lokasi, dan nomor.

---

## 3. Tabel

"Wajib" = `NOT NULL`. Semua kolom `id` adalah primary key.

### 3.1. Peralatan dan lokasi

#### `jenis_peralatan`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `nama` | varchar | ya |  | **UNIQUE**. Misal X-Ray, WTMD, ETD, Access Control. |
| `tampil_di_kalibrasi` | boolean |  | `false` | `true` = muncul sebagai pilihan peralatan di tab Kalibrasi (Data › Config Peralatan Kalibrasi). |

#### `tipe_peralatan`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `id_jenis` | uuid |  |  | FK `jenis_peralatan`, `ON DELETE CASCADE`. |
| `nama` | varchar | ya |  | **UNIQUE**. Merek/tipe. |
| `varian` | text |  |  | Misal `Cabin`, `Bagasi`. |

#### `lokasi`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `nama` | varchar | ya |  | **UNIQUE**. Misal PSCP D, HBSCP, SSCP F. |

#### `titik_lokasi`
**UNIQUE** (`id_lokasi`, `nomor`).

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `id_lokasi` | uuid |  |  | FK `lokasi`, `ON DELETE CASCADE`. |
| `nomor` | varchar | ya |  | Nomor/nama titik di dalam lokasi. |

#### `penempatan_peralatan`
Menghubungkan tipe, unit fisik, lokasi, dan titik.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `id_tipe` | uuid |  |  | FK `tipe_peralatan`, `ON DELETE CASCADE`. |
| `id_lokasi` | uuid |  |  | FK `lokasi`, `ON DELETE CASCADE`. |
| `id_titik` | uuid |  |  | FK `titik_lokasi`, `ON DELETE SET NULL`. |
| `is_active` | boolean |  | `true` |  |
| `created_at` | timestamptz |  | `timezone('utc', now())` |  |
| `id_unit` | uuid |  |  | FK `unit_peralatan`. |

#### `unit_peralatan`
Satu baris per unit fisik. Trigger `update_unit_peralatan_updated_at` memperbarui `updated_at`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `id_tipe` | uuid | ya |  | FK `tipe_peralatan`. |
| `serial_number` | varchar |  |  | S/N unit. |
| `no_sertifikasi` | varchar |  |  |  |
| `tahun_instalasi` | integer |  |  |  |
| `milik` | varchar |  | `'Injourney / AP2'` | Pemilik unit; tab Peralatan hanya menampilkan unit milik API. |
| `status` | varchar | ya | `'operasi'` | CHECK: `operasi`, `standby`, `gudang`, `rusak`. |
| `catatan` | text |  |  |  |
| `foto_url` | text |  |  | Foto unit (Cloudinary `SSES_T2_Dokumentasi/Unit`). Diisi di Data › Unit Peralatan, tampil di tab Peralatan. |
| `created_at` | timestamptz |  | `now()` |  |
| `updated_at` | timestamptz |  | `now()` |  |
| `ampere` | varchar |  |  |  |
| `kode_sumber` | text |  |  | Kode sumber Bapeten unit X-Ray, opsional, berbeda dari `no_sertifikasi`. Satu kode untuk satu unit: indeks unik `unit_peralatan_kode_sumber_unique` pada `upper(btrim(kode_sumber))`; teks kosong ditolak. Tidak masuk pesan WA. |
| `foto_sn_url` | text |  |  | Foto label S/N unit X-Ray, opsional, wajib `https://`. |

#### `generator_unit`
Satu baris per **pemasangan** generator pada posisi `Vertikal`/`Horizontal` sebuah unit jenis X-Ray (Mirroring X-Ray tidak termasuk). Baris aktif = `dilepas_pada IS NULL`; yang sudah dilepas menjadi riwayat. Migrasi: `supabase/migrations/20261210120000_generator_unit.sql`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `id_unit` | uuid | ya |  | FK `unit_peralatan`, `ON DELETE CASCADE`. |
| `posisi` | text | ya |  | CHECK: `Vertikal`, `Horizontal`. |
| `serial_number` | text | ya |  | S/N generator, tidak boleh kosong. |
| `sn_tabung` | text |  |  | S/N tabung, opsional. Tidak masuk pesan WA. |
| `foto_url` | text | ya |  | Foto generator, wajib `https://` (Cloudinary `SSES_T2_Dokumentasi/Generator`). |
| `dipasang_pada` | timestamptz | ya | `now()` |  |
| `dipasang_kembali` | boolean | ya | `false` | `true` bila S/N itu pernah terpasang di posisi yang sama pada unit ini. |
| `sumber` | text | ya |  | CHECK: `perbaikan`, `kegiatan`, `data_awal`. |
| `id_laporan` | uuid |  |  | FK `laporan_operasional`, `ON DELETE SET NULL`. |
| `teknisi` | text |  |  |  |
| `dilepas_pada` | timestamptz |  |  |  |
| `kondisi_dilepas` | text |  |  | CHECK: `Rusak`, `Normal`, `Dipindah`. Terisi jika dan hanya jika `dilepas_pada` terisi. |
| `catatan_dilepas` | text |  |  | Catatan dari form; menempel di generator **lama**. |
| `dipindah_ke_unit` | uuid |  |  | FK `unit_peralatan`, `ON DELETE SET NULL`. |
| `dilepas_oleh_laporan` | uuid |  |  | FK `laporan_operasional`, `ON DELETE SET NULL`. |
| `created_at` | timestamptz | ya | `now()` |  |
| `riwayat_koreksi` | jsonb | ya | `'[]'` | Array, satu entri per koreksi lewat `koreksi_generator()`: `{pada, oleh, sn_lama, foto_lama, sn_baru, foto_baru, tabung_lama, tabung_baru}` (dua terakhir sejak `20261227120000_koreksi_sn_tabung.sql`). |

* Indeks unik parsial: satu generator aktif per (`id_unit`, `posisi`), dan satu baris aktif per S/N (`upper(btrim(serial_number))`).
* **Tulis hanya lewat fungsi** `SECURITY DEFINER`:
  * `ganti_generator(p_unit, p_items, p_id_laporan, p_teknisi, p_sumber)`: dipanggil tab Perbaikan/Kegiatan setelah laporan tersimpan; tidak perlu login. 1–2 item `{posisi, sn, sn_tabung, foto_url, kondisi_lama, catatan}` dalam satu transaksi. S/N yang masih aktif di unit lain dilepas sebagai `Dipindah`. Kirim ulang dengan laporan dan S/N yang sama tidak mencatat dua kali.
  * `isi_generator_awal(p_unit, p_posisi, p_sn, p_foto_url, p_sn_tabung)`: wajib login; hanya untuk posisi yang belum tercatat.
  * `koreksi_generator(p_id, p_sn, p_foto_url, p_sn_tabung)`: wajib login; memperbaiki salah ketik/foto pada baris yang masih terpasang, bukan untuk penggantian. `p_sn_tabung`: `null` = tidak diubah, `''` = dikosongkan. Nilai lama dicatat di `riwayat_koreksi`.
* Dibaca lewat `src/store/useGeneratorStore.ts` oleh tab Generator, form Ganti Generator, tab Data, dan tab Peralatan.

### 3.2. Personel dan jadwal

#### `unit_kerja`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `nama` | text | ya |  | **UNIQUE**. |
| `created_at` | timestamptz |  | `now()` |  |

#### `personel`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `nik` | text | ya |  | **UNIQUE**. |
| `nama` | text | ya |  |  |
| `no_hp` | text |  |  |  |
| `unit_id` | uuid |  |  | FK `unit_kerja`, `ON DELETE CASCADE`. |
| `created_at` | timestamptz |  | `now()` |  |
| `jabatan` | varchar |  |  |  |
| `urutan` | integer |  |  | Urutan tampil. |

Diubah dari Data › Personel (`src/lib/services/personelService.ts`). Yang dihapus hanya orang yang dihapus di layar; jadwal shift miliknya ikut terhapus, dan konfirmasinya menyebut jumlah barisnya.

#### `jadwal_shift`
**UNIQUE** (`personel_id`, `tanggal`): satu personel satu shift per tanggal.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `personel_id` | uuid |  |  | FK `personel`, `ON DELETE CASCADE`. |
| `tanggal` | date | ya |  |  |
| `shift` | text | ya |  | `PS` (pagi) atau `M` (malam) yang dipakai tab Kehadiran. |
| `status_kehadiran` | text |  | `'Hadir'` | Pilihan di tab Kehadiran: `Hadir`, `Izin`, `Sakit`, `Dinas Luar`. Kode juga menganggap `Off`, `Cuti`, `Libur` sebagai tidak hadir. |
| `created_at` | timestamptz |  | `now()` |  |

Diisi dari Data › Upload Jadwal Excel, dan ditulis juga oleh tab Kehadiran saat laporan dikirim (tambah, ubah status, atau hapus personel pada shift itu).

**Roster penugasan bantuan** (Data › Upload Jadwal Excel › *Upload Roster Penugasan*, PDF/Excel) **tidak mengubah** `jadwal_shift`. Hanya baris unit `T2 Safety & Security Electronic Services` yang diambil (`src/lib/utils/rosterPenugasan.ts`); `SP` dibaca sebagai shift `M`. Hasilnya disimpan di `master_configs` key `roster_penugasan_history` dan tampil sebagai bagian tersendiri di pesan Kehadiran.

#### `jadwal_pm`
Jadwal Preventive Maintenance; tampil di Rencana Kegiatan tab Kehadiran sesuai shift.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `bulan` | integer | ya |  |  |
| `tahun` | integer | ya |  |  |
| `lokasi` | text | ya |  |  |
| `titik` | text | ya | `'-'` |  |
| `jenis` | text | ya |  |  |
| `tipe` | text | ya |  |  |
| `kategori_pm` | text | ya |  | Misal `PM Bulanan`, `PM Mingguan`. |
| `shift` | text |  |  |  |
| `id_lokasi` | uuid |  |  | FK `lokasi`, `ON DELETE SET NULL`. |
| `id_titik` | uuid |  |  | FK `titik_lokasi`, `ON DELETE SET NULL`. |
| `id_tipe` | uuid |  |  | FK `tipe_peralatan`, `ON DELETE SET NULL`. |
| `created_at` | timestamptz |  | `now()` |  |

#### `jadwal_gac`
Jadwal General Annual Check; tampil di Rencana Kegiatan untuk semua shift. Migrasi: `supabase/migrations/20261031120000_jadwal_gac_and_preventive_locations.sql`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `bulan` | integer | ya |  | CHECK 1–12. |
| `tahun` | integer | ya |  |  |
| `lokasi` | text | ya |  |  |
| `titik` | text | ya | `'-'` |  |
| `jenis` | text | ya |  |  |
| `tipe` | text | ya |  |  |
| `id_lokasi` | uuid |  |  | FK `lokasi`, `ON DELETE SET NULL`. |
| `id_titik` | uuid |  |  | FK `titik_lokasi`, `ON DELETE SET NULL`. |
| `id_tipe` | uuid |  |  | FK `tipe_peralatan`, `ON DELETE SET NULL`. |
| `created_at` | timestamptz |  | `now()` |  |

### 3.3. Laporan

#### `laporan_operasional`
Log yang dibaca tab Report. Ditulis oleh tab **Perbaikan, Storing, Kegiatan, Kalibrasi**, dan entri manual di tab **Report**. Briefing, Initial Report, dan BA Serah Terima hanya dibagikan ke WhatsApp dan tidak disimpan di sini.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `shift` | varchar | ya |  | `PS` / `M`. |
| `jenis` | varchar | ya |  | `Perbaikan`, `Storing`, `Kegiatan`, `Kalibrasi`. |
| `waktu` | varchar |  | `'-'` |  |
| `lokasi` | varchar |  | `'-'` |  |
| `peralatan` | varchar |  | `'-'` |  |
| `kategori_maintenance` | varchar |  | `'CORRECTIVE'` |  |
| `uraian` | text |  | `'-'` |  |
| `tindak_lanjut` | text |  | `'-'` |  |
| `status` | varchar |  | `'Normal Operasi'` |  |
| `teknisi` | varchar |  | `'-'` |  |
| `foto_urls` | jsonb |  | `'[]'` | Array URL HTTPS foto/video. |
| `created_at` | timestamptz |  | `now()` |  |

* CHECK `chk_foto_urls_no_base64` menolak nilai yang memuat `data:image`.
* `saveOperationalLog` juga membuang URL selain `http(s)://` dan yang ≥ 500 karakter, serta mengabaikan simpan ganda yang identik dalam 10 detik.
* Trigger `laporan_operasional_queue_removed_media`: foto yang dilepas saat laporan diedit masuk antrean hapus (job `foto_lama`).

#### `laporan_operasional_sampah`
Laporan yang dihapus, disimpan 7 hari sebelum dihapus permanen. Kolom laporan sama dengan `laporan_operasional`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `shift` | varchar | ya |  |  |
| `jenis` | varchar | ya |  |  |
| `waktu` | varchar |  | `'-'` |  |
| `lokasi` | varchar |  | `'-'` |  |
| `peralatan` | varchar |  | `'-'` |  |
| `kategori_maintenance` | varchar |  | `'CORRECTIVE'` |  |
| `uraian` | text |  | `'-'` |  |
| `tindak_lanjut` | text |  | `'-'` |  |
| `status` | varchar |  | `'Normal Operasi'` |  |
| `teknisi` | varchar |  | `'-'` |  |
| `foto_urls` | jsonb |  | `'[]'` |  |
| `created_at` | timestamptz |  | `now()` |  |
| `deleted_at` | timestamptz | ya | `now()` |  |
| `deleted_by` | uuid |  |  | Pengguna yang menghapus; kosong bila tanpa login. |
| `deleted_by_email` | text |  |  |  |
| `job_id` | uuid | ya |  | FK `storage_cleanup_jobs`, `ON DELETE CASCADE`. |

#### `laporan_checklist`
Ringkasan kelaikan per tanggal dan shift. **UNIQUE** (`tanggal`, `shift`), ditulis dengan upsert. Hanya ditulis tab **Checklist** saat checklist dibagikan. Dinas malam pukul 00.00–07.59 dihitung sebagai tanggal kemarin (`getChecklistSummaryTarget`).

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `shift` | varchar | ya |  |  |
| `summary` | jsonb | ya | `'[]'` | Tujuh baris: `[{ no, nama, total, operasi, rusak, persenOperasi, persenRusak }]`. |
| `created_at` | timestamptz |  | `now()` |  |

#### `laporan_checklist_manual`
Hasil edit manual Total/Off di tab Report. **UNIQUE** (`tanggal`, `shift`). Dipisah dari `laporan_checklist` supaya membagikan Checklist tidak menimpa angka yang sudah diedit. Migrasi: `supabase/migrations/20261115150000_laporan_checklist_manual.sql`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `tanggal` | date | ya |  |  |
| `shift` | varchar | ya |  |  |
| `summary` | jsonb | ya | `'[]'` | Bentuknya sama dengan `laporan_checklist.summary`. |
| `created_at` | timestamptz |  | `now()` | Diperbarui setiap simpan. |

> **Aturan baca di tab Report** (`fetchChecklistSummary`): untuk tanggal dan shift yang dibuka, edit manual menang; bila belum ada, dipakai data Checklist. Bila tidak ada baris tepat, dipakai baris terbaru pada tanggal itu, lalu baris terbaru di seluruh database.

### 3.4. Preventive

#### `prima_assets`
Salinan daftar peralatan PRIMA Terminal 2 (27 Des 2026: 172 aset, 170 aktif). Dikelola pengguna login di Data › Peralatan Preventive.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `equipment_number` | text | ya |  | **PK**, pola `ESE` + 12 angka, sama dengan Equipment Number PRIMA. |
| `name` | text | ya |  |  |
| `asset_type` | text | ya |  | CHECK 7 jenis: ACCESS CONTROL SYSTEM, BODY SCANNER, ETD DESKTOP, HANDHELD METAL DETECTOR, WALK THROUGH METAL DETECTOR, X-RAY BAGASI, X-RAY KABIN. Sama dengan nama folder Cloudinary. |
| `terminal` | text | ya | `'Terminal 2'` |  |
| `location_group` | text | ya | `'Lokasi belum terpetakan'` | Lokasi hasil parse nama. |
| `location_override` | text |  |  | Koreksi lokasi; dipakai juga untuk menandai aset di gudang. |
| `periods` | text[] | ya | `'{}'` | Kode jadwal PRIMA; Daily/Weekly/Monthly = `D`/`W`/`M`. |
| `active` | boolean | ya | `true` | Aset nonaktif tidak tampil. Aset tidak dihapus karena dirujuk log foto. |
| `synced_at` | timestamptz | ya | `now()` |  |
| `qr_target` | text |  |  | **UNIQUE**. Isi QR code peralatan (tautan OPTIMA). |
| `group_id` | uuid |  |  | FK `preventive_groups`, `ON DELETE SET NULL`. |

#### `preventive_groups`
Group Asset (27 Des 2026: 14 group). Nama unik tanpa membedakan huruf besar/kecil.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `name` | text | ya |  | 1–80 karakter. |
| `sort_order` | integer | ya | `0` |  |
| `qr_public_id` | text |  |  | **UNIQUE**, di folder Cloudinary `PRIMA/QR CODE/GROUP ASSET/`. Group tanpa QR tidak bisa menerima foto. |
| `qr_target` | text |  |  | **UNIQUE**. Isi QR group. |
| `created_at` | timestamptz | ya | `now()` |  |

#### `preventive_photo_log`
**PK** (`period`, `equipment_number`, `period_key`, `photo_index`): sampai 10 foto per aset per periode.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `period` | text | ya |  | `DAILY`, `WEEKLY`, `MONTHLY`. |
| `equipment_number` | text | ya |  | FK `prima_assets`. |
| `period_key` | date | ya |  | Tanggal awal periode. |
| `public_id` | text | ya |  |  |
| `secure_url` | text | ya |  |  |
| `cloudinary_version` | bigint | ya |  |  |
| `uploaded_at` | timestamptz | ya | `now()` |  |
| `photo_index` | smallint | ya | `1` | 1–10. Server memilih nomor terkecil yang belum terpakai. |

#### `preventive_group_photo_log`
**PK** (`period`, `group_id`, `period_key`, `photo_index`).

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `period` | text | ya |  | `DAILY`, `WEEKLY`, `MONTHLY`. |
| `group_id` | uuid | ya |  | FK `preventive_groups`, `ON DELETE CASCADE`. |
| `period_key` | date | ya |  |  |
| `photo_index` | smallint | ya | `1` | 1–10. |
| `public_id` | text | ya |  |  |
| `secure_url` | text | ya |  |  |
| `cloudinary_version` | bigint | ya |  |  |
| `uploaded_at` | timestamptz | ya | `now()` |  |

Aturan bersama kedua log:

* Status "Tersimpan" = ada baris untuk kunci periode berjalan. Reset pukul 07.00 WIB terjadi karena kuncinya berganti, bukan karena cron.
* **Tulis hanya dari server** lewat `record_preventive_photo()` dan `record_preventive_group_photo()`; keduanya tidak dapat dipanggil dengan kunci anon maupun pengguna login.
* `preventive_operational_day()`, `preventive_period_key()`, `preventive_current_keys()` menghitung periode. Logikanya sama dengan `src/lib/utils/preventivePeriod.ts` dan dijaga tes paritas.

### 3.5. Sparepart

#### `spareparts`
Tidak menyimpan jumlah stok; stok dihitung dari `stock_mutations`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `sku` | varchar | ya |  | **UNIQUE**. |
| `name` | varchar | ya |  |  |
| `description` | text |  |  |  |
| `id_tipe` | uuid |  |  | FK `tipe_peralatan`, `ON DELETE SET NULL`. |
| `unit` | varchar |  | `'PCS'` |  |
| `minimum_stok` | integer | ya | `1` | CHECK ≥ 0. |
| `lokasi` | varchar |  |  |  |
| `mtbf_days` | integer |  | `180` |  |
| `last_replaced_at` | timestamptz |  |  |  |
| `created_at` | timestamptz |  | `now()` |  |
| `updated_at` | timestamptz |  | `now()` |  |
| `rack` | varchar |  |  |  |

#### `sparepart_compatibility`
**UNIQUE** (`sparepart_id`, `id_tipe`).

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `sparepart_id` | uuid | ya |  | FK `spareparts`, `ON DELETE CASCADE`. |
| `id_tipe` | uuid | ya |  | FK `tipe_peralatan`, `ON DELETE CASCADE`. |
| `is_primary` | boolean |  | `true` |  |
| `created_at` | timestamptz |  | `now()` |  |

#### `stock_mutations`
Trigger `stock_mutations_pakai_wajib_unit` memeriksa mutasi `Pakai`.

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `sparepart_id` | uuid | ya |  | FK `spareparts`, `ON DELETE CASCADE`. |
| `unit_id` | uuid |  |  | FK `unit_peralatan`, `ON DELETE SET NULL`. |
| `personel_id` | uuid |  |  | FK `personel`, `ON DELETE SET NULL`. |
| `mutation_type` | varchar | ya |  | CHECK: `Masuk`, `Pakai`, `Bekas`, `Rusak`, `Serah Terima`. |
| `qty` | integer | ya |  | CHECK > 0. |
| `notes` | text |  |  |  |
| `created_at` | timestamptz |  | `now()` |  |
| `sumber` | varchar |  | `'VENDOR'` |  |
| `location` | varchar |  |  |  |
| `penerima` | text |  |  |  |
| `unit_penerima` | text |  |  |  |
| `stok_asal` | varchar |  |  | `baru`, `bekas`, `rusak`, atau kosong; kombinasi yang sah bergantung pada `mutation_type`. |
| `stok_tujuan` | varchar |  |  | Sama seperti `stok_asal`. |
| `lokasi_id` | uuid |  |  | FK `lokasi`, `ON DELETE SET NULL`. |
| `titik_id` | uuid |  |  | FK `titik_lokasi`, `ON DELETE SET NULL`. |
| `lokasi_manual` | text |  |  |  |
| `titik_manual` | text |  |  |  |
| `unit_manual` | text |  |  |  |
| `evidence_urls` | text[] |  |  | Maksimal 10 URL. |

**View `current_stock`** (`id`, `sku`, `name`, `stok_aktual`, `stok_bekas`, `stok_rusak`) menjumlahkan mutasi per kondisi stok. Ini sumber jumlah stok yang memperhitungkan kelima jenis mutasi.

### 3.6. Pembersihan penyimpanan

#### `storage_cleanup_jobs`
| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `kind` | text | ya |  | CHECK: `rentang`, `satuan`, `foto_lama`. |
| `range_from` | date |  |  |  |
| `range_to` | date |  |  |  |
| `jenis` | text[] |  |  |  |
| `row_count` | integer | ya | `0` |  |
| `status` | text | ya | `'sampah'` | CHECK: `sampah`, `dipulihkan`, `mengosongkan`, `sebagian`, `dikosongkan`. |
| `created_at` | timestamptz | ya | `now()` |  |
| `created_by` | uuid |  |  |  |
| `created_by_email` | text |  |  |  |
| `purge_after` | timestamptz | ya | `(now() + '7 days')` | Waktu paling awal boleh dikosongkan. |
| `restored_at` | timestamptz |  |  |  |
| `purged_at` | timestamptz |  |  |  |
| `media_total` | integer |  |  |  |
| `media_deleted` | integer |  |  |  |
| `media_kept` | integer |  |  |  |
| `media_missing` | integer |  |  |  |
| `media_failed` | integer |  |  |  |

#### `storage_cleanup_items`
**PK** (`job_id`, `url`).

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `job_id` | uuid | ya |  | FK `storage_cleanup_jobs`, `ON DELETE CASCADE`. |
| `url` | text | ya |  |  |
| `status` | text | ya | `'menunggu'` | CHECK: `menunggu`, `dihapus`, `dipakai_laporan_lain`, `tidak_ada`, `gagal`, `dilewati`. |
| `error` | text |  |  |  |
| `updated_at` | timestamptz | ya | `now()` |  |

**Alur hapus.** Laporan yang dihapus pindah ke Sampah (`trash_report_range()` atau `trash_report_rows()`) dan bisa dipulihkan (`restore_trash_job()`) sebelum dikosongkan. Setelah 7 hari, fungsi terjadwal `netlify/functions/purge-trash.mts` (setiap hari 03.17 WIB) menghapusnya permanen beserta berkas di Cloudinary dan Supabase Storage.

**Berkas yang masih dirujuk tidak dihapus.** Daftar tempat rujukan ada di fungsi `referenced_media_urls()`. **Tabel atau kolom baru yang menyimpan URL media wajib ditambahkan ke fungsi itu dan ke `preview_report_range()`**; bila tidak, berkasnya bisa ikut terhapus.

### 3.7. `master_configs`

| Kolom | Tipe | Wajib | Default | Keterangan |
|---|---|---|---|---|
| `id` | uuid | ya | `gen_random_uuid()` |  |
| `key` | text | ya |  | **UNIQUE**. |
| `value` | jsonb | ya |  | Isi sesuai key, lihat bagian 4. |
| `updated_at` | timestamptz |  | `now()` |  |

---

## 4. Isi `master_configs`

| Key | Bentuk | Dipakai untuk |
|---|---|---|
| `master_api_t2`, `master_om_ias_t2` | array | Daftar personel per unit |
| `master_checklist` | array blok | Isi tab Checklist (4.1) |
| `checklist_active_toggles` | `{ toggles: {...} }` | Toggle checklist bersama antar perangkat (4.2) |
| `checklist_shift_data` | `{ shiftKey, updatedAt, supervisorMap, ... }` | Supervisor dan jam dari Storing untuk Checklist pada shift berjalan |
| `master_tip_hidden` | array string | Unit yang disembunyikan dari tab TIP (4.3) |
| `tip_data_<Bulan>_<Tahun>` | `{ lastSaved, items }` | Centang TIP per bulan (4.4) |
| `pm_display_settings` | `{ types, categories }` | Jenis dan kategori PM yang tampil di Kehadiran |
| `roster_penugasan_history` | `{ items: [...] }` | Riwayat roster penugasan bantuan |
| `briefing_spareparts` | array | Sparepart yang tampil di Briefing |
| `cloudinary_config` | object | Cloud name dan upload preset untuk semua pengguna |

Kode juga mengenal `master_storing_equip`, `master_storing_loc_ac`, dan `master_storing_loc_default`; per 27 Des 2026 belum ada barisnya, sehingga dipakai nilai bawaan `src/lib/data/masterData.ts`.

### 4.1. `master_checklist`
```json
[
  {
    "type": "location",
    "title": "PSCP D",
    "summary": "TOTAL PERALATAN PSCP & TRANSFER DESK D",
    "categories": [{ "items": ["X-Ray Rapiscan 620DV (No1)"] }]
  }
]
```
Cuplikan; blok sebenarnya punya kolom lain. Bentuk lengkapnya ada di `src/lib/utils/checklistEditor.ts`.

### 4.2. `checklist_active_toggles`
Kunci toggle = `<judul blok>|<nama kategori>|<nomor urut item, mulai 0>`.
```json
{ "toggles": { "PSCP D|A. X-RAY|0": true } }
```

### 4.3. `master_tip_hidden`
Larik kunci unit yang **disembunyikan**; kosong = semua X-Ray tampil. Kunci: `<judul lokasi huruf kecil, spasi jadi _>-<teks dalam kurung pada nama item, atau No1>`. Daftar unit diturunkan dari kategori X-RAY di `master_checklist` oleh `src/lib/utils/tipEquipment.ts`.
```json
["breakdown-Belt 15", "breakdown-Belt 16"]
```

### 4.4. `tip_data_<Bulan>_<Tahun>`
Nama bulan dalam bahasa Indonesia, misal `tip_data_November_2026`. Unit yang sudah disimpan dikunci.
```json
{ "lastSaved": "<waktu simpan>", "items": { "hbscp-1.1": { "checked": true, "locked": true } } }
```

---

## 5. Fungsi Database

| Fungsi | Dipanggil oleh | Akses |
|---|---|---|
| `preventive_current_keys()` | tab Preventive | publik |
| `record_preventive_photo()`, `record_preventive_group_photo()` | server function Preventive | hanya server |
| `ganti_generator()` | tab Perbaikan, Kegiatan | publik |
| `isi_generator_awal()`, `koreksi_generator()` | tab Generator, Data | wajib login |
| `trash_report_rows()` | hapus entri di tab Report | publik |
| `report_storage_overview()`, `preview_report_range()`, `trash_report_range()`, `restore_trash_job()` | Data › Storage | wajib login |
| `begin_purge_job()`, `finish_purge_job()`, `referenced_media_urls()` | pengosongan Sampah | hanya server |

**Supabase Realtime.** Tab Checklist menyinkronkan toggle dan data shift lewat pesan **broadcast**. Kode juga berlangganan `postgres_changes`, tetapi per 27 Des 2026 tidak ada tabel di publikasi `supabase_realtime`, jadi jalur itu tidak mengirim apa pun.

**Storage.** Bucket `dokumentasi` bersifat publik, tanpa batas ukuran atau jenis berkas di tingkat bucket. Aplikasi menyimpan berkas cadangan di `uploads/{timestamp}_{nama}`.

---

## 6. `localStorage`

| Key | Isi |
|---|---|
| `sses_cloudinary_cloud_name` | Cloud Name Cloudinary |
| `sses_cloudinary_upload_preset` | Unsigned Upload Preset |

Sesi login disimpan oleh `@supabase/supabase-js`.
