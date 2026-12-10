# Desain: Tab Generator (S/N & foto generator per unit X-Ray)

Status: **diimplementasikan 10 Des 2026** (lihat "Implementasi" di bawah). Bagian desain v1–v5 di bawahnya dipertahankan sebagai catatan keputusan.

## Implementasi (10 Des 2026)

| Bagian | File |
|---|---|
| Migrasi (diterapkan ke Supabase produksi sebagai `generator_unit`) | `supabase/migrations/20261210120000_generator_unit.sql` |
| Pesan WA (blok generator; tanpa S/N tabung & kode sumber) | `src/lib/utils/generatorMessage.ts`, `perbaikanMessage.ts`, `kegiatanMessage.ts` |
| Pencocokan unit, status S/N (dipindah / dipasang kembali), pencarian | `src/lib/utils/generatorUnit.ts` |
| Form Ganti Generator (Perbaikan & Kegiatan) | `src/lib/hooks/useGantiGenerator.ts`, `src/components/shared/GantiGeneratorSection.tsx` |
| Tab Generator, riwayat, isi data awal, export | `src/components/features/TabGenerator.tsx`, `src/components/features/generator/*`, `src/lib/utils/generatorExport.ts`, `src/lib/services/generatorExportService.ts` |
| Data › Penempatan Mesin & Unit Peralatan | `AssetManager.tsx`, `UnitPeralatanManager.tsx`, `src/lib/utils/kodeSumber.ts`, `assetSearch.ts` |
| Data bersama | `src/store/useGeneratorStore.ts` |
| Tes | `tests/wa-generator.test.mjs`, `generator-unit.test.mjs`, `generator-export.test.mjs`, `kode-sumber.test.mjs` |

Perbedaan dari mockup (keputusan saat implementasi):
- Peringatan "Tindak Lanjut menyebut penggantian generator" (switch mati) memakai **centang "Generator tidak diganti"**, bukan dialog konfirmasi, agar izin berbagi WhatsApp browser (user gesture) tidak kedaluwarsa.
- Bila unit tidak bisa ditentukan otomatis di Perbaikan (lokasi manual, lebih dari satu lokasi, titik belum dipilih), teknisi memilih unit dari daftar yang disaring ke tipe peralatan.
- Riwayat tidak punya tautan ke halaman laporan (aplikasi tidak punya halaman detail laporan); ringkasan laporan (tanggal, shift, status, tindak lanjut) dibuka di dalam riwayat.
- Pencarian: kata 1–2 huruf hanya cocok di awal kata ("pscp e 2" tidak cocok "PSCP D 2 … Heimann").

Screenshot mockup: `assets/2026-12-10-tab-generator/` (sumber HTML: `mockup-src/gen.mjs`).
Screenshot di folder itu sudah versi **v5** (20 layar). Pada mockup, **S/N unit X-Ray, lokasi, dan titik adalah data asli** dari database; **S/N dan foto generator, S/N tabung, dan kode sumber adalah contoh** (belum ada datanya di database).


## Revisi v5 (permintaan pengguna, 10 Des 2026) — berlaku di atas v4, v3, v2, v1

Permintaan pengguna:
1. Tab Generator: **filter dan informasi kepemilikan** tiap unit (API atau lainnya).
2. **Kode Sumber** per unit X-Ray = tanda unit sudah didaftarkan ke Bapeten. **1 kode sumber untuk 1 unit X-Ray.**
3. **S/N tabung** untuk tiap generator, **tidak wajib**.

### Fakta yang dicek untuk v5

