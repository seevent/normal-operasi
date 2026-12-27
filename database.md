# Database & Data Schema Specification
## SSES T2 Generator Laporan Operasional

---

## 1. Ringkasan Arsitektur Data

Aplikasi **SSES T2 Generator Laporan** menerapkan arsitektur data multi-tier:

1. **Cloud Database (Supabase PostgreSQL)**: Menyimpan master data terstruktur, relasi peralatan-lokasi, data personel, jadwal shift, catatan performa TIP, log kegiatan operasional, dan ringkasan kelaikan peralatan.
2. **Cloud Media Storage (Cloudinary Global CDN)**: Penyimpanan foto lampiran laporan operasional terkompresi (~150–250 KB) via Unsigned Upload Preset dengan CDN berkecepatan tinggi (~300–600ms).
3. **Local Storage Fallback**: Menyimpan draf formulir pengguna dan data master lokal di peramban pengguna (*offline resilience*).

---

## 2. Diagram Relasi Entitas (ERD - Supabase PostgreSQL & Storage)

```mermaid
erDiagram
    JENIS_PERALATAN ||--o{ TIPE_PERALATAN : "memiliki"
    LOKASI ||--o{ TITIK_LOKASI : "memiliki"
    
    TIPE_PERALATAN ||--o{ PENEMPATAN_PERALATAN : "ditempatkan di"
    LOKASI ||--o{ PENEMPATAN_PERALATAN : "lokasi penempatan"
    TITIK_LOKASI ||--o{ PENEMPATAN_PERALATAN : "titik penempatan"

    UNIT_KERJA ||--o{ PERSONEL : "mewadahi"
    PERSONEL ||--o{ JADWAL_SHIFT : "memiliki jadwal"

    LAPORAN_OPERASIONAL {
        uuid id PK
        date tanggal
        string shift
        string jenis
        string lokasi
        string peralatan
        string kategori_maintenance
        text uraian
        text tindak_lanjut
        string status
        string teknisi
        jsonb foto_urls "URL HTTPS only (chk_foto_urls_no_base64)"
        timestamp created_at
    }

    LAPORAN_CHECKLIST {
        uuid id PK
        date tanggal "UK (tanggal, shift)"
        string shift "UK (tanggal, shift)"
        jsonb summary
        timestamp created_at
    }

    MASTER_CONFIGS {
        uuid id PK
        string config_key UK
        jsonb config_value
        timestamp updated_at
    }

    STORAGE_BUCKET_DOKUMENTASI {
        string bucket_id "dokumentasi"
        string file_name "{timestamp}_{name}.jpg"
        boolean is_public true
    }

    STORAGE_BUCKET_DOKUMENTASI ||--o{ LAPORAN_OPERASIONAL : "menyimpan foto lampiran"
```

---

## 3. Spesifikasi Skema Tabel PostgreSQL (Supabase)

### 3.1. Tabel `jenis_peralatan`
Menyimpan kategori/jenis umum peralatan keamanan di bandara.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik jenis peralatan. |
| `nama_jenis` | `VARCHAR(100)` | **NOT NULL** | Nama jenis (misal: X-Ray, WTMD, Body Scanner, ETD, HHMD, Access Control). |
| `deskripsi` | `TEXT` | NULL | Penjelasan tambahan jenis peralatan. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembuatan data. |

---

### 3.2. Tabel `tipe_peralatan`
Menyimpan merk, tipe, atau varian spesifik dari suatu jenis peralatan.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik tipe peralatan. |
| `id_jenis` | `UUID` / `BIGINT` | **FK** | Referensi ke `jenis_peralatan(id)`. |
| `nama` / `nama_tipe` | `VARCHAR(150)` | **NOT NULL** | Nama merk/tipe (misal: Rapiscan 620DV, Smiths Heimann, Nuctech). |
| `varian` | `VARCHAR(50)` | NULL | Varian peralatan (misal: `Cabin`, `Bagasi`, `Dekstop`, `Portable`). |
| `brand` | `VARCHAR(100)` | NULL | Merk manufaktur. |
| `spesifikasi` | `TEXT` | NULL | Catatan spesifikasi teknis peralatan. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembuatan data. |

