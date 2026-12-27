# Storing → Foto per Aset Preventive Daily — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Foto tiap peralatan di laporan Storing tersimpan sebagai foto setiap aset Preventive Daily yang jenis dan lokasinya cocok.

**Architecture:** Fungsi murni menentukan aset tujuan. Browser mengunggah satu foto arsip per peralatan, lalu server function menyalin foto itu dari URL Cloudinary ke public_id tiap aset dan mencatatnya. Store Preventive memegang status per baris sehingga Retry memakai jalur yang ada.

**Tech Stack:** React 19 + TypeScript, Zustand, TanStack Start server function, Cloudinary Upload API, Supabase RPC, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-27-storing-foto-per-aset-design.md`

## Global Constraints

- `navigator.share` dipanggil seketika; tidak menunggu unggah (`agent.md` 2.7).
- Tanpa migrasi database. Format WA dan `laporan_operasional` tidak berubah (urutan `foto_urls` sama).
- Target sentuh tombol minimal 44 px.
- `MAX_COPY_ASSETS = 6` aset per permintaan.

## Review Focus

- Dua laporan untuk lokasi yang sama: laporan kedua tidak menimpa foto pertama (Task 2, `skipped`).
- Satu aset ditolak Cloudinary: aset lain tetap tersimpan (Task 2).
- URL sumber palsu, milik cloud lain, atau foto lama: ditolak tanpa mengunggah (Task 2).
- Laporan dikirim melewati pukul 07.00: tidak tercatat ke hari yang salah (Task 2, `expectedKey`).
- Lokasi yang asetnya di gudang: pengguna melihat alasannya (Task 1).

### Task 1: Aset tujuan (murni)

**Files:** Rename `src/lib/utils/storingPreventiveGroups.ts` → `storingPreventiveAssets.ts`; test `tests/storing-preventive-assets.test.mjs`.

**Produces:** `planStoringAssets(form, assets: PreventiveAsset[], penempatan?) → { assets; warehouse; unmatched }`, `breakdownLiftLocations(locations, assets, groups) → string[]`, `storingDailyKey`, `expandStoringNomor`, `storingToEntries` (tetap).

- [x] Tes: jumlah PSCP D 5/3/5/2/1; Rampout D nomor 2 → 3 pintu; Aviobridge F + BL F → 14; HBSCP 1.1-1.6 → 6; Belt 15-16 → 2; ATRS → 0; empat keadaan Lift Difable E (11/11/11/12) + `warehouse`; tombol pilih semua 11 lalu 12.
- [x] Jalankan, pastikan gagal; implementasi; pastikan lulus; commit.

### Task 2: Server menyalin foto

**Files:** Create `src/lib/server/preventiveCopy.server.ts`; modify `preventiveUpload.server.ts` (ekspor `recordPhoto`, `isCompressed`), `preventive.functions.ts`, `preventiveTypes.ts`; test `tests/preventive-copy-server.test.mjs`.

**Produces:** `copyPhotoToAssets({ period, expectedKey, sourceUrl, equipmentNumbers }, deps) → Promise<CopyResult>`; server function `copyPreventivePhotoFn`; `CopyResult = { periodKey, results: CopyItem[] }`, `CopyItem = { equipmentNumber } & ({ status:'saved', photoIndex, version, secureUrl } | { status:'skipped' } | { status:'failed', error })`.

- [x] Tes: tersimpan per aset dengan tanda tangan benar; sudah berfoto → `skipped`; satu gagal; gudang/nonaktif/tak terjadwal → `failed`; URL asing/lama → `bad_request` tanpa unggah; periode berganti → `period_changed`; >6 atau duplikat ditolak; rahasia tidak bocor.
- [x] Jalankan, pastikan gagal; implementasi; pastikan lulus; commit.

### Task 3: Klien dan store

**Files:** Create `src/lib/utils/storingPreventiveCopy.ts` (`copyInChunks(assets, copy, { size, concurrency }) `, sekali ulang untuk yang gagal; `storingCopyMessage`); modify `usePreventiveStore.ts` (`copyFromUrl(period, assets, sourceUrl, file, copy?)`), `storingPreventiveSync.ts` (`sendStoringPhotoToPreventive`); test `tests/storing-preventive-copy.test.mjs`.

- [x] Tes: 23 aset → 4 permintaan ≤ 6; yang gagal diulang sekali; permintaan yang melempar galat menandai hanya potongannya; pesan ringkas satu per peralatan.
- [x] Jalankan, pastikan gagal; implementasi; pastikan lulus; commit.

### Task 4: Form Storing

**Files:** Modify `TabStoring.tsx`, `storing/StoringPreventivePreview.tsx`; test `tests/storing-photos.test.mjs`.

- [x] Tombol "Pilih semua Breakdown & Lift (n)"; pratinjau per aset; kolase diunggah lebih dulu dari video dan langsung disalin.
- [x] QA di browser (430 px) terhadap dua gambar rancangan; `node --test`, `tsc`, `eslint`, `npm run build`; commit; push; draft PR.