| Fakta | Sumber |
|---|---|
| Kolom `unit_peralatan`: id, id_tipe, serial_number, no_sertifikasi, tahun_instalasi, **milik**, status, catatan, foto_url, created_at, updated_at, ampere. **Belum ada kolom kode sumber atau tabung.** | `information_schema.columns`, Supabase |
| Unit X-Ray yang terpasang (jenis `X-Ray`): **42 milik API**, **6 milik Bea Cukai**. Keenam unit Bea Cukai semua tipe X-Ray Smith Heimann HS 100100T-2is, **S/N unit kosong**, `no_sertifikasi` kosong, lokasi X-Ray Conveyor Belt 11–14, Redline Arrival F 2, Redline Arrival Umrah 1. | query `penempatan_peralatan` ⨝ `unit_peralatan`, 10 Des 2026 |
| Koreksi angka ringkasan sebelumnya: unit X-Ray tanpa S/N saat ini **6** (semua Bea Cukai), bukan 7. | query yang sama |
| Pilihan kepemilikan di aplikasi: `API`, `Bea Cukai`, `Sewa`, `Lainnya` (teks bebas). Nilai kosong ditampilkan sebagai "API". | `UnitPeralatanManager.tsx` baris 42–47, 106, 550; `AssetManager.tsx` baris 11 |
| Ke-42 unit API punya `no_sertifikasi` berisi pola seperti `S/XR-C.B022/DKP/V/2015`. Placeholder form-nya "Contoh: SERT/DGCA/2026/019". | Supabase; `UnitPeralatanManager.tsx` |
| **Pengguna menyatakan `no_sertifikasi` berbeda dari kode sumber Bapeten.** Catatan sebelum dikonfirmasi: saya tidak tahu apakah keduanya sama. Placeholder "DGCA" dan teks "DKP" menunjukkan sertifikat penerbangan, tetapi itu dugaan saya, bukan fakta yang sudah dicek. Karena itu desain ini memakai **kolom baru**, dan `no_sertifikasi` tidak diubah. | — |
| **Saya tidak tahu** format resmi kode sumber Bapeten. Nilai di mockup (`KS-0001`, dst.) dan S/N tabung (`TB-23-0412`, dst.) adalah contoh. | — |

### Kepemilikan (layar 1, 2)
- Tiap kartu unit menampilkan lencana Milik di sebelah lokasi (API biru; lainnya kuning).
- Baris filter **Milik**: Semua (48) · API (42) · Bea Cukai (6). Filter ini bergabung dengan pencarian dan filter Semua/Belum tercatat/Diganti 30 hari. Export mengikuti filter Milik.
- *Keputusan saya*: pilihan filter diambil dari nilai yang benar-benar ada pada unit X-Ray; Sewa dan Lainnya baru muncul bila ada unit X-Ray dengan nilai itu. Nilai kosong dihitung sebagai API (sama dengan tampilan aplikasi sekarang).
- Unit tanpa S/N ditulis "S/N Unit X-Ray: belum ada" (layar 2).

### Kode Sumber Bapeten (layar 1, 2, 17, 18, 19)
- Kolom baru `unit_peralatan.kode_sumber text null`.
- **1 kode sumber = 1 unit** dijaga database: `create unique index … on unit_peralatan (upper(btrim(kode_sumber))) where kode_sumber is not null`. Saat dobel, form menampilkan unit mana yang sudah memakai kode itu (layar 19).
- **Tidak wajib diisi (dikonfirmasi pengguna, 10 Des 2026).** Unit tanpa kode tampil "belum diisi"; simpan unit tetap bisa walau kode sumber kosong.
- Diisi atau diubah **hanya di tab Data › Unit Peralatan** (wajib login), dan field-nya hanya tampil bila Jenis = X-Ray. Tidak dari Perbaikan atau Kegiatan.
- Ditampilkan di: kartu unit tab Generator, Data › Penempatan Mesin, Data › Unit Peralatan, export (kolom Kode Sumber). Pencarian tab Generator dan Penempatan juga mencocokkan kode sumber.
- Kode sumber **tidak** masuk pesan WA (keputusan pengguna). *Keputusan saya*: huruf besar/kecil dianggap sama saat cek unik.
- **Unit Bea Cukai juga dicatat kode sumbernya** (keputusan pengguna): field Kode Sumber tampil untuk semua unit jenis X-Ray, apa pun kepemilikannya. Karena keenam unit Bea Cukai tidak punya S/N unit, pesan galat dobel menyebut lokasi + titik unit (mis. "X-Ray Conveyor Belt 11").
- Catatan izin: `unit_peralatan` saat ini bisa ditulis anon (fakta v1). Sesuai keputusan v3, izin itu belum diperbaiki, jadi kolom baru ini ikut punya izin yang sama.