---

### 3.3. Tabel `lokasi`
Menyimpan daftar nama lokasi atau area utama di Terminal 2 Bandara Soekarno-Hatta.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik lokasi. |
| `nama_lokasi` | `VARCHAR(150)` | **NOT NULL** | Nama lokasi (misal: PSCP D, HBSCP E, SSCP F, Umrah, Arrival Hall F). |
| `kode_lokasi` | `VARCHAR(50)` | NULL | Kode singkat area/lokasi. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembuatan data. |

---

### 3.4. Tabel `titik_lokasi`
Menyimpan nomor titik atau gate spesifik dari suatu lokasi area.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik titik lokasi. |
| `id_lokasi` | `UUID` / `BIGINT` | **FK** | Referensi ke `lokasi(id)`. |
| `nomor_titik` | `VARCHAR(50)` | **NOT NULL** | Nomor titik (misal: Titik 1, Gate 2, Line 3, Pos 5). |
| `keterangan` | `TEXT` | NULL | Catatan khusus posisi titik. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembuatan data. |

---

### 3.5. Tabel Pivot `penempatan_peralatan`
Menghubungkan tipe peralatan dengan lokasi dan titik penempatannya secara relasional dinamis.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik penempatan. |
| `id_tipe` | `UUID` / `BIGINT` | **FK** | Referensi ke `tipe_peralatan(id)`. |
| `id_lokasi` | `UUID` / `BIGINT` | **FK** | Referensi ke `lokasi(id)`. |
| `id_titik` | `UUID` / `BIGINT` | **FK** | Referensi ke `titik_lokasi(id)`. |
| `status` | `VARCHAR(50)` | DEFAULT `'Aktif'` | Status operasional penempatan (Aktif / Storing / Non-Aktif). |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pemasangan/pencatatan. |

---

### 3.6. Tabel `unit_peralatan`
Menyimpan inventaris unit fisik peralatan per nomor seri (SN) dan status operasionalnya.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` | **PK** | Identifier unik unit peralatan. |
| `id_tipe` | `UUID` / `BIGINT` | **FK** | Referensi ke `tipe_peralatan(id)`. |
| `sn` | `VARCHAR(100)` | NULL | Nomor Seri (*Serial Number*) unit peralatan. |
| `no_sertifikasi` | `VARCHAR(100)` | NULL | Nomor sertifikasi kelaikan operasi. |
| `tahun_instalasi` | `VARCHAR(10)` | NULL | Tahun pemasangan unit di bandara. |
| `ampere` | `VARCHAR(20)` | NULL | Konsumsi/kapasitas daya listrik (Ampere). |
| `milik` | `VARCHAR(50)` | DEFAULT `'API'` | Kepemilikan aset (API / OM / IAS / Custom). |
| `status` | `VARCHAR(50)` | DEFAULT `'operasi'` | Status (operasi / backup / rusak / storing / scrap). |
| `catatan` | `TEXT` | NULL | Catatan riwayat atau kondisi khusus unit. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pencatatan unit. |
| `kode_sumber` | `TEXT` | NULL, UNIQUE | Kode sumber Bapeten unit X-Ray (tanda unit sudah didaftarkan ke Bapeten). Tidak wajib; berbeda dari `no_sertifikasi`. **1 kode = 1 unit**: indeks unik `unit_peralatan_kode_sumber_unique` pada `upper(btrim(kode_sumber))`; teks kosong ditolak constraint (`null` bila tidak diisi). Diisi di tab Data › Unit Peralatan atau Penempatan Mesin › Edit Unit (field tampil bila jenis = X-Ray). Tidak masuk pesan WA. Migrasi `supabase/migrations/20261210120000_generator_unit.sql`. |
| `foto_url` | `TEXT` | NULL | Foto unit (Cloudinary folder `SSES_T2_Dokumentasi/Unit`). Diisi di tab Data › Unit Peralatan; tampil di detail unit tab Peralatan. |
| `foto_sn_url` | `TEXT` | NULL, CHECK `^https://` | Foto label/plat S/N unit X-Ray (opsional; field tampil bila jenis = X-Ray). Diisi di tab Data › Unit Peralatan; tampil sebagai foto kecil di baris Serial number detail unit tab Peralatan. Ikut di `referenced_media_urls()` dan `preview_report_range()`. Migrasi `supabase/migrations/20261220120000_unit_foto_sn_dan_koreksi_generator.sql`. |

