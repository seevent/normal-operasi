# Storing → Foto Group Preventive Daily — Implementation Plan (v3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** Task 1-6 diterapkan (7 Des 2026). Group mengikuti Group Asset OPTIMA (10 group, 101 aset) lewat migrasi
`supabase/migrations/20261207150000_preventive_groups_place_assets.sql`, yang sudah diterapkan ke database produksi
(riwayat migrasi 7 Des 2026). Pengiriman foto group dari Storing digantikan plan 2026-12-27. QR group diunggah lewat tab Data. Task 8 diganti skill PRIMA group-daily/weekly (di luar repo).
QA tampilan: `docs/superpowers/specs/assets/2026-12-07-storing-preventive-daily/impl-*.png` (respons Supabase dimodifikasi di browser
menyerupai keadaan setelah migrasi + 1 foto group PSCP E; tidak ada tulis ke database). Unggah sungguhan belum diuji.

**Goal:** Kolase Storing tersimpan sebagai foto group Preventive Daily untuk tiap group yang tersentuh laporan, dan foto group menjadikan setiap aset anggotanya "Tersimpan". Group bisa dibuat untuk peralatan tempat (PSCP, SSCP, HBSCP, dst.).

**Architecture:**
- Group tujuan diturunkan dari aset yang cocok (`matchKalibrasiToPreventive`) → `groupId` aset; tidak ada peta lokasi→group yang ditulis tangan.
- Status aset = foto sendiri, atau foto group pada periode berjalan (fungsi murni baru di `preventiveStatus.ts`).
- Unggah memakai `usePreventiveStore.upload('DAILY', groupPseudoAsset(g), kolase)`; tidak ada server function baru.