### S/N tabung (layar 1, 3, 6, 7, 9, 20)
- Kolom baru `generator_unit.sn_tabung text null`. Satu nilai per generator (per baris pemasangan).
- Field **"S/N tabung (Opsional)"** di bawah S/N generator baru, di setiap blok generator (Perbaikan dan Kegiatan), dan di form isi data awal admin. Tidak ada validasi wajib.
- Tampil di kartu generator tab Generator ("S/N tabung: —" bila kosong), riwayat, dan export (kolom S/N Tabung).
- S/N tabung **tidak** masuk pesan WA (keputusan pengguna). Layar 9 sudah disesuaikan: blok generator di preview WA tidak memuat S/N tabung.
- Data › Penempatan / Unit Peralatan tetap hanya S/N generator (sesuai permintaan awal "SN-nya saja"); S/N tabung tidak ditambahkan di sana. *Keputusan saya.*
- Fungsi `ganti_generator`: item `p_items` bertambah `sn_tabung` (opsional).

### Export (layar 6, 7)
Kolom menjadi: No · Lokasi · Tipe X-Ray · S/N Unit · **Milik** · **Kode Sumber** · Posisi · S/N Generator · **S/N Tabung** · Foto · Dipasang · Sumber · Catatan.

### Daftar screenshot v5
1 tab Generator (Milik, kode sumber, S/N tabung) · 2 filter Milik = Bea Cukai · 3 riwayat (S/N tabung) · 4 riwayat dipindah · 5 dialog export · 6 Excel · 7 PDF · 8 Perbaikan switch mati · 9 Perbaikan ganti 2 generator (+S/N tabung) · 10 wajib diisi · 11 bukan X-Ray · 12 peringatan teks · 13 pasang kembali · 14 S/N dipindah · 15 Kegiatan switch mati · 16 Kegiatan ganti generator · 17 Data › Penempatan Mesin (+kode sumber) · 18 Data › Unit Peralatan (+kepemilikan, kode sumber) · 19 Data › edit unit: field Kode Sumber + galat dobel · 20 isi data awal admin (+S/N tabung).

Nama berkas layar di bagian v4 ke bawah sudah tidak berlaku.

### Yang belum diputuskan (v5)
- Format kode sumber Bapeten (untuk validasi pola, bila diinginkan). Saat ini tidak ada validasi pola.

### Diputuskan pengguna (10 Des 2026, setelah v5)
1. `no_sertifikasi` **berbeda** dari kode sumber Bapeten → kolom baru `unit_peralatan.kode_sumber` dipakai; `no_sertifikasi` tidak diubah.
2. Kode sumber unit **Bea Cukai juga dicatat**.
3. Kode sumber dan S/N tabung **tidak masuk pesan WA**.
4. Kode sumber **tidak wajib** diisi.
5. **Warna logo tab Generator lebih ke arah coklat.** Gradien ikon diganti dari `from-orange-400 via-orange-500 to-red-600` menjadi `from-amber-600 via-amber-800 to-amber-950` (palet bawaan Tailwind; Tailwind tidak punya palet bernama "brown"). Dipakai di ikon tab, ikon header, ikon judul "Generator X-Ray", dan ikon switch "Ganti Generator". Fakta: tab Initial Report sudah memakai gradien oranye `from-amber-400 via-orange-500 to-orange-600` (`App.tsx` baris 69), jadi warna coklat juga membuat ikon Generator lebih mudah dibedakan. *Keputusan saya*: `shadowColor` tab = `#78350f` (amber-900); aksen oranye lain (lencana "Baru diganti", garis form) tetap.

---

# Revisi v4