---

### 3.7. Tabel `spareparts`
Menyimpan inventaris komponen suku cadang dan konfigurasi item pembahasan briefing.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` | **PK** | Identifier unik sparepart. |
| `name` | `VARCHAR(150)` | **NOT NULL** | Nama komponen sparepart. |
| `sku` | `VARCHAR(100)` | NULL | Kode part number / SKU inventaris. |
| `id_tipe` | `UUID` / `BIGINT` | **FK** | Kompatibilitas dengan `tipe_peralatan(id)`. |
| `qty` | `INTEGER` | DEFAULT `0` | Jumlah stok tersedia. |
| `satuan` | `VARCHAR(30)` | DEFAULT `'Pcs'` | Satuan barang (Pcs, Set, Roll, Meter, dll.). |
| `lokasi_rak` | `VARCHAR(100)` | NULL | Posisi penyimpanan di gudang/workshop. |
| `in_briefing` | `BOOLEAN` | DEFAULT `false` | Menentukan apakah tampil di tab Briefing Unit. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu penambahan sparepart. |

---

### 3.8. Tabel `unit_kerja`
Menyimpan daftar unit kerja operasional.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik unit kerja. |
| `nama_unit` | `VARCHAR(100)` | **NOT NULL** | Nama unit (misal: API T2, OM/IAS T2). |
| `deskripsi` | `TEXT` | NULL | Keterangan tugas unit kerja. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembuatan data. |

---

### 3.9. Tabel `personel`
Menyimpan data anggota personel teknisi SSES T2.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik personel. |
| `nama` | `VARCHAR(150)` | **NOT NULL** | Nama lengkap personel. |
| `nik` | `VARCHAR(50)` | NULL | Nomor Induk Karyawan / NIK personel. |
| `phone` | `VARCHAR(20)` | NULL | Nomor WhatsApp / kontak. |
| `id_unit` | `UUID` / `BIGINT` | **FK** | Referensi ke `unit_kerja(id)`. |
| `jabatan` | `VARCHAR(100)` | NULL | Jabatan struktural (Manager, Supervisor, Engineer, Team Leader, Teknisi, dll.). |
| `role` | `VARCHAR(50)` | DEFAULT `'Teknisi'`| Peran otorisasi (Teknisi / Leader / Admin). |
| `status` | `VARCHAR(20)` | DEFAULT `'Aktif'` | Status keanggotaan. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pendaftaran. |

---

### 3.10. Tabel `jadwal_shift`
Menyimpan alokasi jadwal shift harian personel teknisi yang dapat diunggah dari berkas Excel.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik jadwal shift. |
| `tanggal` | `DATE` | **NOT NULL** | Tanggal tugas shift (YYYY-MM-DD). |
| `id_personel` | `UUID` / `BIGINT` | **FK** | Referensi ke `personel(id)`. |
| `shift` | `VARCHAR(20)` | **NOT NULL** | Kode shift (PS / Pagi / Siang / M / Malam / Off / Cuti / Special). |
| `status_kehadiran` | `TEXT` | DEFAULT `'Hadir'` | Status presensi personel (`Hadir`, `Izin`, `Sakit`, `Dinas Luar`). |

**Roster penugasan bantuan** (Data › Upload Jadwal Excel › *Upload Roster Penugasan*): roster PDF/Excel dari unit lain diunggah apa adanya; hanya baris unit `T2 Safety & Security Electronic Services` yang diambil (`src/lib/utils/rosterPenugasan.ts`). `SP` = shift `M`, `PS` = shift `PS`. Roster **tidak mengubah** `jadwal_shift`; jadwal hanya dibaca untuk pratinjau (sesuai jadwal / di luar jadwal / beda shift / tidak hadir). Penugasan terpilih disimpan di `master_configs` key `roster_penugasan_history` (`{ items: RiwayatRoster[] }`) dan tampil di pesan Laporan Dinas Tab Kehadiran sebagai bagian `*<judul> :*` (default `*Bantuan Umroh SV :*`) diikuti `- Nama Personel`, setelah Personel OM IASS T2. Menghapus entri di histori menghapus bagian tersebut.
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pencatatan. |

---

### 3.11. Tabel `master_configs` (JSONB)
Menyimpan konfigurasi fleksibel dan data agregat dalam format JSONB.

| Nama Kolom | Tipe Data | Kunci | Keterangan |
|---|---|---|---|
| `id` | `UUID` | **PK** | Identifier unik konfigurasi. |
| `config_key` | `VARCHAR(100)` | **UNIQUE** | Kunci identifikasi unik (misal: `checklist_config`, `storing_config`, `tip_performance_data`, `cloudinary_config`). |
| `config_value` | `JSONB` | **NOT NULL** | Payload JSON sesuai jenis `config_key`. |
| `updated_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu pembaruan konfigurasi terakhir. |

