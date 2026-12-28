# Foto Storing masuk ke setiap aset Preventive Daily

Status: disetujui pengguna 27 Des 2026, berdasarkan dua gambar rancangan di `assets/2026-12-27-storing-foto-per-aset/`.
Menggantikan bagian "foto group" dari `2026-12-07-storing-preventive-daily-design.md` untuk kiriman dari tab Storing.

## Maksud

Laporan Storing PSCP D mengisi foto X-Ray ke semua baris X-Ray PSCP D di tab Preventive, foto WTMD ke semua baris WTMD, dan
seterusnya. Yang tidak dilaporkan tetap "Belum".

## Aturan (ketetapan pengguna)

1. X-Ray, WTMD, HHMD, Body Scanner, ETD: semua aset sejenis di lokasi yang dicentang. HBSCP dan X-Ray Conveyor Belt mengikuti nomor.
2. Access Control Rampout, Aviobridge, BL, Arrival: semua pintu di lokasi itu; nomor pintu diabaikan.
3. Access Control Breakdown & Lift: satu foto kumpulan masuk ke semua tempat yang dicentang. Tombol "Pilih semua Breakdown & Lift (n)"
   mencentang semua tempat anggota group itu. Daftarnya dibaca dari keanggotaan group di database; Lift Difable E ikut sendiri begitu
   asetnya aktif dan tidak di gudang.
4. Aset yang sudah punya foto sendiri pada periode Daily berjalan mendapat foto tambahan di nomor kosong berikutnya (paling banyak 10);
   foto lamanya tidak ditimpa. (Diubah pengguna 28 Des 2026; semula tidak ditambah.)
5. Storing tidak lagi mengirim foto group. Foto group manual di tab Preventive tetap ada.
6. Hanya Daily. Video dan aset gudang tidak ikut. Format WhatsApp dan `laporan_operasional` tidak berubah.

## Pendekatan

- A. Browser mengunggah sekali per aset (seperti Kalibrasi): PSCP Umrah = 23 unggahan setelah WhatsApp terbuka. Ditolak: sejak 20 Des
  hanya 101 dari 145 foto Storing yang tercatat dalam 5 menit lewat jalur unggah dari browser.
- **B. Dipilih.** Browser mengunggah satu foto arsip per peralatan; server menyalinnya ke tiap aset (Cloudinary menerima URL sebagai
  `file`) dan mencatatnya lewat RPC `record_preventive_photo`. Tanpa migrasi; skill PRIMA per aset tidak berubah.
- C. Hanya pemetaan tampilan: skill PRIMA tidak menemukan foto per aset, dan RPC menolak URL yang bukan milik aset.

## Batasan server

- Sumber hanya URL Cloudinary milik cloud sendiri, folder `SSES_T2_Dokumentasi/Storing`, versi paling lama 15 menit.
- Paling banyak 6 aset per permintaan (batas fungsi sinkron Netlify 60 detik).
- Periode Daily dihitung server dan harus sama dengan yang dituju klien.
- Hasil per aset: `saved` / `skipped` (foto yang sama persis sudah ada, atau sudah 10 foto) / `failed`. Foto sama dikenali dari ETag
  Cloudinary, supaya percobaan ulang dan laporan yang dikirim dua kali tidak menggandakan foto. Satu aset gagal tidak menggagalkan yang lain.

## Gagal

Yang gagal dicoba sekali lagi otomatis, lalu ditandai "Gagal tersimpan" dengan tombol Retry di tab Preventive (selama halaman belum
dimuat ulang). Bila foto arsip jatuh ke penyimpanan cadangan Supabase, penyalinan tidak dijalankan dan semua aset ditandai gagal.

## Di luar cakupan

Penanda "salinan dari Storing" (butuh kolom baru), Weekly/Monthly, penghapusan foto group lama.