## Revisi v4 (keputusan pengguna, 10 Des 2026) — berlaku di atas v3, v2, v1

Keputusan pengguna:
1. **Tab Generator punya Export PDF dan Excel.**
2. Tab Kegiatan: **switch "Ganti Generator" selalu tampil** (apa pun pilihan Peralatan, termasuk kosong); **form muncul hanya saat switch menyala.** Baris Kegiatan di tabel v3 diganti.
3. Tab Perbaikan dan Kegiatan **punya kotak preview pesan WA** → blok generator ditampilkan di kotak itu (koreksi fakta v3).
4. **Foto wajib saat memasang kembali generator lama** (sebelumnya tertulis "keputusan saya"; kini keputusan pengguna).
5. **S/N generator yang dipindah antar-unit otomatis lepas dari unit lama.** (Menjawab pertanyaan terbuka v3.)
6. Di form penggantian, **isian "Catatan" (opsional)** di bawah pilihan Kondisi generator lama.

### Fakta yang dicek untuk v4

| Fakta | Sumber |
|---|---|
| Tab Perbaikan: tombol "Share Perbaikan ke WA" (`bg-[#25D366]`), di bawahnya kotak **"Preview Laporan Perbaikan (Real-time)"** (latar `#e5ddd5`, kotak putih `font-mono`) berisi `generateWA_Perbaikan(formData, isVerifikasiETD)`. | `TabPerbaikan.tsx` baris 922 (tombol), 932 (isi preview) |
| Tab Kegiatan: tombol "Share Kegiatan ke WA", di bawahnya kotak **"Preview Laporan Kegiatan (Real-time)"** berisi `generateWA_Kegiatan(kegiatanData)`. | `TabKegiatan.tsx` baris 419 (tombol), 429 (isi preview) |
| Karena preview memanggil fungsi pembuat pesan yang sama, blok generator yang ditambahkan ke `generateWA_Perbaikan` / `generateWA_Kegiatan` otomatis tampil di preview. | kedua berkas di atas |
| Export Excel yang sudah ada: `excelExportService.ts` memuat `exceljs` saat dibutuhkan (`await import('exceljs')`), foto diambil di browser, diperkecil (`MAX_EDGE = 480`), lalu ditanam lewat `wb.addImage` (`shiftReportWorkbook.ts`). Tombolnya di Laporan Shift: "Export Excel", `bg-blue-600`, ikon `FileSpreadsheet`. | `excelExportService.ts`, `shiftReportWorkbook.ts`, `TabShiftReport.tsx` baris 876–886 |
| Export PDF yang sudah ada: `generatePdfBlob(element, opt)` (`pdfService.ts`), dipakai di `TabShiftReport.tsx` dan `TabBASerahTerima.tsx` (tombol "Cetak / Export PDF"). | grep `generatePdfBlob` |
| Ada 48 unit jenis `X-Ray` di data Penempatan (dicek di database sebelumnya, v1). | Supabase |

### Export (layar 1, 4, 5, 6)

- Tombol **Export PDF** dan **Export Excel** di atas ringkasan tab Generator. Export mengikuti pencarian & filter yang aktif.
- Dialog pilihan (layar 4): generator terpasang saat ini (1 baris per posisi), opsi sertakan riwayat, opsi sertakan foto.
- Kolom (layar 5 Excel, layar 6 PDF A4 lanskap): No · Lokasi · Tipe X-Ray · S/N Unit · Posisi · S/N Generator · Foto · Dipasang · Sumber · Catatan. Posisi tanpa data tetap muncul sebagai "Belum tercatat".
- Teknik: memakai ulang pola yang sudah ada (ExcelJS + `addImage` untuk Excel, `generatePdfBlob` untuk PDF). Tidak ada pustaka baru.
- *Keputusan saya, bukan permintaan pengguna*: isi dialog, urutan kolom, A4 lanskap, warna tombol PDF (merah) dan Excel (biru, sama dengan Laporan Shift), nama berkas `Generator_XRay_SSES_T2_<tanggal>.xlsx`.
- *Belum saya uji*: berapa lama export 96 foto berjalan di HP; pada Laporan Shift foto diambil 4 sekaligus (`CONCURRENCY = 4`) dengan batas waktu 8 detik per foto.

