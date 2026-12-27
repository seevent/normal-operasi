# AI Agent & Developer Guidelines
## Project SSES T2 Normal Operasi

Aturan kerja bagi AI coding assistant dan pengembang di codebase ini. Untuk gambaran sistem baca [architecture.md](architecture.md), untuk skema data [database.md](database.md). Aturan penulisan kode (skill `ponytail`) ada di [GEMINI.md](GEMINI.md).

---

## 1. Prinsip

* **Kode dan database adalah sumber kebenaran.** Bila dokumen berbeda, percayai kode atau skema live, lalu perbaiki dokumennya dalam perubahan yang sama.
* `docs/superpowers/` berisi catatan keputusan pada tanggalnya, bukan gambaran kondisi terkini.

---

## 2. Aturan Pengembangan

### 2.1. Ponsel lebih dulu
* Uji pada lebar 375–430 px.
* `<input>`, `<select>`, `<textarea>` harus 16 px agar iOS Safari tidak memperbesar halaman.
* Area sentuh minimal 44 × 44 px.

### 2.2. Komponen
* Satu tab satu berkas `src/components/features/Tab<Nama>.tsx`; bagiannya di subfolder tab itu. Komponen yang dipakai beberapa tab di `src/components/shared/`.
* **Menambah tab**: daftarkan di `ALL_TABS` (`src/components/App.tsx`), lalu perbarui README dan prd.
* Logika yang bisa diuji ditulis sebagai fungsi murni di `src/lib/utils/`, dengan tes di `tests/`.

### 2.3. Master data
* Ambil dari `useMasterDataStore`. Untuk pilihan lokasi pakai pembantu di `src/lib/utils/locationRules.ts` agar pencocokan peralatan, lokasi, dan titik sama di semua tab.
* Jangan menebak nama kolom Supabase; cek [database.md](database.md) atau skema live.

### 2.4. Pesan WhatsApp
* Jangan mengubah emoji, pemisah, urutan, atau bullet tanpa permintaan pengguna. Format ini baku untuk grup operasional dan dijaga tes.

### 2.5. Canvas
* Kompres gambar sebelum diunggah.
* `PhotoTextEditorModal.tsx` memakai Canvas 2D; gambar akhir dirender pada ukuran asli foto.
* `SignaturePad.tsx`: event sentuh memanggil `preventDefault()` agar halaman tidak bergulir saat menandatangani.

### 2.6. Shift dan penyimpanan log
* PS = 08.00–20.00, M = 20.00–08.00 WIB. Aturan tanggal awal formulir dan penempatan shift ada di [architecture.md](architecture.md) bagian 5.1. Pakai fungsi di `operationalReportService.ts` dan `shiftAssignment.ts`, jangan menghitung ulang.
* Simpan log lewat `saveOperationalLog`, ringkasan checklist lewat `saveChecklistSummary`, dan edit manual kelaikan lewat `saveManualChecklistSummary`.
* Penyimpan log: Perbaikan, Storing, Kegiatan, Kalibrasi, dan Report. **Briefing, Initial Report, dan BA Serah Terima memang tidak menyimpan log.**

### 2.7. Foto, video, dan share
* Foto laporan: `uploadPhotoToCloudinary` dengan `category`. Cadangan ke Supabase Storage sudah ditangani di dalamnya.
* Foto Preventive: hanya lewat `usePreventiveStore` dan server function. Jangan menambah cadangan; nama berkas ditentukan server.
* **Dilarang menyimpan base64 ke database**; ditolak constraint `chk_foto_urls_no_base64`.
* **Kolom baru yang menyimpan URL media wajib ditambahkan ke `referenced_media_urls()` dan `preview_report_range()`.** Bila tidak, berkasnya bisa terhapus saat Sampah dikosongkan.
* **Share**: panggil `navigator.share` seketika saat tombol ditekan, jangan menunggu unggah atau konversi video. Pasang antrean sebelum share dipanggil. Strategi per platform ada di `SHARE_MODE_BY_PLATFORM`; ubah hanya berdasar uji di iPhone dan Android. Riwayatnya: [plan 10 Nov 2026](docs/superpowers/plans/2026-11-10-video-whatsapp-share.md).
* **Warna PDF**: Tailwind v4 menghasilkan `oklch()` yang tidak dikenali html2canvas 1.4.1. Selalu buat PDF lewat `generatePdfBlob`, jangan memanggil html2pdf langsung.