---

### 3.12. Tabel `laporan_operasional`
Menyimpan catatan kegiatan operasional harian teknisi (Perbaikan, Storing, Kegiatan, Kalibrasi) untuk sinkronisasi antar-shift dan rekapitulasi Shift Report.

| Nama Kolom | Tipe Data | Kunci / Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik log kegiatan. |
| `tanggal` | `DATE` / `VARCHAR(10)` | **NOT NULL** | Tanggal operasional log (YYYY-MM-DD). |
| `shift` | `VARCHAR(10)` | **NOT NULL** | Shift dinas log ('PS' / 'M'). |
| `jenis` | `VARCHAR(50)` | **NOT NULL** | Jenis kegiatan ('Perbaikan', 'Storing', 'Kegiatan', 'Kalibrasi'). |
| `waktu` | `VARCHAR(20)` | NULL | Jam pelaksanaan (HH:mm). |
| `lokasi` | `VARCHAR(150)` | NULL | Lokasi pelaksanaan. |
| `peralatan` | `VARCHAR(150)` | NULL | Nama jenis & tipe peralatan terkait. |
| `kategori_maintenance` | `VARCHAR(50)` | DEFAULT `'CORRECTIVE'` | Kategori pemeliharaan ('CORRECTIVE', 'PREVENTIVE', 'STORING', 'KEGIATAN'). |
| `uraian` | `TEXT` | NULL | Deskripsi masalah / uraian kegiatan. |
| `tindak_lanjut` | `TEXT` | NULL | Tindakan penanganan teknis / mitigasi. |
| `status` | `VARCHAR(50)` | DEFAULT `'Normal Operasi'` | Status akhir peralatan / kegiatan. |
| `teknisi` | `VARCHAR(150)` | NULL | Nama teknisi penanggung jawab dinas. |
| `foto_urls` | `JSONB` / `TEXT[]` | **CHECK (`chk_foto_urls_no_base64`)** | Array tautan URL foto HTTPS (Cloudinary Global CDN / Supabase Storage fallback). Check constraint memastikan string Base64 (`data:image`) ditolak. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Timestamp pembuatan record. |

> **Constraint Khusus**:
> ```sql
> ALTER TABLE laporan_operasional 
> ADD CONSTRAINT chk_foto_urls_no_base64 
> CHECK (foto_urls IS NULL OR foto_urls::text NOT LIKE '%data:image%');
> ```

