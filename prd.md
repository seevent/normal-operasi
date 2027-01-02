# Product Requirements Document (PRD)
## Sistem Informasi & Generator Laporan Operasional SSES T2 Bandara Soekarno-Hatta

> Menggambarkan perilaku aplikasi di branch `main` per 27 Des 2026. Bagian 6 (roadmap) memuat hal yang **belum** ada.

---

## 1. Ringkasan Produk

Aplikasi web *mobile-first* untuk personel **T2 Safety & Security Electronic Services (SSES T2)** di Bandara Soekarno-Hatta Terminal 2. Personel mengisi formulir di ponsel, aplikasi menyusun pesan berformat baku, lalu membagikannya ke WhatsApp lewat Web Share API. Sebagian laporan juga disimpan ke Supabase untuk rekap per shift, dan fotonya ke Cloudinary.

Selain laporan, aplikasi mengelola bukti foto *preventive maintenance*, data generator X-Ray, daftar peralatan, dan master data.

---

## 2. Pengguna

| Pengguna | Kebutuhan utama |
|---|---|
| **Teknisi API T2** | Laporan storing, perbaikan, kalibrasi, kegiatan; foto preventive; serah terima barang |
| **Teknisi OM IAS T2** | Sama, sebagai personel mitra |
| **Team Leader / Supervisor** | Kehadiran, briefing, rekap shift, kelaikan peralatan |
| **Admin** | Master data, jadwal, sparepart, QR, konfigurasi, dan penyimpanan lewat tab Data |

Seluruh tab selain **Data** dapat dipakai tanpa login. Login (email dan kata sandi Supabase Auth) juga diperlukan untuk menghapus foto dan mengunggah QR Preventive serta mengisi data awal generator.

---

## 3. Fitur per Tab

### 3.1. Kehadiran
* Personel API T2 dan OM IAS T2 terisi dari `jadwal_shift` menurut tanggal dan shift (Pagi 08.00–20.00, Malam 20.00–08.00). Baris dapat ditambah, diganti, atau dihapus.
* Status: Hadir, Izin, Sakit, Dinas Luar.
* Rencana kegiatan terisi dari jadwal PM (sesuai shift) dan jadwal GAC (semua shift). Penugasan roster bantuan tampil sebagai bagian tersendiri.
* Saat dikirim, perubahan disimpan ke `jadwal_shift` lebih dulu, lalu pesan dibagikan.

### 3.2. Briefing
* Dua jenis: **Briefing Unit SSES T2** dan **Briefing MOT T2**.
* Briefing Unit memuat daftar sparepart beserta stok.
* Foto dokumentasi. Hanya dibagikan ke WhatsApp.

### 3.3. Storing
* Satu laporan dapat memuat beberapa peralatan, masing-masing dengan lokasi, hasil, dan lampiran sendiri; nama Supervisor Avsec per lokasi bila diperlukan.
* Lokasi disaring menurut peralatan dari data penempatan.
* Log disimpan ke `laporan_operasional`. Supervisor dan jam ikut mengisi tab Checklist pada shift yang sama.
* **Foto masuk ke Preventive Daily**: foto tiap peralatan disalin ke semua aset yang jenis dan lokasinya cocok. Aset yang sudah berfoto pada hari itu tidak ditimpa. Aturan lengkap: [spec 27 Des 2026](docs/superpowers/specs/2026-12-27-storing-foto-per-aset-design.md).

### 3.4. Checklist
* Toggle per item peralatan per lokasi, dari konfigurasi `master_checklist`. Toggle tersinkron antar perangkat.
* Supervisor per area.
* Saat dibagikan, ringkasan kelaikan tujuh jenis (X-Ray, WTMD, HHMD, Body Scanner, ETD, Access Control, CCTV) disimpan ke `laporan_checklist` untuk tab Report.

