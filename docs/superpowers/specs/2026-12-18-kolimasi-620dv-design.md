# Desain: Alat Bantu Kolimasi Rapiscan 620DV

Status: **bagian 1 (panduan + simulator) dibuat 18 Des 2026**; **bagian 2 (ukur dari foto + saran takik) dibuat 18 Des 2026** atas permintaan pengguna ("munculkan saja hasil inputan foto, garis rekomendasi hasil perbaikan, dan langkah perbaikannya").

## Bagian 1 — Panduan pemula + simulator semua penyebab (dibuat 18 Des 2026)

Permintaan pengguna (18 Des 2026): selain posisi generator dan putaran kolimator, mungkin penyebabnya **lubang kolimator tidak presisi, dudukan generator tidak presisi, kotoran di celah pancaran tunnel, detektor rusak, kaki mesin tidak rata**. Minta **panduan yang ramah pemula** dan **visualisasi interaktif bentuk semua parameter**.

| Bagian | File |
|---|---|
| Halaman (artifact pribadi pengguna) | `tools/kolimasi-620dv/index.html` |
| Model simulasi (fungsi murni) | `tools/kolimasi-620dv/model.mjs` |
| Tes ciri khas tiap penyebab | `tests/kolimasi-620dv-model.test.mjs` |

Isi: layar *Array Response* tiruan, skema fisik tampak depan, pancaran di permukaan detektor yang dibentangkan, 8 kontrol penyebab dengan tombol Contoh, 9 langkah kerja berurutan dari yang termudah, tabel pembeda, dan daftar fakta vs dugaan.

Keputusan saya (bisa dikoreksi):
- Tambah penyebab **keluaran generator (kV/mA) turun** walau tidak disebut pengguna, karena pola "semua pita turun bersama" juga bisa berasal dari sini, dan angkanya terlihat di layar.
- Urutan langkah: catat → cek kV/mA → bersihkan celah → kaki → dudukan → geser → putar → lekukan sisa → cek akhir. Setelan geometri paling akhir karena percuma bila dudukan longgar atau celah kotor.
- Pembeda kotoran vs lubang kolimator: kotoran menyerap merah (energi rendah) lebih banyak (fisika); celah kolimator yang sempit memotong merah dan biru sama besar (dugaan geometri). Bahwa merah = energi rendah di layar ini masih dugaan.
- Semua pola selain fakta pengguna diberi label **Dugaan**, karena belum dibandingkan dengan mesin nyata.

Revisi 18 Des 2026 (penjelasan pengguna): "dudukan generator tidak presisi" juga berarti **rangka melengkung, bergeser, dan sejenisnya**. Dipisah menjadi dua penyebab: **baut dudukan longgar** (hasil berubah-ubah antar foto) dan **rangka/dudukan bengkok** (generator miring tetap; pita yang terjauh dari generator paling mundur; tidak pulih penuh dengan geser/putar). Rangka yang bergeser lurus polanya sama dengan generator bergeser; cirinya baut slot sudah mentok. Ditambah langkah "Cek rangka dan bracket generator".

Pertanyaan pengguna: memasukkan **setting kontrol generator** sebagai parameter. Daftar lengkap setting kontrol generator 620DV belum diketahui (pencarian publik 18 Des 2026 tidak menemukan dokumentasi Rapiscan). Menunggu daftar atau foto menu dari pengguna.

- **HTR STBY** (fakta dari pengguna: angka yang bisa disetel di kontrol generator) — ditambahkan 18 Des 2026. Arti "pemanas filamen siaga" adalah dugaan dari paten generator X-ray umum (US 5,708,694; US 4,809,310). Di simulator: slider relatif terhadap nilai biasa (−50..+50%), grafik kenaikan mA, tombol "Nyalakan X-ray" yang menganimasikan 2 detik pertama. Model: hanya kecepatan naik yang berubah, bentuk jejak tidak (`rampOutput` di `model.mjs`; konstanta waktu dibuat-buat).