**Tech Stack:** React 19 + TypeScript, Zustand, Supabase (baca saja), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-storing-preventive-daily-design.md` (Revisi v3 + v2)

## Global Constraints

- `navigator.share` dipanggil seketika; unggah foto group di latar belakang (`agent.md` 2.7).
- Group tanpa QR: dilewati dengan pesan, bukan galat (server menolak foto group tanpa QR).
- Periode tujuan = `keys.DAILY` server; laporan dari periode Daily yang sudah tutup tidak dikirim.
- Format WA dan `laporan_operasional` tidak berubah. Video tidak dikirim.
- Aset di gudang tidak dihitung (`countedAssetsForPeriod`).

## Review Focus

- Foto sendiri selalu didahulukan atas foto group; status "lewat foto group" hanya bila aset tidak punya foto sendiri (Task 1 test).
- Foto group periode kemarin tidak membuat aset hari ini Tersimpan (Task 1 test).
- Hapus foto group terakhir → aset anggota kembali "Belum" (Task 1 test, QA).
- Angka ringkasan tab Preventive (total/tersimpan/filter "Belum") ikut aturan baru (Task 3).
- Kartu peralatan tempat yang punya group tetap urut per line (Task 3).

---

### Task 1: Status lewat foto group (fungsi murni)

**Files:**
- Modify: `src/lib/utils/preventiveStatus.ts`
- Modify: `src/store/usePreventiveStore.ts` (`statusOf` menerima `groupId` aset)
- Test: `tests/preventive-status.test.mjs`

- [ ] Test: aset tanpa foto + group tersimpan hari ini → `'saved'` dan `via: 'group'`; aset punya foto sendiri → `via: 'self'`; group tersimpan kemarin → `'idle'`; aset tanpa group → perilaku lama.
- [ ] Implementasi `deriveAssetStatus(own, groupSaved, key)`; `statusOf(state, period, asset)` memakai `rowKey(period, groupRowId(asset.groupId))`.

### Task 2: Group untuk peralatan tempat

**Files:**
- Modify: `src/lib/utils/preventiveGrouping.ts` (`isGroupedAsset` tidak lagi mengecualikan tipe tempat; tambah `groupForPlaceCard`)
- Modify: `src/components/features/preventive-assets/PreventiveGroupManager.tsx` (hapus saringan baris 301)
- Test: `tests/preventive-group-asset.test.mjs`, `tests/preventive-place-grouping.test.mjs`

- [ ] Test: aset tempat dengan `groupId` tetap muncul di kartu tempatnya (urut per line), dan kartu itu membawa info group bila **semua** aset di kartu satu group; bila campur, kartu tidak membawa group (dilaporkan di tab Data).
- [ ] Test regresi: 4 group Access Control tetap tampil sama.

### Task 3: Tampilan tab Preventive

**Files:**
- Modify: `src/components/features/TabPreventive.tsx`, `preventive/PreventiveGroupCard.tsx`, `preventive/PreventiveAssetRow.tsx`
- Modify: `src/lib/utils/preventiveGroups.ts` (pindahkan objek `pseudo` menjadi `groupPseudoAsset(group)`)

- [ ] Baris "Foto group" muncul di kartu tempat yang punya group (layar `v3-2`).
- [ ] Baris aset yang tersimpan lewat group: thumbnail foto group, label "lewat foto group".
- [ ] `summarize` dan filter memakai status baru.

### Task 4: Group tujuan dari form Storing (fungsi murni)

**Files:**
- Create: `src/lib/utils/storingPreventiveGroups.ts`
- Test: `tests/storing-preventive-groups.test.mjs`

- [ ] Test dengan data nyata: AC @ Aviobridge D, BL D, Breakdown D, Lift D → [TERMINAL D, BREAKDOWN & LIFT]; AC @ HBSCP Umrah, Breakdown Umrah → [BREAKDOWN & LIFT] sekali; X-Ray, WTMD @ PSCP E dengan group PSCP E (fixture) → [PSCP E]; group tanpa QR → `skipped`.
- [ ] `expandStoringNomor` untuk `1.1-1.6`, `2,4,6`, `1-7`, `11-14`; Access Control menyaring nomor sendiri (pencocok lama mengabaikan nomor AC).
- [ ] `storingDailyKey(tanggal, jam)`: `('2026-12-06','23:30')`→`2026-12-06`, `('2026-12-07','06:30')`→`2026-12-06`, `('2026-12-07','07:00')`→`2026-12-07`.

### Task 5: Layanan kirim kolase

**Files:**
- Create: `src/lib/services/storingPreventiveSync.ts` (pola `kalibrasiPreventiveSync.ts`)

- [ ] refresh store → cek periode → `upload('DAILY', groupPseudoAsset(g), kolase)` per group → `{ skipped, groups, saved, failed }`.

### Task 6: Pasang di tab Storing

**Files:**
- Create: `src/components/features/storing/StoringPreventiveGroupPreview.tsx`
- Modify: `src/components/features/TabStoring.tsx`

- [ ] Preview group tujuan + jumlah aset yang akan Tersimpan + group yang dilewati (layar `v3-3` A).
- [ ] Panggil layanan Task 5 di blok latar belakang `handleStoringSubmit` setelah `generatedCollageFile` siap; hasil lewat `sayPet`.

### Task 7: Verifikasi

- [ ] `node --test` lulus; `npm run build` berhasil.
- [ ] QA HP: Storing AC Terminal D → baris foto group Terminal D tersimpan, 17 aset berstatus Tersimpan (lewat foto group).
- [ ] Buat group PSCP E di tab Data tanpa QR → Storing PSCP E: WA terkirim, group dilewati dengan pesan.
- [ ] Database: `preventive_group_photo_log` 1 baris per group untuk `period_key` hari itu.

### Task 8: Pengisian PRIMA/Optima — menunggu keputusan P1/P2/P3

- [ ] P1: draf perubahan query di skill PRIMA (union `preventive_photo_log` dengan anggota group dari `preventive_group_photo_log`, evidence = `secure_url` foto group). Skill ada di luar repo; pengguna yang memperbarui.
- [ ] P2 / P3: rancang setelah dipilih.