> **Pembersihan foto**: laporan yang dihapus masuk Sampah 7 hari lalu dihapus permanen beserta fotonya (`supabase/migrations/20261029120000_storage_manager.sql`). Foto yang dilepas saat laporan diedit dicatat trigger `laporan_operasional_queue_removed_media` sebagai job `foto_lama` dan dihapus lewat jalur Sampah yang sama (`supabase/migrations/20261115130000_report_edit_photo_cleanup.sql`). Foto yang masih dirujuk tabel mana pun yang menyimpan URL media tidak dihapus: `laporan_operasional`, `laporan_operasional_sampah`, `preventive_photo_log`, `stock_mutations.evidence_urls`, `unit_peralatan.foto_url`, dan `generator_unit.foto_url` (daftarnya di fungsi `referenced_media_urls()`, `supabase/migrations/20261115140000_media_references_all_tables.sql`). Tabel baru yang menyimpan URL media harus ditambahkan ke fungsi itu dan ke `preview_report_range()`.

---

### 3.13. Tabel `laporan_checklist`
Menyimpan rekapitulasi ringkasan kelaikan peralatan (*serviceability summary*) per tanggal dan shift dinas.

| Nama Kolom | Tipe Data | Kunci / Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` / `BIGINT` | **PK** | Identifier unik laporan checklist. |
| `tanggal` | `DATE` / `VARCHAR(10)` | **UNIQUE (`tanggal, shift`)** | Tanggal checklist (YYYY-MM-DD). |
| `shift` | `VARCHAR(10)` | **UNIQUE (`tanggal, shift`)** | Shift dinas ('PS' / 'M'). |
| `summary` | `JSONB` | **NOT NULL** | Array objek ringkasan kelaikan (`[{ no, nama, total, operasi, rusak, persenOperasi, persenRusak }]`). |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu penyimpanan record. |

> **Constraint Khusus**:
> ```sql
> ALTER TABLE laporan_checklist 
> ADD CONSTRAINT uq_laporan_checklist_tanggal_shift UNIQUE (tanggal, shift);
> ```
> Memungkinkan operasi **atomic upsert** (`INSERT ... ON CONFLICT (tanggal, shift) DO UPDATE SET summary = EXCLUDED.summary`) dari browser.

> **Siapa yang menulis**: hanya tab **Checklist**, saat checklist dibagikan (hitungan dari daftar checklist). Disimpan pada tanggal & shift operasional yang sama dengan yang dibuka di tab Report: dinas malam pukul 00:00–07:59 dihitung sebagai tanggal kemarin (`getChecklistSummaryTarget`). Hasil edit manual di tab Report **tidak** ditulis ke sini, lihat 3.14.

---

### 3.14. Tabel `laporan_checklist_manual`
Hasil edit manual jumlah **Total** dan **Off** peralatan pada Diagram Serviceability di tab Report, satu baris per tanggal dan shift. Dipisahkan dari `laporan_checklist` supaya membagikan Checklist tidak menimpa angka yang sudah diedit.

| Nama Kolom | Tipe Data | Kunci / Constraint | Keterangan |
|---|---|---|---|
| `id` | `UUID` | **PK**, DEFAULT `gen_random_uuid()` | Identifier unik. |
| `tanggal` | `DATE` | **UNIQUE (`tanggal, shift`)** | Tanggal laporan yang dibuka di tab Report. |
| `shift` | `VARCHAR` | **UNIQUE (`tanggal, shift`)** | Shift dinas ('PS' / 'M'). |
| `summary` | `JSONB` | **NOT NULL** | Array ringkasan yang sama bentuknya dengan `laporan_checklist.summary`. |
| `created_at` | `TIMESTAMPTZ` | DEFAULT `now()` | Waktu penyimpanan terakhir (diperbarui pada setiap simpan). |

RLS: `SELECT`, `INSERT`, `UPDATE` untuk `anon` dan `authenticated` (tab Report dipakai tanpa login); tidak ada kebijakan `DELETE`. Migrasi: `supabase/migrations/20261115150000_laporan_checklist_manual.sql`.

> **Aturan baca di tab Report** (`fetchChecklistSummary`): untuk tanggal & shift yang dibuka, **edit manual menang**; bila belum ada, dipakai data Checklist. Bila tidak ada baris tepat, dipakai baris terbaru pada tanggal itu, lalu baris terbaru di seluruh database (yang lebih baru antara tabel manual dan Checklist). Hasil edit manual berupa potret seluruh tujuh baris pada saat diedit.

---

### 3.15. Tabel `prima_assets` (Preventive)
Salinan daftar peralatan PRIMA Terminal 2 (172 aset). Disinkronkan dari PRIMA oleh pemelihara; pengguna login juga dapat menambah/mengubah peralatan di tab Data > **Peralatan Preventive**.

| Nama Kolom | Tipe Data | Keterangan |
|---|---|---|
| `equipment_number` | `TEXT` **PK** | Pola `^ESE[0-9]{12}$`, sama dengan Equipment Number di PRIMA. |
| `name` | `TEXT` | Nama peralatan. |
| `asset_type` | `TEXT` | Salah satu dari 7 jenis (ACCESS CONTROL SYSTEM, BODY SCANNER, ETD DESKTOP, HANDHELD METAL DETECTOR, WALK THROUGH METAL DETECTOR, X-RAY BAGASI, X-RAY KABIN); sama dengan nama folder Cloudinary. |
| `terminal`, `location_group`, `location_override` | `TEXT` | Lokasi hasil parse nama; `location_override` boleh diisi pengguna login untuk koreksi. |
| `periods` | `TEXT[]` | Kode jadwal PRIMA (D, W, M, …); Daily/Weekly/Monthly memakai D/W/M. |
| `active` | `BOOLEAN` | Aset nonaktif tidak tampil. |
| `qr_target` | `TEXT` **UNIQUE** | Isi QR code peralatan (tautan OPTIMA `.../equipment/activity/{uuid}`), hasil decode gambar `PRIMA/QR CODE/{TIPE}/{NO}_{Nama}` di Cloudinary. Unik: satu QR hanya untuk satu peralatan. Diisi saat QR diunggah atau lewat tombol **Periksa QR**. |

RLS: `SELECT` untuk `anon` & `authenticated`. Pengguna login boleh `INSERT` dan `UPDATE` (semua kolom kecuali `equipment_number` dan `synced_at`); tidak ada `DELETE` karena `preventive_photo_log` merujuk nomor equipment, aset cukup dinonaktifkan. Gambar QR diunggah lewat tiket bertanda tangan `getPreventiveQrUploadTicket` (wajib login; berkas QR lama peralatan yang sama ditimpa). Migrasi: `supabase/migrations/20261113120000_prima_assets_manage_and_qr_target.sql`.

### 3.17. Tabel `generator_unit` (generator X-Ray per unit)
Satu baris per **pemasangan** generator pada posisi `Vertikal` / `Horizontal` sebuah unit X-Ray (jenis `X-Ray`; Mirroring X-Ray tidak termasuk). Baris aktif = `dilepas_pada IS NULL`; baris yang sudah dilepas menjadi riwayat. Migrasi: `supabase/migrations/20261210120000_generator_unit.sql`.

| Kolom | Keterangan |
|---|---|
| `id_unit` | FK `unit_peralatan(id)` ON DELETE CASCADE. |
| `posisi` | `Vertikal` / `Horizontal`. |
| `serial_number`, `sn_tabung` | S/N generator (wajib) dan S/N tabung (opsional). S/N tabung tidak masuk pesan WA. |
| `foto_url` | Foto generator (wajib, `https://`; Cloudinary folder `SSES_T2_Dokumentasi/Generator`). Ikut di `referenced_media_urls()` dan `preview_report_range()`. |
| `dipasang_pada`, `dipasang_kembali`, `sumber`, `id_laporan`, `teknisi` | Waktu pasang; `true` bila S/N pernah terpasang di posisi yang sama unit ini; `perbaikan` / `kegiatan` / `data_awal`; FK `laporan_operasional` (SET NULL). |
| `riwayat_koreksi` | `JSONB` array, default `[]`. Satu entri per koreksi lewat `koreksi_generator()`: `{pada, oleh (auth.uid), sn_lama, foto_lama, sn_baru, foto_baru, tabung_lama, tabung_baru}` (dua terakhir sejak `20261227120000_koreksi_sn_tabung.sql`). `foto_lama` ikut di `referenced_media_urls()` dan `preview_report_range()`. Migrasi `supabase/migrations/20261220120000_unit_foto_sn_dan_koreksi_generator.sql`. |
| `dilepas_pada`, `kondisi_dilepas`, `catatan_dilepas`, `dipindah_ke_unit`, `dilepas_oleh_laporan` | Diisi saat dilepas. `kondisi_dilepas` ∈ `Rusak` / `Normal` / `Dipindah` (S/N dipasang di unit lain). Catatan opsional dari form menempel di generator **lama**. |