### 3.5. Initial Report
* Peralatan dari daftar atau diisi manual, satu atau beberapa lokasi, teknisi berdinas atau manual, permasalahan, status, uraian.
* Tombol pintasan **mitigasi** dan **dampak** menyesuaikan jenis peralatan dan lokasi.
* Foto dalam satu atau beberapa grup kolase, dengan teks di atas foto.
* Hanya dibagikan ke WhatsApp, tidak disimpan ke database.

### 3.6. Perbaikan
* Sumber laporan (Avsec/Custom) ditentukan otomatis dari lokasi dan dapat diubah.
* Status pilihan: Pekerjaan Selesai, Normal Operasi, On Progress, Menunggu Sparepart, Perlu Eskalasi Lanjut.
* Verifikasi khusus ETD.
* Untuk X-Ray: switch **Ganti/Pasang Generator** mencatat S/N dan foto generator baru, serta kondisi generator lama.
* Log dan foto disimpan ke `laporan_operasional`.

### 3.7. Kalibrasi
* Beberapa lokasi dalam satu laporan, parameter sesuai jenis peralatan (termasuk Extension Conveyor), lampiran per peralatan.
* Jenis peralatan yang tampil diatur di Data › Config Peralatan Kalibrasi.
* Log disimpan. Foto juga dikirim ke **Preventive Monthly** aset yang cocok, dengan pratinjau aset di formulir.

### 3.8. Kegiatan
* Uraian kegiatan, waktu (pukul selesai opsional), teknisi, peralatan dan lokasi opsional.
* Untuk X-Ray tersedia switch **Ganti/Pasang Generator**.
* Log dan foto disimpan ke `laporan_operasional`.

### 3.9. BA Serah Terima
* Barang masuk atau keluar, banyak item dengan kuantitas, kondisi, dan S/N per unit barang.
* Personel dipilih dari yang berdinas atau diisi manual.
* Dua tanda tangan digital: penyerah dan penerima.
* PDF **A4 portrait** dibagikan bersama pesan WhatsApp. Tidak disimpan ke database.

### 3.10. Preventive
* Tiga periode: **Daily**, **Weekly**, **Monthly**, untuk 7 jenis aset PRIMA. Reset pukul 07.00 WIB: tiap hari, tiap Minggu, dan tiap tanggal 1.
* Pencarian; filter Semua/Belum/Gagal/Tersimpan; pengelompokan per jenis dan lokasi.
* Sampai **10 foto** per aset per periode. Satu foto cukup untuk status "Tersimpan". Unggahan gagal ditandai dengan tombol **Retry**.
* **Group asset**: foto per group dan QR code. Group harus punya QR sebelum menerima foto.
* Tombol **Salin link** di tiap aset yang berfoto (foto pertama) dan di pratinjau tiap foto, untuk ditempel sebagai Evidence di OPTIMA.
* Unggah tidak perlu login; menghapus foto perlu login.
* Foto wajib dikompres di perangkat (JPEG, sisi terpanjang 1280 px, kualitas 0,8). Server menolak yang bukan JPEG, lebih dari 1280 px, atau lebih dari 2 MB. Tidak ada penyimpanan cadangan untuk foto Preventive.

### 3.11. Report
* Rekap log per tanggal dan shift, atau semua shift. Log masuk ke shift tempat **pukul mulai** pekerjaan.
* Tambah, ubah, dan hapus log beserta foto. Log yang dihapus masuk Sampah.
* Tabel dan **diagram batang** kelaikan tujuh jenis peralatan. Jumlah Total dan Off dapat diedit; hasil edit disimpan terpisah dari data Checklist.
* PDF **A4 landscape** dengan tabel dan diagram kelaikan di lembar terakhir, ekspor **Excel**, dan share WhatsApp.

### 3.12. TIP
* Daftar centang unit X-Ray per bulan dan tahun, dikelompokkan per lokasi. Unit yang sudah disimpan terkunci.
* Unit yang tampil diatur di Data › Config TIP.
* Ekspor gambar. Memerlukan internet karena memuat pustaka gambar dari CDN.