### Tab Kegiatan (layar 14, 15)

| Peralatan | Switch | Form | Pilihan Unit X-Ray | Kondisi lama default |
|---|---|---|---|---|
| kosong / bukan X-Ray / manual | **tampil** | saat switch menyala | semua unit jenis X-Ray dari Penempatan (48 unit, tanpa Mirroring X-Ray) | Normal |
| tipe X-Ray | **tampil** | saat switch menyala | disaring ke unit dengan tipe itu | Normal |

*Keputusan saya*: daftar unit saat peralatan kosong/bukan X-Ray. Tab Perbaikan tidak berubah dari v3 (switch hanya untuk X-Ray).

### Catatan (opsional)

- Satu isian per generator yang diganti, di bawah Kondisi generator lama. Tidak wajib.
- Disimpan pada **baris generator yang dilepas** (kolom baru `generator_unit.catatan_dilepas text`, null bila kosong). Ditampilkan di riwayat pada entri generator lama (layar 2), di kolom Catatan export, dan di pesan WA sebagai baris "  Catatan : …" di bawah posisi itu, **hanya bila diisi**.
- *Keputusan saya, perlu konfirmasi pengguna*: (a) catatan menempel ke generator lama, bukan ke generator baru; (b) catatan ikut di pesan WA. Pesan WA di-parse sistem rekap eksternal (`agent.md` 2.4), dan saya tidak bisa memeriksa apakah baris tambahan itu mengganggu.

### S/N dipindah antar-unit (layar 3, 13)

- Saat S/N diketik, form memeriksa apakah S/N itu sedang aktif (`dilepas_pada IS NULL`) di unit/posisi lain. Bila ya, tampil keterangan ungu: tercatat di unit mana, dan bahwa generator itu otomatis dilepas dari sana.
- Fungsi `ganti_generator` (dalam satu transaksi): untuk tiap item, bila S/N aktif di unit lain → isi `dilepas_pada = now()`, `kondisi_dilepas = 'Dipindah'`, `dipindah_ke_unit = p_unit`; lalu lepas generator lama di posisi tujuan; lalu sisipkan baris baru. Posisi di unit asal menjadi "Belum tercatat".
- Riwayat unit asal menampilkan label **DIPINDAH KE PSCP E 4 · VERTIKAL** (layar 3). Pesan WA: "(dipindah dari PSCP E 3; lama: …)".
- Foto tetap wajib (sama dengan pemasangan lain).
- Kolom baru yang diusulkan: `generator_unit.dipindah_ke_unit uuid null` FK `unit_peralatan`. Nilai `kondisi_dilepas` bertambah: `Rusak | Normal | Dipindah`.
- *Belum diputuskan*: bila S/N yang sama diketik untuk **dua posisi** dalam satu laporan, usul saya: ditolak dengan pesan galat.

### Pesan WA (v4)

```
☢️ Penggantian Generator X-Ray PSCP E 2 (S/N unit 6191223) :
• Vertikal : V-2108-0193 ➜ V-2306-0058 (lama: Rusak)
• Horizontal : H-1904-0031 ➜ H-2305-0711 (lama: Rusak)
  Catatan : konektor HV retak, tidak bisa dipakai ulang
```
Perubahan dari v3 (*keputusan saya*): judul blok memuat lokasi unit, karena di Kegiatan lokasi berupa teks bebas dan Peralatan boleh kosong, sehingga unit perlu disebut di blok. S/N lama yang belum ada datanya ditulis "(belum tercatat)", bukan "-".