* Indeks unik parsial: satu generator aktif per (`id_unit`, `posisi`) dan satu baris aktif per S/N (`upper(btrim(serial_number))`).
* RLS: `SELECT` untuk `anon` & `authenticated`; tidak ada hak tulis tabel. **Tulis hanya lewat fungsi** `SECURITY DEFINER`:
  * `ganti_generator(p_unit, p_items jsonb, p_id_laporan, p_teknisi, p_sumber)` — dipanggil tab Perbaikan/Kegiatan setelah laporan tersimpan (anon boleh `EXECUTE`). 1–2 item `{posisi, sn, sn_tabung, foto_url, kondisi_lama, catatan}` dalam satu transaksi: S/N yang aktif di unit lain dilepas sebagai `Dipindah`, generator lama di posisi tujuan dilepas dengan kondisi & catatannya, lalu baris baru disisipkan. Kirim ulang dengan laporan & S/N yang sama tidak mencatat dua kali.
  * `isi_generator_awal(p_unit, p_posisi, p_sn, p_foto_url, p_sn_tabung)` — hanya `authenticated` (admin), untuk generator yang sudah terpasang sebelum fitur ada; hanya untuk posisi yang belum tercatat. Juga dipanggil form Data › Unit Peralatan saat posisi belum tercatat diisi S/N + foto.
  * `koreksi_generator(p_id, p_sn, p_foto_url, p_sn_tabung default null)` — hanya `authenticated` (admin), dari form edit unit di tab Data. `p_sn_tabung`: `null` = tidak diubah, `''` = dikosongkan. Form mewajibkan S/N dan foto generator di kedua posisi. **Koreksi data** (salah ketik S/N, S/N tabung, foto kurang jelas) pada baris yang masih terpasang; baris yang sudah dilepas ditolak. S/N yang sedang aktif di unit/posisi lain ditolak. Nilai lama dicatat di `riwayat_koreksi`; tanpa perubahan tidak menambah entri. Penggantian generator tetap lewat `ganti_generator()`.