Revisi 18 Des 2026 (permintaan pengguna "pakai foto ini sebagai simulasi"): foto layar pengguna diukur dengan `ekstrak_foto.py` (masker warna hijau/merah/biru, tepi grafik diluruskan dengan garis, sisa 1,7 px) menjadi 10 pita × 12 kanal posisi merah dan biru (`foto-1.mjs`). Halaman menambah tampilan **Foto Anda** dan **Tumpuk** (tiruan + titik foto), panel temuan per pita, dan tombol **Cari kombinasi terdekat** (`fitPhoto`: geser + putar + rangka). Hasil pada foto ini: sisa beda bentuk 33% dari garis lurus; angka tidak unik dan arah geser tidak bisa ditentukan dari satu foto (sinyal simetris terhadap |offset|), jadi bukan diagnosis. Batas metode: tepi kanan grafik terpotong di foto, tinggi pita dianggap sama, piksel merah lebih bising. Bagian 2 (unggah foto sendiri + saran takik dari uji geser) belum dibuat, menunggu persetujuan.

Revisi 18 Des 2026 (permintaan pengguna): di halaman, tes, dan skrip ekstrak, kata **"pita"** diganti **"detektor"** (Detektor 1–10 = sepuluh pita hijau di layar). Di dokumen ini kata "pita" tetap dipakai untuk catatan lama dan berarti hal yang sama.

Revisi 18 Des 2026 (bagian 2 dibuat): bagian **Hasil foto layar Anda** jadi bagian pertama halaman. Pengguna memilih jenis foto (awal, setelah bersihkan celah, setelah setel kaki, foto ulang tanpa ubah, uji geser + takik, uji putar + takik, akhir) lalu mengunggah foto. `analisis.mjs` membaca foto di browser (port dari `ekstrak_foto.py`, diperkecil ke maks. 1600 px; tepi kiri dilanjutkan melewati celah kecil; aturan merah dilonggarkan menjadi R>110, R>G+50, R>B+40 karena foto JPEG kecil membuat merah lebih gelap; foto diterima bila ≥7 dari 10 detektor terbaca). Ditampilkan: jejak foto, **garis target** lurus tegak setinggi detektor terkuat (letak = dugaan), foto sebelumnya abu-abu, perubahan Δ per detektor, dan 9 langkah perbaikan dengan kotak "Terukur" dari foto pengguna. Saran takik = maksimin parabola per detektor (sesuai rancangan); status ditolak: kurang dari 3 posisi, terbaik di ujung rentang, atau datar (beda < 0,5% lebar). Detektor bisa diabaikan (mis. papan yang diduga rusak). Foto disimpan diperkecil di localStorage saja. Bagian "Foto Anda/Tumpuk" dan "Cari kombinasi terdekat" dihapus dari simulator (bersama `matchScore`/`fitPhoto`), karena hasilnya tidak bisa jadi diagnosis. Pembuktian: tes foto buatan (posisi diketahui, galat < 1% lebar); foto contoh 960 px di browser cocok dengan bacaan Python atas foto asli 1600 px dalam 3,4% lebar per detektor, tetapi hanya 31/120 kanal terbaca sehingga lompatan batas detektor tidak terdeteksi di ukuran itu — halaman menyebutkannya. Belum diuji dengan foto HP baru dari mesin.



Mockup: `assets/2026-12-18-kolimasi-620dv/` — `01-ukur-kelurusan.png` (versi pertama, ukur dari foto), `02-simulasi-fisik-saran.png` (versi yang diminta: simulasi fisik + saran setelan). Semua angka di mockup adalah perkiraan mata atau simulasi, bukan hasil ukur.

## Tujuan dan alasan

Teknisi SSES T2 menyetel posisi generator Rapiscan 620DV dengan melihat layar *Array Response* mesin. Sekarang penilaian "sudah pas" dan arah setelan hanya dari mata. Alat ini:

1. menampilkan **simulasi fisik** pancaran generator → kolimator → papan detektor, dan
2. memberi **saran setelan fisik**: generator digeser ke kanan/kiri berapa takik, kolimator diputar ke kanan/kiri berapa takik,