### Daftar screenshot v4
1 tab Generator + tombol export · 2 riwayat (catatan di generator lama) · 3 riwayat unit asal setelah dipindah · 4 dialog export · 5 contoh Excel · 6 contoh PDF · 7 Perbaikan X-Ray switch mati · 8 Perbaikan ganti 2 generator + catatan + preview WA · 9 wajib diisi · 10 Perbaikan bukan X-Ray · 11 peringatan teks · 12 pasang kembali (foto wajib) + preview WA · 13 S/N dipindah dari unit lain + preview WA · 14 Kegiatan tanpa peralatan, switch mati (tetap tampil) · 15 Kegiatan switch menyala + pilih unit + preview WA · 16 Data › Penempatan Mesin · 17 Data › Unit Peralatan · 18 isi data awal (admin).

Nama berkas layar di bagian v3/v2/v1 sudah tidak berlaku. Layar 1 menggambarkan keadaan **sebelum** contoh pemindahan di layar 13; layar 3, 5, 6 menggambarkan keadaan **sesudahnya**.

### Yang belum diputuskan (v4)
- Catatan menempel ke generator lama dan ikut di pesan WA? (lihat di atas)
- S/N yang sama untuk dua posisi dalam satu laporan: ditolak?
- Export: isi dan urutan kolom pada layar 5–6 adalah usulan saya.

---

# Revisi v3

## Revisi v3 (keputusan pengguna, 10 Des 2026) — berlaku di atas v2 dan v1

Keputusan pengguna:
1. Lokasi ditulis **"PSCP E 2"** (standar aplikasi, tanpa "No."). Poin 3 v2 dibatalkan.
2. **Mirroring X-Ray tidak termasuk**: switch hanya untuk jenis peralatan `X-Ray`.
3. **Penggantian dicatat apa pun status laporannya, termasuk On Progress.**
4. **Generator lama yang dipasang kembali juga dicatat.**
5. **Pesan WA menampilkan informasi generator.**
6. **Izin tulis `unit_peralatan` belum diperbaiki** (tetap seperti sekarang).
7. Tab Perbaikan dengan peralatan **bukan X-Ray: tidak ada switch dan tidak ada catatan apa pun.**
8. **Switch "Ganti Generator" dan form-nya juga ada di tab Kegiatan** saat peralatan X-Ray dipilih.
9. Di tab Kegiatan, **kondisi generator lama default "Normal"**.

### Fakta tambahan yang dicek

| Fakta | Sumber |
|---|---|
| Tab Kegiatan: Peralatan bersifat opsional (select tipe peralatan / ketik manual), **Lokasi berupa teks bebas** (bukan pilihan lokasi + titik). Unit X-Ray tidak bisa ditentukan otomatis dari lokasi, jadi form generator di Kegiatan memakai **pilihan Unit X-Ray** (unit tipe terpilih dari data Penempatan, ditulis "PSCP E 2 · S/N 6191223"). | `TabKegiatan.tsx` baris 326–380 |
| Kegiatan tersimpan dengan `jenis: 'Kegiatan'` lewat `saveOperationalLog`, jadi `id_laporan` tetap tersedia untuk dirujuk. | `TabKegiatan.tsx` baris 237–243 |
| Pesan WA Perbaikan dibuat `generateWA_Perbaikan` (`perbaikanMessage.ts`) dan dikunci tes format `tests/wa-perbaikan.test.mjs`; pesan Kegiatan dibuat `generateWA_Kegiatan` (`kegiatanMessage.ts`). | berkas tersebut |
| `agent.md` 2.4: format WA di-parse sistem rekap eksternal. **Saya tidak bisa memeriksa** apakah sistem rekap itu menerima blok baru; blok generator hanya ditambahkan bila switch menyala, sehingga pesan tanpa penggantian generator tetap sama persis. | `agent.md` |
| ~~Tab Perbaikan dan Kegiatan tidak punya kotak preview pesan WA.~~ **SALAH, dikoreksi di v4**: keduanya punya kotak "Preview Laporan … (Real-time)". Pencarian saya waktu itu hanya di `src/components/shared`. | lihat v4 |

### Pesan WA

