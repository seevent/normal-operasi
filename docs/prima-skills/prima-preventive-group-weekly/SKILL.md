---
name: "prima-preventive-group-weekly"
description: "Use when user meminta Weekly PRIMA (Optima) Electronica CGK T2 per GROUP ASSET (PSCP D/E/F/Umrah, SSCP E/F, Transfer Desk, HBSCP, T2 Custom, Access Control Terminal D/E/F, Breakdown & Lift) dengan QR group dan Evidence foto group dari tab Preventive / Storing aplikasi normal-operasi, via Claude in Chrome."
---

# PRIMA - Weekly per Group Asset, CGK T2 (DRAF)

**Status: DRAF, belum pernah dijalankan di Optima.** Query Supabase di bawah sudah diuji (7 Des 2026; belum ada foto group, jadi baris foto belum pernah terisi). Alur halaman Group Asset Optima (`/equipment/activity/group-assets/{id}`) BELUM pernah dilihat oleh penulis skill: bagian C wajib dijalankan sebagai penemuan, dengan screenshot, dan berhenti untuk konfirmasi user sebelum submit pertama. Setelah run pertama berhasil, tulis hasil penemuan ke bagian C dan hapus status draf.

Jalankan hanya kalau user memintanya. Skill ini men-start dan men-submit maintenance sungguhan.

## Aturan inti (ketetapan user)
1. Satu group dikerjakan lewat **QR group asset**, dengan **Evidence = foto group** minggu berjalan (bukan foto per aset).
2. Setelah maintenance group selesai, **semua aset anggota group berstatus sama: sudah dimaintenance pada minggu berjalan.**
3. Bila group berisi tipe atau merk aset berbeda, **checklist diisi per tipe / per merk** (satu checklist untuk setiap SOP berbeda), lalu **status group dicek setelah semua checklist selesai**: setiap anggota harus tercatat dicek pada minggu berjalan.

## Parameter tetap
- Browser: Claude in Chrome, tab user yang terbuka (side panel tetap terbuka sampai selesai). Situs https://optima.injourneyairports.id. Login lewat Famila Single Sign On oleh user sendiri; jangan pernah mengetik password/OTP.
- Supabase aplikasi normal-operasi: project `mpwemvdedpihlwghdmpa`. `execute_sql` hanya SELECT.
- Isian: semua task Condition = OK; Feedback = `Normal Operasi`; toggle Create Ticket/downtime mati; Notes kosong kecuali aturan UPS, buzzer Access Control, dan safety rollers di bawah (sama dengan skill `prima-preventive-weekly-start-submit`).
- Jangan menekan Approve, Revise, atau Bypass Maintenance. Aset rusak/Not OK menurut user: jangan isi OK, tanyakan dan arahkan ke ticket Corrective.
- Tanggal dari tool waktu (current_time), zona Asia/Jakarta. Jangan memakai tanggal, ID, jumlah, atau versi file dari run sebelumnya.

## A. Group yang siap dikerjakan (Supabase)
Hari operasional berganti 07.00 WIB; pakai kunci dari server:
```sql
with k as (select (public.preventive_current_keys()->>'weekly')::date w),
c as (  -- foto group Weekly minggu ini; cadangan: foto group Daily terbaru di minggu yang sama (kolase Storing masuk ke Daily)
  select l.group_id, l.period, l.period_key, l.photo_index, l.secure_url,
         row_number() over (partition by l.group_id order by (l.period = 'WEEKLY') desc, l.period_key desc, l.photo_index) rn
  from public.preventive_group_photo_log l, k
  where (l.period = 'WEEKLY' and l.period_key::date = k.w) or (l.period = 'DAILY' and l.period_key::date >= k.w)),
gp as (select group_id, secure_url, period || ' ' || period_key sumber, 1 n_foto from c where rn = 1)
select g.id, g.name grp, g.qr_public_id, g.qr_target, gp.secure_url, gp.sumber,
       count(a.equipment_number) filter (where a.active and 'W' = any(a.periods::text[]) and coalesce(a.location_override, '') <> 'Gudang') anggota_weekly,
       string_agg(distinct a.asset_type, ', ') tipe
from public.preventive_groups g
left join gp on gp.group_id = g.id
left join public.prima_assets a on a.group_id = g.id
group by g.id, g.name, g.sort_order, g.qr_public_id, g.qr_target, gp.secure_url, gp.sumber
order by g.sort_order, g.name;
```
Anggota per group (dipakai untuk pengelompokan tipe dan cek status di E):
```sql
select g.name grp, a.equipment_number, a.name, a.asset_type
from public.prima_assets a join public.preventive_groups g on g.id = a.group_id
where a.active and 'W' = any(a.periods::text[]) and coalesce(a.location_override, '') <> 'Gudang'
order by g.sort_order, a.asset_type, a.name;
```
- Evidence: foto group Weekly minggu ini; bila tidak ada, foto group Daily terbaru di minggu yang sama (sama dengan aturan foto cadangan skill per aset Weekly). Sebut `sumber` per group di laporan.
- Dikerjakan: group dengan `secure_url` terisi **dan** QR (`qr_target` atau `qr_public_id`).
- Tidak dikerjakan, sebut di laporan: tanpa foto group minggu ini; tanpa QR.
- Kunci `weekly` adalah hari Minggu awal periode (reset Minggu 07.00 WIB). Run Minggu 00.00-07.00: berhenti dan tanyakan user.
- `prima_assets` tidak punya kolom merk. Merk/SOP dibaca dari Optima (bagian C), bukan ditebak dari nama.