### 2.8. Cetak
* Report: A4 landscape. BA Serah Terima: A4 portrait. **Jangan menaruh `@page` di `src/styles.css`**, karena menimpa orientasi tab lain; tulis di komponen tabnya.
* Tabel dan diagram kelaikan harus muat di satu lembar terakhir (`.serviceability-page-sheet`). Di Report jangan memakai kelas `html2pdf__page-break`, yang dapat menambah lembar kosong.
* Warna dan ukuran diagram kelaikan diubah di `SERVICEABILITY_STYLE` (`serviceabilityChart.ts`), bukan di komponen, agar PDF dan Excel tetap sama.

### 2.9. Database dan rahasia
* Perubahan skema ditulis sebagai berkas di `supabase/migrations/`. Menerapkannya ke produksi perlu persetujuan pengguna.
* Rahasia hanya di `src/lib/server/` dan `netlify/functions/`, tanpa awalan `VITE_`.
* Repo ini **publik**: jangan memasukkan kunci, data personel, atau rincian celah keamanan.

---

## 3. Berkas Kunci

| Berkas | Fungsi |
|---|---|
| [src/components/App.tsx](src/components/App.tsx) | Daftar tab dan navigasi |
| [src/store/useMasterDataStore.ts](src/store/useMasterDataStore.ts) | Master data dari Supabase |
| [src/store/usePreventiveStore.ts](src/store/usePreventiveStore.ts) | Status dan antrean foto Preventive |
| [src/lib/services/operationalReportService.ts](src/lib/services/operationalReportService.ts) | Log operasional, shift, kelaikan |
| [src/lib/services/cloudinaryService.ts](src/lib/services/cloudinaryService.ts) | Unggah foto dan video laporan |
| [src/lib/services/shareService.ts](src/lib/services/shareService.ts) | Share WhatsApp |
| [src/lib/services/pdfService.ts](src/lib/services/pdfService.ts) | Pembuatan PDF |
| [src/lib/services/storingPreventiveSync.ts](src/lib/services/storingPreventiveSync.ts) | Storing ke Preventive Daily |
| [src/lib/services/kalibrasiPreventiveSync.ts](src/lib/services/kalibrasiPreventiveSync.ts) | Kalibrasi ke Preventive Monthly |
| [src/lib/server/preventive.functions.ts](src/lib/server/preventive.functions.ts) | Server function Preventive |
| [src/lib/utils/waGenerator.ts](src/lib/utils/waGenerator.ts) | Pesan WhatsApp |
| [src/lib/utils/locationRules.ts](src/lib/utils/locationRules.ts) | Relasi peralatan, lokasi, titik |

---

## 4. Sebelum Menyatakan Selesai

1. `npm test`: semua lulus.
2. `npm run lint`: tidak ada **error**. Peringatan lama sudah ada; jangan menambah.
3. `npx tsc --noEmit`: bersih. CI tidak menjalankan ini.
4. `npm run build`: berhasil.
5. Perubahan tampilan: periksa di lebar 375 px.
6. Perubahan share, kamera, atau cetak: tidak tercakup tes otomatis. Sebutkan bila belum dicoba di perangkat.
7. Dokumen yang terdampak ikut diperbarui.

Skill `graphify` tersedia di `.agents/skills/graphify` untuk memetakan codebase. Hasilnya (`graphify-out/`) tidak ikut di-commit.