Blok baru, **hanya bila switch Ganti Generator menyala**, disisipkan:
- Perbaikan: setelah Tindak lanjut, sebelum Status.
- Kegiatan: setelah baris Kegiatan.

```
☢️ Penggantian Generator (S/N unit 6191223) :
• Vertikal : V-2108-0193 ➜ V-2306-0058 (lama: Rusak)
• Horizontal : H-2305-0711 ➜ H-1904-0031 (dipasang kembali; lama: Rusak)
```
S/N lama = generator aktif tercatat di posisi itu; bila belum ada data, ditulis "-". Bila unit X-Ray tidak punya S/N, bagian "(S/N unit …)" dihilangkan.

### Dipasang kembali

Bila S/N baru sama dengan generator yang **pernah** terpasang di posisi yang sama pada unit itu, form menampilkan keterangan "Generator lama dipasang kembali" (layar 8), riwayat mencatatnya dengan label **DIPASANG KEMBALI**, dan pesan WA menulis "(dipasang kembali; …)". Foto tetap wajib (*keputusan saya*: foto menunjukkan kondisi saat dipasang kembali).

### Perilaku per tab (v3)

| Tab | Peralatan | Switch | Form | Kondisi lama default |
|---|---|---|---|---|
| Perbaikan | jenis X-Ray | tampil | saat switch menyala; unit otomatis dari peralatan + lokasi | Rusak |
| Perbaikan | bukan X-Ray / Mirroring X-Ray / manual | tidak tampil | tidak tampil | — |
| Kegiatan | jenis X-Ray | tampil | saat switch menyala; **pilih Unit X-Ray** | **Normal** |
| Kegiatan | kosong / bukan X-Ray / manual | tidak tampil | tidak tampil | — |

Status laporan (Pekerjaan Selesai, On Progress, dst.) tidak memengaruhi pencatatan.

### Daftar screenshot v3
1 tab Generator · 2 riwayat · 3 Perbaikan X-Ray switch mati · 4 Perbaikan ganti 2 generator · 5 wajib diisi · 6 Perbaikan bukan X-Ray (tanpa switch, tanpa catatan) · 7 peringatan teks · 8 pasang kembali generator lama · 9 pesan WA Perbaikan · 10 Kegiatan ganti generator (kondisi lama Normal) · 11 pesan WA Kegiatan · 12 Data › Penempatan Mesin · 13 Data › Unit Peralatan · 14 isi data awal (admin).

Nama berkas layar di bagian v2/v1 sudah tidak berlaku; pakai daftar v3.

### Yang belum diputuskan
- ~~S/N dipindah antar-unit~~ → diputuskan di v4: otomatis dilepas dari unit lama.

---

# Revisi v2

## Revisi v2 (arahan pengguna, 10 Des 2026) — menggantikan bagian yang bertentangan di bawah

Keputusan pengguna:
1. **Tabel terpisah** (`generator_unit`) dipakai.
2. Label posisi: **Vertikal / Horizontal**.
3. Penulisan lokasi di fitur ini: **"PSCP E No. 2"**; nama peralatan ditulis lengkap: **"X-Ray Rapiscan 620DV"**.
4. Di tab Perbaikan ada **switch "Ganti Generator"** yang **hanya muncul bila Pilihan Peralatan berjenis X-Ray**. Form Penggantian Generator **hanya muncul bila peralatan X-Ray dan switch menyala** (menggantikan tombol Ya/Tidak di v1).
5. Form dapat **mengganti 2 generator sekaligus** (Vertikal dan Horizontal dicentang bersamaan; tiap generator punya S/N baru, foto, kondisi lama sendiri).
6. **Ikon generator = lambang radioaktif** (ikon `Radiation` lucide, tersedia di `lucide-react` 0.576.0 yang dipakai proyek; dicek dari paket `lucide-static@0.576.0` berkas `icons/radiation.svg`), menggantikan ikon petir.
7. Masih tahap screenshot; belum implementasi.

### Fakta tambahan yang dicek