berdasarkan foto layar *Array Response* yang diambil di beberapa posisi setelan.

## Fakta yang dicek

| Fakta | Sumber |
|---|---|
| Layar *Array Response* menampilkan pita hijau berselang (±10 terlihat di foto), jejak merah dan biru, status X-ray / X CMD tercentang, `0.992 mA / 158.8 kV`, `Sequence: 28447` | Foto pengguna, 17 Des 2026 |
| Bila posisi sudah pas: **jejak lurus sejajar di semua pita** | Pengguna |
| Bila X-ray mati: **jejak pindah ke kiri** → kanan = sinyal lebih kuat | Pengguna |
| Penyetelan fisik: **generator digeser kanan–kiri** lewat **baut di lubang slot, tanpa skala mm**; **kolimator berbentuk lingkaran** dengan garis celah di tengah, **bisa diputar kanan–kiri** | Pengguna |
| 620DV = dua view (vertikal dan horizontal) | [Halaman produk Rapiscan](https://www.rapiscansystems.com/en/products/rapiscan-620dv) |
| Sinyal maksimum di semua elemen detektor bila tengah kolimator sejajar dengan detektor (prinsip umum, bukan khusus Rapiscan) | US 4,734,988 |
| Manual servis 620DV tidak ditemukan di sumber publik | Pencarian web 17 Des 2026 |

**Belum terverifikasi** (alat tidak boleh bergantung pada ini untuk saran): bentuk detektor L, jumlah papan per view, urutan pita terhadap letak papan, letak generator, jarak-jarak di dalam mesin, apakah tiap view punya generator dan kolimator sendiri.

## Sasaran

- Dari serangkaian foto di posisi takik yang berbeda, beri saran **arah dan jumlah takik** untuk geser generator dan putar kolimator.
- Simulasi fisik yang membantu teknisi memahami *mengapa* (geser = semua papan bergeser sama; putar = ujung bergeser berlawanan, tengah hampir tetap).
- Bisa dipakai di HP, di depan mesin, tanpa login.

## Bukan sasaran

- Bukan pengganti manual servis, survey meter radiasi, atau uji citra test piece.
- Tidak memberi angka mm (tidak ada skala mm di mesin).
- Tidak masuk ke aplikasi SSES T2 / Supabase (versi ini).
- Tidak ada mode kamera langsung (versi ini).

## Anti-sasaran (gagal walau secara teknis jalan)

- Alat menyebut arah setelan padahal datanya tidak cukup: hanya 1 foto, atau titik terbaik ada di ujung rentang uji (harus ekstrapolasi). Dalam kasus itu alat **wajib menolak memberi saran** dan menyuruh menambah foto/memperluas rentang.
- Simulasi skema terbaca seperti gambar mesin asli. Simulasi harus selalu berlabel "skema".

## Pendekatan yang dipertimbangkan

| | Pendekatan | Untung | Rugi |
|---|---|---|---|
| **A (dipilih, usulan saya; pengguna lanjut tanpa menolak)** | Halaman web terpisah, foto layar, riwayat di HP | Cepat jadi, tidak menyentuh aplikasi harian, bisa dibuktikan dulu di mesin | Riwayat hanya di satu HP; tiap putaran perlu foto |
| B | Fitur di Tab Generator aplikasi + Supabase | Riwayat per unit, bisa dilihat semua | Migrasi DB, menyentuh aplikasi harian sebelum metodenya terbukti |
| C | Mode kamera langsung | Tidak perlu foto berulang | Paling sulit andal (silau, goyang); akurasi belum diketahui |

## Desain

### Satuan "takik"
Teknisi menempel skala kertas di samping lubang slot dan di cincin kolimator, menandai posisi awal = 0, dan menentukan sisi "+". Semua saran dalam takik relatif terhadap tanda 0.

### Alur (3 layar: Simulasi · Foto layar · Saran setelan)
1. **Tandai posisi awal** (checklist).
2. **Uji geser generator**: foto layar di −2, −1, 0, +1, +2 takik (minimal 3 posisi; bisa ditambah). Tiap foto diberi label posisi takik.
3. **Uji putar kolimator**: sama, setelah langkah 2 diterapkan.
4. **Cek ulang**: foto akhir harus lurus sejajar; pengingat survey meter dan test piece.

Pengingat keselamatan tetap tampil: matikan X-ray sebelum menyentuh baut/kolimator.

### Pengolahan foto
- Cari area hijau otomatis (ambang warna), tampilkan 4 titik sudut yang bisa digeser, luruskan dengan transformasi perspektif.
- Hitung pita dari selang hijau gelap/terang (default hasil deteksi, bisa dikoreksi manual).
- Per pita: posisi tengah piksel merah dan biru (median) sebagai % lebar grafik. **Skor sinyal pita = rata-rata posisi merah dan biru; makin kanan makin kuat** (fakta pengguna).
- Tampilkan kelurusan (simpangan terbesar dari garis lurus terbaik), kemiringan, jarak merah–biru, dan pita yang melenceng (ambang default 3% — **nilai contoh, bisa diubah pengguna**).

### Aturan saran (satu aturan untuk geser dan putar)
Untuk tiap pita, cocokkan kurva parabola skor terhadap posisi takik. **Saran = posisi takik yang membuat pita terlemah paling kuat** (maksimin), dicari di dalam rentang yang diuji.
- Ditolak bila < 3 posisi, bila parabola tidak berpuncak, atau bila titik terbaik di ujung rentang → pesan "perluas uji ke +3/−3".
- Ditampilkan juga: sebaran puncak antar pita. Bila sebaran besar setelah langkah 2 → tanda bahwa kolimator perlu diputar.

Dasar geometrinya (turunan saya, bukan dari manual): geser generator memindah bidang pancaran sejajar (semua pita berubah serupa); putar kolimator memutar bidang pancaran di sekitar sinar tengah (pita ujung paling peka, berlawanan arah).

### Simulasi fisik (ilustrasi)
- Tampak depan skema: generator + cincin kolimator (garis celah ikut berputar), kipas pancaran, papan detektor bernomor sesuai pita, berwarna hijau/kuning/merah menurut perkiraan kena pancaran.
- Jejak pancaran di detektor yang dibentangkan: pita detektor + garis pancaran (geser = naik/turun sejajar, putar = miring berporos di tengah).
- Dua slider (geser, putar) dan perkiraan layar *Array Response*.
- Parameter skema bisa diubah (jumlah papan per lengan, urutan pita). Selalu berlabel "skema, bukan ukuran asli". **Saran setelan tidak memakai simulasi ini.**

### Penyimpanan
Di HP (localStorage) per unit dan per view: foto yang sudah diringkas (posisi per pita, bukan foto penuh), label takik, waktu. Tombol hapus sesi.

### Bentuk
Satu halaman HTML mandiri, diterbitkan sebagai artifact pribadi pengguna (tautan bisa dibagikan pengguna sendiri). Kode sumber disimpan di repo ini di `tools/kolimasi-620dv/` beserta tes logika (perspektif, deteksi pita, parabola, maksimin).

## Pembuktian
- Tes otomatis logika dengan data sintetis (posisi puncak diketahui).
- Uji deteksi pada foto pengguna: harus menemukan ±10 pita dan jejak pita teratas lebih ke kanan dibanding pita tengah (sesuai pengamatan).
- **Pembuktian sebenarnya di mesin** (oleh pengguna): saran diterapkan → foto akhir lurus sejajar → citra test piece dan survey meter normal.

## Diserahkan ke pembuat (keputusan saya, bisa dikoreksi)
- Ambang warna merah/biru/hijau ditentukan dari foto pengguna.
- Tampilan mengikuti warna aplikasi SSES T2 (ungu), font Fira.
- Default rentang uji −2..+2 takik.