* Dibaca oleh tab Generator, form Ganti Generator (Perbaikan/Kegiatan), tab Data (S/N & foto generator, koreksi lewat Edit), dan detail unit tab Peralatan lewat `src/store/useGeneratorStore.ts`.

---

### 3.16. Tabel `preventive_photo_log` dan fungsi periode
Satu baris per (`period`, `equipment_number`, `period_key`): `period` ∈ DAILY/WEEKLY/MONTHLY, `period_key` = tanggal awal periode, `public_id`, `secure_url`, `cloudinary_version`, `uploaded_at`. PK `(period, equipment_number, period_key)`. Status "tersimpan" di UI = ada baris untuk kunci periode berjalan; reset 07.00 terjadi karena kunci berganti (tanpa cron).

* RLS: `SELECT` publik; **tulis hanya lewat** `record_preventive_photo(p_period, p_equipment, p_version, p_secure_url)` (`SECURITY DEFINER`, `EXECUTE` hanya untuk `service_role`; memvalidasi periode, aset aktif, versi ≤ 15 menit, dan pola URL Cloudinary). Pola URL dibandingkan dengan `public_id` yang spasinya ditulis `%20`, karena Cloudinary menulis spasi nama folder (mis. `ETD DESKTOP`) sebagai `%20` pada `secure_url`; SQL-nya ada di `supabase/migrations/20261024083206_fix_record_preventive_photo_url_encoding.sql`.
* Fungsi waktu (otoritas server): `preventive_operational_day()`, `preventive_period_key()`, `preventive_current_keys()` (dipanggil browser untuk kunci periode). Logikanya identik dengan `src/lib/utils/preventivePeriod.ts` dan dijaga oleh tes paritas.