| Fakta | Sumber |
|---|---|
| Standar penulisan lokasi aplikasi saat ini **tanpa "No."** ("PSCP E 2"); `normalizeLokasi` bahkan mengubah "PSCP E No.2" menjadi "PSCP E 2". Format "PSCP E No. 2" dari pengguna **bertentangan** dengan standar ini. Di mockup, "No." hanya dipakai pada teks baru fitur generator; teks laporan/WA dan form lokasi Perbaikan tidak diubah. | `src/lib/utils/lokasiFormat.ts` baris 1–30 |
| Ada jenis peralatan **"Mirroring X-Ray"** terpisah dari "X-Ray". Pengecekan "peralatan X-Ray" untuk switch harus memakai **jenis = `X-Ray`** dari master data, bukan teks nama yang mengandung "X-Ray". | `jenis_peralatan` ⨝ `tipe_peralatan` |
| 7 tipe berjenis X-Ray: Nuctech CX100100D, Nuctech CX6040D, Rapiscan 620DV, Rapiscan 628DV, Rapiscan Orion 920DX, Smith Heimann HS 100100T-2is, Smith Heimann HS 6040T-2is (semua diawali "X-Ray "). | idem |
| Kartu "Daftar Mesin Terpasang" yang sudah ada menulis "Titik: 2" dan badge lokasi terpisah. Mockup layar 8 **tidak mengubah** bagian itu (hanya menambah baris generator). | `AssetManager.tsx` baris 566–596 |

### Perilaku tab Perbaikan (v2)

| Kondisi | Yang tampil | Layar |
|---|---|---|
| Peralatan bukan X-Ray (mis. WTMD CEIA HI-PE/PZ Multizone) | Tidak ada switch, tidak ada form | `6-perbaikan-bukan-xray.png` |
| Peralatan X-Ray, switch mati | Kartu switch "Ganti Generator" saja | `3-perbaikan-xray-switch-mati.png` |
| Peralatan X-Ray, switch menyala | Form: unit X-Ray (otomatis dari peralatan + lokasi), centang Vertikal/Horizontal (boleh keduanya), satu blok per generator: S/N baru*, foto baru*, kondisi lama | `4-perbaikan-ganti-2-generator.png` |
| Switch menyala, data belum lengkap | Bagikan ditolak, pesan merah per generator | `5-perbaikan-wajib-diisi.png` |
| Switch mati tetapi Tindak Lanjut menyebut "penggantian generator" | Peringatan kuning; Bagikan meminta konfirmasi "generator tidak diganti" | `7-perbaikan-peringatan-teks.png` |
| Peralatan diganti dari X-Ray ke non-X-Ray | Switch & form hilang dan isinya dikosongkan *(usulan saya)* | — |

Fungsi server menerima daftar generator dalam satu panggilan: `ganti_generator(p_unit, p_items jsonb /* [{posisi, sn, foto_url, kondisi_lama}] */, p_id_laporan, p_teknisi)`, satu transaksi, sehingga 2 generator tersimpan bersama atau tidak sama sekali.

### Daftar screenshot v2
1 tab Generator · 2 riwayat · 3 X-Ray switch mati · 4 ganti 2 generator · 5 wajib diisi · 6 bukan X-Ray · 7 peringatan teks · 8 Data › Penempatan Mesin · 9 Data › Unit Peralatan · 10 isi data awal (admin).

### Keputusan yang masih milik pengguna (v2)
- Format **"No."**: hanya di fitur generator (seperti mockup), atau ubah standar lokasi seluruh aplikasi (berdampak ke teks laporan WA yang di-parse sistem rekap)?
- Penggantian saat status "On Progress", baris generator di pesan WA, dan perbaikan izin tulis `unit_peralatan` — belum dijawab (lihat bagian akhir v1).

---

# Desain v1 (10 Des 2026)

> Nama berkas screenshot yang disebut di bagian v1 ini adalah versi lama dan sudah diganti oleh screenshot v2 (lihat "Daftar screenshot v2"). Bagian v1 yang bertentangan dengan v2 tidak berlaku.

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