### 3.13. Generator
* S/N, S/N tabung, dan foto generator posisi Vertikal/Horizontal per unit X-Ray.
* Pencarian, filter status dan pemilik, riwayat pemasangan, ekspor PDF dan Excel.
* Pengisian data awal wajib login. Penggantian dicatat lewat Perbaikan atau Kegiatan.

### 3.14. Peralatan
* Unit milik API dikelompokkan per lokasi dan titik, dengan pencarian dan filter jenis.
* Detail unit: Info (foto, S/N, sertifikasi, status) dan Riwayat pekerjaan. Riwayat dicocokkan dari teks laporan, bukan dari relasi database.
* Tombol **Buka Data** menuju unit yang sama di tab Data.

### 3.15. Data (wajib login)

| Sub-tab | Fungsi |
|---|---|
| Upload Jadwal Excel | Jadwal shift, PM, GAC (Excel), dan roster penugasan bantuan (PDF/Excel) |
| Sparepart List | Daftar dan stok sparepart |
| Manajemen Aset (Lokasi & Mesin) | Lokasi, titik, jenis, tipe, penempatan, unit, dan data generator |
| Peralatan Preventive | Aset PRIMA, QR code, dan group asset |
| Personel | Data personel API dan OM IAS |
| Checklist Config | Isi tab Checklist |
| Config Peralatan Kalibrasi | Jenis peralatan yang tampil di Kalibrasi |
| Config TIP | Unit yang tampil di TIP |
| Storage | Konfigurasi Cloudinary; pemakaian Cloudinary, Supabase, dan Netlify; hapus laporan per rentang tanggal; Sampah |

### 3.16. Maskot
Maskot mesin X-Ray (`AntigravityPet`) mengabarkan hasil simpan ke database, peralihan penyimpanan foto, kolom yang belum diisi, dan status foto Preventive. Dapat digeser dan dikecilkan, serta menyingkir saat kolom isian difokuskan. Pesan gagal tetap tampil sampai ditutup.

---

## 4. Fitur Bersama

1. **Share WhatsApp**: teks, foto, dan video dalam satu kali bagikan. Bila peramban menolak sebagian, sisanya tetap di antrean dengan tombol kirim ulang. Tanpa Web Share API: teks disalin, WhatsApp dibuka, berkas diunduh.
2. **Foto**: kompresi, kolase, dan teks di atas foto memakai Canvas 2D bawaan peramban.
3. **Penyimpanan foto laporan**: Cloudinary, dengan cadangan Supabase Storage.
4. **Sampah laporan**: laporan yang dihapus dapat dipulihkan selama 7 hari, lalu dihapus permanen beserta medianya bila tidak dipakai laporan lain.

---

## 5. Kebutuhan Non-Fungsional

* **Ponsel lebih dulu**: tampilan untuk lebar 375–430 px, area sentuh minimal 44 px, teks isian 16 px agar iOS Safari tidak memperbesar halaman.
* **HTTPS**: diperlukan Web Share API dan kamera, termasuk saat pengembangan lokal.
* **Koneksi**: aplikasi memerlukan internet. Tidak ada mode luring, draf formulir, atau antrean unggah yang bertahan setelah halaman dimuat ulang. Bila Supabase tidak merespons, sebagian master data memakai nilai bawaan `masterData.ts`.
* **Integritas data**: gambar base64 ditolak database.
* **Keamanan**: API secret Cloudinary dan service-role key Supabase hanya dipakai di server.

Waktu muat halaman belum pernah diukur dan dicatat, jadi belum ada angka target yang dapat diklaim tercapai.

---

## 6. Roadmap

Belum ada di aplikasi:

* [ ] Notifikasi push jadwal shift (PWA)
* [ ] Rekap bulanan otomatis ke PDF
* [ ] Mode gelap
* [ ] Isian dengan suara