Tampilkan ke user sebelum mulai: daftar group yang akan dikerjakan, jumlah anggota, tipe di dalamnya, dan group yang dilewati beserta alasannya.

## B. Link group
- `qr_target` terisi: itu isi QR group, bentuknya `https://optima.injourneyairports.id/equipment/activity/group-assets/{uuid}`. Pakai langsung.
- `qr_target` kosong (mis. 4 group Access Control bawaan): ambil gambar QR dari Cloudinary (`public_id` = `qr_public_id`), tampilkan di tab Optima, screenshot dengan `zoom` `save_to_disk: true`, lalu decode dengan pyzbar (cara sama dengan bagian C skill `prima-preventive-weekly-start-submit`). Isinya harus berpola URL group-assets di atas; kalau tidak, jangan kerjakan group itu.

## C. Penemuan alur Group Asset Optima (WAJIB di run pertama; isi bagian ini setelahnya)
Belum diketahui, dan harus dibaca dari halaman, bukan ditebak:
1. Buka link group. Screenshot. Catat teks tombol yang ada (mis. Check Now / Checklist Now / Start Now) dan apakah daftar checklist tampil per tipe aset atau per SOP/merk.
2. Catat apakah ada timer Start Now → Complete Now seperti per aset, dan apakah Evidence dan Feedback diminta per checklist atau sekali per group.
3. Catat apakah menyelesaikan checklist group otomatis menandai setiap aset anggota (Last Checked di minggu berjalan di daftar `/equipment/activity`).
4. **Berhenti.** Laporkan temuan 1-3 dengan screenshot ke user, dan minta konfirmasi alur sebelum submit pertama. Kalau Optima tidak menyediakan maintenance per group (hanya daftar aset), katakan dengan jelas; jangan beralih diam-diam ke submit per aset.

## D. Isi checklist per tipe / merk
Untuk setiap checklist yang ditawarkan halaman group (satu per tipe atau per SOP/merk):
1. Semua task Condition = OK.
2. Notes task UPS (kata utuh `UPS`): persis `Menggunakan UPS Central`. Checklist ACCESS CONTROL SYSTEM: task berisi kata utuh `buzzer` Notes persis `Buzzer dinonaktifkan`; kalau tidak ada baris buzzer, berhenti dan tanyakan. Bila checklist untuk X-Ray Bagasi HBSCP/Breakdown: task `Pemeriksaan safety rollers (spring roller) pada sisi input dan output` Notes persis `Tidak ada safety rollers`. Notes lain kosong. Cari baris lewat teks task, jangan lewat nomor urut.
3. Feedback `Normal Operasi`.
4. Evidence: unduh `secure_url` foto group, beri nama file `{nama group, spasi -> _}_{YYYYMMDD}.jpg`, unggah tepat 1 file. **Gerbang Evidence:** Complete Now hanya digeser setelah unggahan selesai dan tercatat tepat satu file yang namanya memuat nama group. Kotak nama file di dialog bukan bukti.
5. Kalau Optima menampilkan timer: durasi mengikuti rentang tipe di skill `prima-preventive-weekly-start-submit` (X-Ray 10-15 menit; tipe lain 5-10 menit), memakai tipe dengan rentang terpanjang di checklist itu. Ini belum dikonfirmasi user; tanyakan di C4.
6. Gerbang gagal → jangan submit; Close, screenshot, catat gagal.

## E. Cek status group (setelah semua checklist group selesai)
1. Buka `/equipment/activity`, Electronica, Terminal 2, Show 100, baca semua halaman.
2. Setiap anggota group (query A kedua) harus: Last Checked di minggu berjalan (sejak Minggu 07.00 WIB), status Waiting Approval/Finished.
3. Anggota yang belum tercatat: jangan submit per aset otomatis (berisiko dobel). Laporkan per group, tanyakan user.
4. Kalau anggota juga punya foto per aset minggu ini, skill per aset (`prima-preventive-weekly-start-submit`) yang dijalankan sesudahnya akan menemukannya sudah dicek dan melewatinya (`SKIP_SUDAH_DICEK`) bila Optima memang menandai anggota pada langkah 2. Belum terverifikasi; laporkan apa yang terlihat.

## F. Laporan
- Per group: checklist yang diisi (tipe/merk), file Evidence yang lolos gerbang, jam start/selesai bila ada timer, hasil cek status anggota (x/y tercatat minggu ini).
- Group dilewati: tanpa foto group, tanpa QR, QR tidak terbaca, alur tidak dikonfirmasi.
- Gagal: alasan per group / per checklist.
- Department Head memeriksa lewat My Task sebelum Approve. Kalau ada yang tersubmit tanpa Evidence atau Notes yang benar: sarankan Revise, jangan perbaiki dari akun teknisi.
