# Storing → Foto Group Preventive Daily — Implementation Plan (v2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** belum diterapkan. Menggantikan plan v1 (kamera per aset). Task 6 menunggu keputusan pengguna no. 1 di spec.

**Goal:** Kolase Storing Access Control otomatis tersimpan sebagai foto group asset Preventive Daily untuk tiap group yang disentuh laporan itu.

**Architecture:** Fungsi murni menurunkan group tujuan dari form Storing (pencocok `matchKalibrasiToPreventive` → `group_id` aset).
Layanan baru meniru `kalibrasiPreventiveSync.ts`: refresh store, cek periode, lalu `usePreventiveStore.upload('DAILY', barisSemuGroup, kolase)`.
Dipanggil dari blok latar belakang `handleStoringSubmit`, setelah kolase jadi.

**Tech Stack:** React 19 + TypeScript, Zustand (`usePreventiveStore`), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-storing-preventive-daily-design.md` (bagian "Revisi v2")

## Global Constraints

- `navigator.share` tetap dipanggil seketika; unggah foto group tidak boleh ditunggu sebelum share (`agent.md` 2.7).
- Satu jalur unggah: `usePreventiveStore.upload`. Tidak ada server function baru.
- Periode tujuan = `keys.DAILY` dari server; laporan di periode Daily lain → tidak dikirim, pengguna diberi tahu.
- Format WA (`generateWA_Storing`) dan data `laporan_operasional` tidak berubah.
- Video tidak dikirim ke Preventive.

## Review Focus

- Laporan yang menyentuh 2 group mengunggah ke keduanya, tidak dobel ke group yang sama (Task 1 test).
- Group tanpa QR dilewati dengan alasan, bukan galat (Task 1 test).
- Batas 10 foto/group: kegagalan tampil di maskot, foto lain tetap jalan (Task 3).
- Storing shift malam dikirim setelah 07.00 → tidak masuk ke hari berikutnya (Task 2 test).

---

### Task 1: Group tujuan dari form Storing (fungsi murni)

**Files:**
- Create: `src/lib/utils/storingPreventiveGroups.ts`
- Test: `tests/storing-preventive-groups.test.mjs`

- [ ] Test dulu, memakai nama aset dan group nyata (`prima_assets`, `preventive_groups`):
  - Access Control @ Aviobridge D, BL D, Breakdown D, Lift D → [TERMINAL D, BREAKDOWN & LIFT].
  - Access Control @ Rampout F, Arrival F → [TERMINAL F].
  - Access Control @ Ruang Monitoring E1 → [BREAKDOWN & LIFT].
  - Access Control @ HBSCP Umrah, Breakdown Umrah → [BREAKDOWN & LIFT] (satu kali saja).
  - X-Ray, WTMD @ PSCP E → [] (bukan group; ditangani Task 6).
  - Group dengan `qrPublicId: null` → masuk daftar `skipped` dengan alasan "belum punya QR".
- [ ] Implementasi `storingGroupTargets(form, assets, groups)` → `{ groups: PreventiveGroup[]; skipped: {group, reason}[] }`:
  aset cocok = `matchKalibrasiToPreventive([{ peralatan, acLokasi }], countedAssetsForPeriod(assets,'DAILY'))`; ambil `groupId` unik; urutkan menurut `sortOrder`.
- [ ] `storingDailyKey(tanggal, jam)` meniru `kalibrasiMonthlyKey` dengan `periodKey('DAILY', …)`; test: `('2026-12-06','23:30')`→`2026-12-06`, `('2026-12-07','06:30')`→`2026-12-06`, `('2026-12-07','07:00')`→`2026-12-07`.

### Task 2: Baris semu group dipakai bersama

**Files:**
- Modify: `src/lib/utils/preventiveGroups.ts` (tambah `groupPseudoAsset(group)`)
- Modify: `src/components/features/preventive/PreventiveGroupCard.tsx` (pakai helper itu, tanpa ubah perilaku)
- Test: `tests/preventive-group.test.mjs` (tambah kasus helper)

- [ ] Pindahkan objek `pseudo` dari `GroupPhotoSection` ke helper; tab Preventive dan Storing memakai helper yang sama sehingga kunci baris (`rowKey('DAILY', 'GRP:{id}')`) identik.

### Task 3: Layanan kirim kolase ke foto group

**Files:**
- Create: `src/lib/services/storingPreventiveSync.ts`
- Test: lewat Task 1 (logika murni); layanan diuji di QA (Task 5).

- [ ] `sendStoringCollageToPreventiveGroups({ form, tanggal, jam, file })`, pola sama dengan `sendKalibrasiPhotosToPreventive`:
  refresh store → `keys` → bila `storingDailyKey !== keys.DAILY` return `skipped` → untuk tiap group: `upload('DAILY', groupPseudoAsset(g), file)`, hitung tersimpan dari bertambahnya `saved[k].photos.length`.
- [ ] Return `{ skipped, groups, saved, failed }`.

### Task 4: Pasang di tab Storing

**Files:**
- Create: `src/components/features/storing/StoringPreventiveGroupPreview.tsx` (meniru `KalibrasiPreventivePreview.tsx`)
- Modify: `src/components/features/TabStoring.tsx`

- [ ] Muat store saat mount (seperti `TabKalibrasi.tsx` baris 30–32).
- [ ] Tampilkan preview (layar `v2-1`) di bawah `LiveCollagePreview` bila ada group tujuan.
- [ ] Di blok `(async () => { … })()` `handleStoringSubmit`: setelah unggah Cloudinary lama, bila `generatedCollageFile` ada dan berupa gambar, panggil layanan Task 3, lalu `sayPet` sesuai hasil (berhasil / dilewati karena periode / gagal + "Retry dari tab Preventive").

### Task 5: Verifikasi

- [ ] `node --test` lulus; `npm run build` berhasil.
- [ ] QA di HP: Storing AC @ Aviobridge D + Lift D dengan 3 foto → share WA terbuka seketika; tab Preventive menampilkan foto di "Foto group … TERMINAL D" dan "… BREAKDOWN & LIFT".
- [ ] Cek di database: `select group_id, photo_index from preventive_group_photo_log where period='DAILY' and period_key = <hari itu>` → 1 baris per group.
- [ ] Matikan jaringan saat share → maskot memberi tahu gagal; Retry dari tab Preventive berhasil.

### Task 6: Storing non-Access Control — menunggu keputusan pengguna (spec v2, keputusan no. 1)

- [ ] Opsi A (group per tempat), B (kolase ke tiap aset), atau C (tidak dikirim). Rancang task setelah dipilih.
