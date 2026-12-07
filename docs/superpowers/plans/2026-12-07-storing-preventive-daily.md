# Storing → Preventive Daily Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** belum diterapkan; menunggu persetujuan desain dan jawaban "Keputusan yang masih milik pengguna".

**Goal:** Tiap foto di tab Storing tercatat sebagai foto Preventive Daily satu aset, dengan status yang sama seperti di tab Preventive.

**Architecture:** Fungsi murni mengubah form Storing menjadi entri pencocok dan memakai `matchKalibrasiToPreventive` yang sudah ada.
Komponen panel baru di Storing membaca/menulis lewat `usePreventiveStore` (jalur unggah Preventive yang sudah ada).
Foto per aset juga dimasukkan ke state `photos` Storing agar kolase WA tidak berubah cara kerjanya.

**Tech Stack:** React 19 + TypeScript, Zustand (`usePreventiveStore`, `useMasterDataStore`), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-07-storing-preventive-daily-design.md`

## Global Constraints

- Periode tujuan selalu `DAILY` periode berjalan dari `usePreventiveStore.keys` (jam server), bukan jam perangkat.
- Unggah hanya lewat `usePreventiveStore.getState().upload('DAILY', asset, file)`. Tidak ada jalur unggah Preventive baru.
- `navigator.share` pada tombol WA tetap dipanggil seketika; tidak menunggu unggahan Preventive.
- Format `generateWA_Storing` tidak berubah.
- Mobile: touch target ≥ 44 px, input 16 px.

## Review Focus

- Aset di gudang atau tanpa periode Daily tidak muncul (Task 1 test).
- Rentang nomor `1.1-1.6`, `2,4,6`, `1-7`, `11-14` dikembangkan benar; `11-14` tidak menghasilkan aset (tidak ada di PRIMA) dan dilaporkan "tidak cocok" (Task 1 test).
- Tanggal/pukul Storing di periode Daily yang sudah tutup → peringatan, unggahan tetap ke periode berjalan (Task 2 test).
- Baris yang sedang mengunggah tidak bisa diunggah dua kali (perilaku store yang ada, diuji di Task 3 QA).
- Hapus foto di daftar Storing **tidak** menghapus foto Preventive yang sudah tersimpan (Task 4).

---

### Task 1: Pencocok Storing → aset Daily (fungsi murni)

**Files:**
- Create: `src/lib/utils/storingPreventiveMatch.ts`
- Test: `tests/storing-preventive-match.test.mjs`

- [ ] Tulis test dulu memakai nama aset nyata dari `prima_assets` (pola sama dengan `tests/kalibrasi-preventive-match.test.mjs`):
  - "X-Ray, WTMD, Body Scanner, HHMD @ PSCP E" → 15 aset (5 X-Ray Kabin, 4 WTMD, 5 HHMD, 1 Body Scanner).
  - "Access Control @ Aviobridge D" → 7 aset Avio D1–D7; "Rampout D" nomor `2,4,6` → D2, D4, D6.
  - "Access Control @ Rampout F" nomor `3` → **hanya** Rampout F3. Catatan: jalur Access Control di `matchKalibrasiToPreventive` saat ini mengabaikan nomor (dicek: "Rampout D" mengambil D2, D4, D6 tanpa melihat nomor), jadi pembungkus Storing harus menyaring nomor sendiri.
  - "X-Ray @ HBSCP" nomor `1.1-1.6` → HBSCP 1.1–1.6 saja.
  - "X-Ray @ X-Ray Conveyor Belt" nomor `15-16` → Belt 15, 16; nomor `11-14` → 0 aset + unmatched.
  - "ATRS, Extension Conveyor" → unmatched dengan `REASON_NOT_IN_PREVENTIVE`.
- [ ] Implementasi:
  - `expandStoringNomor(nomor: string): string[]` — `a-b` (bilangan bulat atau `x.y` dengan awalan sama), `a,b,c`, tunggal, kosong → `[]`.
  - `storingToEntries(form): KalibrasiEntryLike[]` — Access Control → `{ peralatan, acLokasi }`; lainnya → satu entri per lokasi per nomor (`lokasi2` kosong = semua titik).
  - `matchStoringToDaily(form, assets, penempatan)` = `matchKalibrasiToPreventive(storingToEntries(form), countedAssetsForPeriod(assets, 'DAILY'), penempatan)`.
- [ ] `node --test tests/storing-preventive-match.test.mjs` lulus.

### Task 2: Peringatan periode

**Files:**
- Modify: `src/lib/utils/storingPreventiveMatch.ts`
- Test: `tests/storing-preventive-match.test.mjs`

- [ ] Test: `storingDailyKey('2026-12-06', '23:30')` = `2026-12-06`; `('2026-12-07','06:30')` = `2026-12-06`; `('2026-12-07','07:00')` = `2026-12-07`; input rusak → `null`.
- [ ] Implementasi meniru `kalibrasiMonthlyKey` dengan `periodKey('DAILY', …)`.

### Task 3: Panel Preventive Daily di tab Storing (layar 1)

**Files:**
- Create: `src/components/features/storing/StoringPreventivePanel.tsx`
- Modify: `src/components/features/TabStoring.tsx` (pasang panel setelah blok Lokasi; muat `usePreventiveStore.refresh()` saat mount seperti `TabKalibrasi.tsx` baris 30–32)
- Test: `tests/storing-preventive-panel-wiring.test.mjs` (uji struktur/wiring seperti `tests/tab-preventive-structure.test.mjs`)

- [ ] Panel menampilkan grup per tipe aset, progres `tersimpan/total`, status baris dari `saved`/`locals` store (`rowKey('DAILY', equipmentNumber)`).
- [ ] Tombol kamera per baris: `<input type="file" accept="image/*" capture="environment">` → `upload('DAILY', asset, file)` → `onPhotoTaken(asset, file)`.
- [ ] "Foto berurutan": buka kamera untuk aset pertama yang belum tersimpan; setelah foto dipilih, lanjut ke aset berikutnya sampai pengguna batal.
- [ ] Peringatan periode (layar 4A) bila `storingDailyKey(tanggal, waktuSelesai) !== keys.DAILY`.
- [ ] Daftar unmatched (layar 4C).
- [ ] QA di HP (375–430 px): unggah, gagal (matikan jaringan) → Retry, unggah ganda ditolak.

### Task 4: Foto bertanda aset dan kolase (layar 2 & 3)

**Files:**
- Modify: `src/components/shared/PhotoUploader.tsx` (tipe `Photo` + label opsional `assetTag?: { equipmentNumber: string; name: string }`)
- Create: `src/components/features/storing/AssetPickerSheet.tsx`
- Modify: `src/components/features/TabStoring.tsx`

- [ ] Foto dari panel masuk ke `photos` dengan `assetTag`; foto dari "Tambah foto" membuka `AssetPickerSheet`.
- [ ] Ringkasan di bawah tombol WA: jumlah tersimpan / gagal / belum ditandai.
- [ ] Menghapus foto dari daftar Storing hanya menghapus dari kolase (hapus foto Preventive tetap lewat tab Preventive).
- [ ] Perilaku foto tanpa tanda mengikuti keputusan pengguna no. 1 di spec.

### Task 5 (Fase 2, hanya bila disetujui): label "via Storing"

**Files:**
- Create: `supabase/migrations/<timestamp>_preventive_photo_source.sql` (kolom `source text` nullable, default null)
- Modify: server function konfirmasi di `src/lib/server/preventiveUpload.server.ts`, `preventiveDataService.ts`, `PreventiveAssetRow.tsx`

- [ ] Rancang ulang setelah keputusan pengguna no. 2; tidak dikerjakan di fase 1.

### Verifikasi akhir

- [ ] `node --test` seluruhnya lulus.
- [ ] `npm run build` berhasil.
- [ ] Uji lapangan satu lokasi (mis. PSCP E): jumlah aset Tersimpan di tab Preventive = jumlah foto bertanda di Storing; dicek juga langsung di `preventive_photo_log` untuk `period_key` hari itu.