---

### 3.14. Supabase Storage Bucket: `dokumentasi`
Bucket penyimpanan objek publik yang digunakan sebagai fail-safe secondary tier penyimpanan foto laporan operasional.

| Parameter | Nilai | Keterangan |
|---|---|---|
| `bucket_id` | `dokumentasi` | Nama unik bucket pada Supabase Storage. |
| `public` | `true` | URL objek dapat diakses secara publik via HTTPS tanpa token jangka pendek. |
| `Format File` | `image/jpeg` | Seluruh foto dikompresi ke JPEG (maks. 1280px, kualitas 80%, ~150–250 KB) sebelum diunggah. |
| `Penamaan Berkas` | `{timestamp}_{filename}.jpg` | Menghindari konflik penamaan file antar-pengguna. |
| `RLS Policy` | `FOR ALL USING (bucket_id = 'dokumentasi')` | Mengizinkan select dan insert publik dari aplikasi frontend mobile. |

---

## 4. Struktur Payload JSONB (`master_configs`)

### 4.1. Payload `checklist_config`
```json
{
  "categories": [
    {
      "name": "X-Ray Security",
      "items": [
        { "id": "chk_xr_1", "label": "Pemeriksaan Power & Indikator LED", "defaultStatus": "OK" },
        { "id": "chk_xr_2", "label": "Pemeriksaan Conveyor Belt & Emergency Stop", "defaultStatus": "OK" }
      ]
    }
  ]
}
```

### 4.2. Payload `tip_performance_data`
```json
{
  "records": [
    {
      "id": "tip_2026_07_001",
      "bulan": "2026-07",
      "personelName": "Budi Santoso",
      "hit": 45,
      "miss": 3,
      "falseAlarm": 1,
      "totalProjection": 49,
      "scorePercentage": 91.8,
      "updatedAt": "2026-07-27T10:00:00Z"
    }
  ]
}
```

### 4.3. Payload `master_tip_hidden` (tab Data › Config TIP)
Larik kunci unit X-Ray yang **disembunyikan** dari tab TIP. Kosong atau belum ada = semua X-Ray tampil; X-Ray baru di
Checklist Config otomatis tampil. Kunci unit sama dengan kunci centang TIP bulanan (`tip_data_<Bulan>_<Tahun>`):
`<judul lokasi huruf kecil, spasi jadi _>-<teks dalam kurung pada nama item, atau No1>`. Daftar unit diturunkan dari
kategori X-RAY di `master_checklist` oleh `src/lib/utils/tipEquipment.ts`.
```json
["breakdown-Belt 15", "breakdown-Belt 16"]
```

---

## 5. Penyimpanan Lokal (`localStorage` Key Schema)

| Key Name | Tipe | Deskripsi |
|---|---|---|
| `sses_admin_auth` | `Boolean` | Flag status login admin pada tab Data. |
| `sses_master_data_cache` | `Object JSON` | Cache offline master data untuk mencegah lag UI jika Supabase slow-response. |
| `sses_active_tab` | `String` | Tab UI aktif yang terakhir dibuka pengguna. |
| `sses_tip_data_draft` | `Object JSON` | Draft sementara pengisian TIP performance. |
| `sses_cloudinary_cloud_name` | `String` | Cloud Name akun Cloudinary. |
| `sses_cloudinary_upload_preset` | `String` | Nama Unsigned Upload Preset akun Cloudinary. |
| `sses_checklist_summary_cache` | `Object JSON` | Cache offline ringkasan kelaikan peralatan per shift. |

