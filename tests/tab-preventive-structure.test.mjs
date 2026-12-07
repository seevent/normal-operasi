import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
// Komentar boleh menyebut istilah terlarang (menjelaskan kenapa tidak dipakai); yang diuji adalah kodenya.
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('tab Preventive terdaftar di App dan ditampilkan saat aktif', () => {
  const app = read('src/components/App.tsx');
  assert.match(app, /id: 'preventive'/);
  assert.match(app, /label: 'Preventive'/);
  assert.match(app, /import \{ TabPreventive \} from '\.\/features\/TabPreventive'/);
  assert.match(app, /activeTab === 'preventive' && <TabPreventive/);
});

test('alur unggah Preventive tidak memakai jalur fallback (Supabase Storage / unsigned preset)', () => {
  const files = ['src/lib/services/preventivePhotoService.ts', 'src/store/usePreventiveStore.ts', 'src/components/features/TabPreventive.tsx'];
  for (const f of files) {
    const src = code(f);
    assert.doesNotMatch(src, /uploadPhotoToCloudinary|uploadPhotoToGoogleDrive|storage\.from\(|localStorage|upload_preset|compressImage|cloudinaryService/, f);
  }
});

test('kode klien tidak mengimpor berkas .server dan tidak menyebut rahasia server', () => {
  const clientFiles = [
    'src/lib/services/preventivePhotoService.ts',
    'src/lib/services/preventiveDataService.ts',
    'src/store/usePreventiveStore.ts',
    'src/components/features/TabPreventive.tsx',
    ...readdirSync(new URL('../src/components/features/preventive', import.meta.url)).map((n) => `src/components/features/preventive/${n}`),
  ];
  for (const f of clientFiles) {
    const src = read(f);
    assert.doesNotMatch(src, /\.server(\.ts)?'/, `${f} tidak boleh mengimpor berkas .server`);
    assert.doesNotMatch(src, /API_SECRET|SERVICE_ROLE/, `${f} tidak boleh menyebut rahasia server`);
  }
});

test('rahasia server dibaca tanpa awalan VITE_ (tidak ikut ke bundel browser)', () => {
  const src = read('src/lib/server/preventiveUpload.server.ts');
  assert.doesNotMatch(src, /VITE_CLOUDINARY_API|VITE_SUPABASE_SERVICE|VITE_.*SECRET/);
  assert.match(src, /CLOUDINARY_API_SECRET/);
  assert.match(src, /SUPABASE_SERVICE_ROLE_KEY/);
});

test('foto bisa dari kamera belakang ATAU berkas (galeri/PC), dan target sentuh minimal 44px', () => {
  const row = read('src/components/features/preventive/PreventiveAssetRow.tsx');
  // Tanpa "image/*": iOS Safari mengubah HEIC menjadi JPEG hanya bila accept menyebut format spesifik.
  const inputs = row.match(/<input[\s\S]*?\/>/g) ?? [];
  assert.equal(inputs.length, 2, 'satu input kamera dan satu input berkas');
  for (const input of inputs) assert.match(input, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.equal(inputs.filter((i) => /capture="environment"/.test(i)).length, 1, 'hanya input kamera yang memakai capture');
  assert.equal(inputs.filter((i) => !/capture=/.test(i)).length, 1, 'input berkas tanpa capture agar galeri/PC tersedia');
  assert.match(row, /Pilih file/);
  assert.match(row, /min-h-\[44px\]/);
  const tab = read('src/components/features/TabPreventive.tsx');
  assert.match(tab, /fontSize: '16px'/);
});

test('baris yang sudah berfoto menampilkan thumbnail kecil dan membuka pratinjau besar saat diklik', () => {
  const row = read('src/components/features/preventive/PreventiveAssetRow.tsx');
  assert.match(row, /cloudinaryThumbUrl\(url, px \* 2\)/, 'thumbnail memakai versi kecil dari Cloudinary');
  assert.match(row, /loading="lazy"/);
  assert.match(row, /<PhotoLightbox/);
  const box = read('src/components/shared/PhotoLightbox.tsx');
  assert.match(box, /createPortal\(/);
  assert.match(box, /'Escape'/);
});

test('baris aset: foto tambahan tampil sebagai thumbnail, tombol "Tambah" saat sudah ada foto, dan ada batas', () => {
  const row = read('src/components/features/preventive/PreventiveAssetRow.tsx');
  assert.match(row, /MAX_PHOTOS_PER_ASSET/);
  assert.match(row, /label: 'Tambah'/);
  assert.match(row, /photos\.slice\(1\)/);
});

test('migrasi foto ganda: kolom photo_index, kunci utama baru, RPC kompatibel (p_index bawaan 1) dan hanya service_role', () => {
  const sql = read('supabase/migrations/20261207120000_preventive_multi_photo.sql');
  assert.match(sql, /add column if not exists photo_index smallint not null default 1/);
  assert.match(sql, /primary key \(period, equipment_number, period_key, photo_index\)/);
  assert.match(sql, /p_index integer default 1/);
  assert.match(sql, /revoke all on function public\.record_preventive_photo\(text, text, bigint, text, integer\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.record_preventive_photo\(text, text, bigint, text, integer\) to service_role/);
});
