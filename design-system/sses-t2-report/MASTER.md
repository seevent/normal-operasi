# Design System SSES T2 Report

> Gaya yang **benar-benar dipakai** kode per 27 Des 2026, dihitung dari kelas Tailwind di `src/`. Menggantikan versi hasil generator (21 Jul 2026) yang memuat palet ungu/pink, font Fira, dan pola *landing page* yang tidak pernah dipakai aplikasi ini.
>
> Bila ada `design-system/pages/<nama-halaman>.md`, aturannya mengalahkan berkas ini. Saat ini belum ada.

---

## Prinsip

Alat kerja lapangan di ponsel: terang, padat, mudah disentuh. Hanya ada mode terang.

## Warna

Memakai palet bawaan Tailwind v4, tanpa variabel warna sendiri.

| Peran | Kelas |
|---|---|
| Aksi utama | `bg-blue-600`, lebih gelap `blue-700` |
| Latar halaman | `#f1f5f9` (di `src/styles.css`) |
| Kartu | `bg-white` dengan `border-slate-200` |
| Latar sekunder | `bg-slate-50`, `bg-slate-100` |
| Teks | `text-slate-800`, `text-slate-700`; keterangan `text-slate-500` |
| Garis isian | `border-slate-300` |
| Berhasil | `emerald` |
| Peringatan | `amber` |
| Gagal/hapus | `red`, `rose` |

Untuk konten yang masuk PDF, lihat aturan warna `oklch` di [agent.md](../../agent.md) bagian 2.7. Warna diagram kelaikan diatur di `SERVICEABILITY_STYLE` (`src/lib/utils/serviceabilityChart.ts`), dipakai bersama oleh PDF dan Excel.

## Tipografi

* Font sistem (`-apple-system`, `Segoe UI`, `Roboto`, dst.), tanpa font web.
* Ukuran yang paling banyak dipakai: `text-sm` dan `text-xs`; judul `text-lg`.
* Tebal: `font-bold` untuk judul dan tombol, `font-semibold` untuk label.
* `input`, `select`, `textarea` ditetapkan 16 px di `src/styles.css`.

## Bentuk

| Elemen | Kelas |
|---|---|
| Isian dan tombol | `rounded-lg` |
| Kartu dan panel | `rounded-xl` |
| Bingkai utama dan dialog | `rounded-2xl` |
| Lencana | `rounded-full` |
| Bayangan | `shadow-sm`; dialog `shadow-xl` |
| Tinggi area sentuh | `min-h-11` atau `min-h-[44px]` |
| Fokus | `focus:ring-2 focus:ring-blue-500` |
| Isian salah | `border-red-500 ring-2 ring-red-300 bg-red-50/50` dan teks `FieldError` |

## Ikon

Lucide React. Ikon khusus hanya bila Lucide tidak punya, misal `MonitorSearchIcon.tsx`.

## Animasi

`antigravity-float` dan `pet-glow` untuk maskot, di `src/styles.css`.

## Yang belum dipenuhi

`prefers-reduced-motion` belum ditangani di kode.

## Periksa sebelum selesai

- [ ] Tidak ada geser horizontal pada lebar 375 px
- [ ] Area sentuh minimal 44 px
- [ ] Fokus keyboard terlihat
- [ ] Status tidak hanya dibedakan lewat warna
- [ ] Konten tidak tertutup elemen melayang (maskot, tombol share)
