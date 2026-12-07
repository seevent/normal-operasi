import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { confirmGroupUpload, createGroupQrUploadTicket, createGroupUploadTicket } from '../src/lib/server/preventiveGroup.server.ts';
import { deletePreventiveGroupPhotos } from '../src/lib/server/preventiveDelete.server.ts';
import {
  buildGroupFolder,
  buildGroupPublicId,
  buildGroupQrPublicId,
  groupIdFromRowId,
  groupLinkUrl,
  groupQrSlug,
  groupRowId,
  isGroupRowId,
  isValidGroupId,
  validateGroupName,
} from '../src/lib/utils/preventiveGroups.ts';
import { buildSavedMap, rowKey } from '../src/lib/utils/preventiveStatus.ts';

const GID = '3f0c2a7e-1b4d-4c5e-9a6f-0123456789ab';
const ENV = {
  CLOUDINARY_CLOUD_NAME: 'wha6e7fj',
  CLOUDINARY_API_KEY: '123456789012345',
  CLOUDINARY_API_SECRET: 'rahasia-uji-jangan-bocor',
  SUPABASE_URL: 'https://proyek.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-uji',
};
const NOW = new Date('2026-12-07T10:00:00+07:00');
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

// ---------- util ----------
test('nama group: dirapikan, wajib, maks 80, unik tanpa membedakan huruf besar/kecil', () => {
  assert.deepEqual(validateGroupName('  Group   Baru ', []), { ok: true, name: 'Group Baru' });
  assert.equal(validateGroupName('   ', []).ok, false);
  assert.equal(validateGroupName('x'.repeat(81), []).ok, false);
  assert.match(validateGroupName('group baru', ['GROUP  BARU']).error, /sudah ada/);
});

test('slug dan public_id QR group: gaya berkas bawaan, "&" menjadi DAN, akhiran id menjaga unik', () => {
  assert.equal(groupQrSlug('ACCESS CONTROL SYSTEM BREAKDOWN & LIFT'), 'ACCESS_CONTROL_SYSTEM_BREAKDOWN_DAN_LIFT');
  assert.equal(groupQrSlug('Terminal D'), 'TERMINAL_D');
  assert.equal(buildGroupQrPublicId('Terminal D', GID), 'PRIMA/QR CODE/GROUP ASSET/TERMINAL_D_3f0c2a7e');
  assert.equal(buildGroupQrPublicId('!!!', GID), 'PRIMA/QR CODE/GROUP ASSET/GROUP_3f0c2a7e');
});

test('public_id foto group sama dengan rumus preventive_group_public_id di SQL', () => {
  assert.equal(buildGroupFolder('MONTHLY'), 'PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET');
  assert.equal(buildGroupPublicId('MONTHLY', GID, '2026-12-01'), `PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET/${GID}_20261201`);
  assert.equal(buildGroupPublicId('DAILY', GID, '2026-12-07', 3), `PRIMA/PREVENTIVE/MAINTENANCE/DAILY/GROUP ASSET/${GID}_20261207_3`);
  assert.throws(() => buildGroupFolder('YEARLY'));
  const sql = readFileSync(new URL('../supabase/migrations/20261207130000_preventive_groups.sql', import.meta.url), 'utf8');
  assert.match(sql, /'PRIMA\/PREVENTIVE\/MAINTENANCE\/' \|\| p_period \|\| '\/GROUP ASSET\/' \|\| g\.id::text \|\| '_' \|\| to_char\(p_key, 'YYYYMMDD'\)/);
});

test('id baris foto group tidak bertabrakan dengan nomor equipment dan dibaca balik', () => {
  assert.equal(isValidGroupId(GID), true);
  assert.equal(isValidGroupId('bukan-uuid'), false);
  assert.equal(groupRowId(GID), `GRP:${GID}`);
  assert.equal(isGroupRowId(`GRP:${GID}`), true);
  assert.equal(isGroupRowId('ESE011000074751'), false);
  assert.equal(groupIdFromRowId(`GRP:${GID}`), GID);
  assert.equal(groupIdFromRowId('GRP:x'), null);
});

test('foto group masuk ke peta tersimpan lewat kunci baris GRP:{id}', () => {
  const keys = { DAILY: '2026-12-07', WEEKLY: '2026-12-06', MONTHLY: '2026-12-01' };
  const map = buildSavedMap(
    [{ period: 'DAILY', equipment_number: groupRowId(GID), period_key: '2026-12-07', photo_index: 1, secure_url: 'https://x/1.jpg', cloudinary_version: 5, uploaded_at: '2026-12-07T01:00:00Z' }],
    keys,
  );
  assert.equal(map[rowKey('DAILY', groupRowId(GID))].photos.length, 1);
});

// ---------- server: foto group ----------
function fake({ group = { name: 'Terminal D', qr_public_id: 'PRIMA/QR CODE/GROUP ASSET/X' }, used = [], resource, auth = true, rpcStatus = 200 } = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method ?? 'GET', body: init.body });
    if (u.includes('/auth/v1/user')) return auth ? json({ id: 'u1' }) : json({}, 401);
    if (u.includes('/rest/v1/preventive_groups')) return json(group ? [group] : []);
    if (u.includes('/rest/v1/preventive_group_photo_log')) return json(used.map((i) => ({ photo_index: i })));
    if (u.includes('/rest/v1/rpc/record_preventive_group_photo')) return json(null, rpcStatus);
    if (u.includes('api.cloudinary.com') && u.includes('/resources/image/upload/')) return resource ? json(resource) : json({}, 404);
    throw new Error(`panggilan tak terduga: ${u}`);
  };
  fn.calls = calls;
  return fn;
}
const deps = (fetch) => ({ env: ENV, fetch, now: () => NOW });

test('tiket foto group: nomor foto bebas terkecil, folder/public_id group, ditandatangani', async () => {
  const t = await createGroupUploadTicket({ period: 'MONTHLY', groupId: GID }, deps(fake({ used: [1, 2] })));
  assert.equal(t.photoIndex, 3);
  assert.equal(t.periodKey, '2026-12-01');
  assert.equal(t.publicId, `PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET/${GID}_20261201_3`);
  assert.equal(t.assetFolder, 'PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET');
  assert.match(t.signature, /^[0-9a-f]{40}$/);
});

test('tiket dan konfirmasi foto group ditolak bila group belum punya QR', async () => {
  const f = fake({ group: { name: 'Baru', qr_public_id: null } });
  await assert.rejects(createGroupUploadTicket({ period: 'DAILY', groupId: GID }, deps(f)), /belum punya QR/);
  await assert.rejects(confirmGroupUpload({ period: 'DAILY', groupId: GID, version: 1796632000 }, deps(f)), /belum punya QR/);
});

test('tiket foto group: group tidak ada, input tidak valid, batas 10 foto', async () => {
  await assert.rejects(createGroupUploadTicket({ period: 'DAILY', groupId: GID }, deps(fake({ group: null }))), /tidak ditemukan/);
  await assert.rejects(createGroupUploadTicket({ period: 'YEARLY', groupId: GID }, deps(fake())), /Periode/);
  await assert.rejects(createGroupUploadTicket({ period: 'DAILY', groupId: 'x' }, deps(fake())), /Group tidak valid/);
  await assert.rejects(createGroupUploadTicket({ period: 'DAILY', groupId: GID }, deps(fake({ used: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }))), /Batas 10 foto/);
});

const goodResource = (version) => ({
  public_id: `PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET/${GID}_20261201`,
  asset_folder: 'PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET',
  version,
  secure_url: `https://res.cloudinary.com/wha6e7fj/image/upload/v${version}/x.jpg`,
  format: 'jpg',
  width: 1280,
  height: 960,
  bytes: 300000,
});

test('konfirmasi foto group: verifikasi Cloudinary lalu catat lewat RPC group', async () => {
  const version = Math.floor(NOW.getTime() / 1000);
  const f = fake({ resource: goodResource(version) });
  const r = await confirmGroupUpload({ period: 'MONTHLY', groupId: GID, version, photoIndex: 1 }, deps(f));
  assert.equal(r.ok, true);
  assert.equal(r.photoIndex, 1);
  const rpc = f.calls.find((c) => c.url.includes('record_preventive_group_photo'));
  assert.deepEqual(JSON.parse(rpc.body), { p_period: 'MONTHLY', p_group: GID, p_version: version, p_secure_url: r.secureUrl, p_index: 1 });
});

test('konfirmasi foto group: berkas belum ada / tidak terkompresi / versi basi / RPC gagal ditolak', async () => {
  const version = Math.floor(NOW.getTime() / 1000);
  await assert.rejects(confirmGroupUpload({ period: 'MONTHLY', groupId: GID, version }, deps(fake())), /belum ditemukan/);
  await assert.rejects(
    confirmGroupUpload({ period: 'MONTHLY', groupId: GID, version }, deps(fake({ resource: { ...goodResource(version), width: 4000 } }))),
    /terkompresi/,
  );
  await assert.rejects(
    confirmGroupUpload({ period: 'MONTHLY', groupId: GID, version: version - 5000 }, deps(fake({ resource: goodResource(version - 5000) }))),
    /tidak cocok/,
  );
  await assert.rejects(confirmGroupUpload({ period: 'MONTHLY', groupId: GID, version }, deps(fake({ resource: goodResource(version), rpcStatus: 400 }))), /gagal dicatat/);
});

// ---------- server: QR group ----------
test('tiket QR group: wajib login; memakai lagi public_id QR yang ada; membuat yang baru bila belum ada', async () => {
  const TOKEN = 'token-login-uji-yang-cukup-panjang';
  await assert.rejects(createGroupQrUploadTicket({ accessToken: TOKEN, groupId: GID }, deps(fake({ auth: false }))), /login/i);
  const reuse = await createGroupQrUploadTicket({ accessToken: TOKEN, groupId: GID }, deps(fake()));
  assert.equal(reuse.publicId, 'PRIMA/QR CODE/GROUP ASSET/X');
  assert.equal(reuse.assetFolder, 'PRIMA/QR CODE/GROUP ASSET');
  const fresh = await createGroupQrUploadTicket({ accessToken: TOKEN, groupId: GID }, deps(fake({ group: { name: 'Terminal D', qr_public_id: null } })));
  assert.equal(fresh.publicId, 'PRIMA/QR CODE/GROUP ASSET/TERMINAL_D_3f0c2a7e');
  assert.match(fresh.signature, /^[0-9a-f]{40}$/);
});

// ---------- server: hapus foto group ----------
test('hapus foto group: log group dipakai, wajib login, group tidak valid ditolak', async () => {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const u = String(url);
    calls.push({ url: u, method: init.method ?? 'GET' });
    if (u.includes('/auth/v1/user')) return json({ id: 'u1' });
    if (u.includes('/rest/v1/preventive_group_photo_log')) {
      if (init.method === 'DELETE') return new Response(null, { status: 204 });
      return json([{ photo_index: 2, public_id: 'PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET/g_2' }]);
    }
    if (u.includes('api.cloudinary.com')) return json({ deleted: { 'PRIMA/PREVENTIVE/MAINTENANCE/MONTHLY/GROUP ASSET/g_2': 'deleted' } });
    throw new Error(u);
  };
  const input = { accessToken: 'token-login-uji-yang-cukup-panjang', period: 'MONTHLY', groupId: GID, photoIndexes: [2] };
  const r = await deletePreventiveGroupPhotos(input, deps(fetch));
  assert.deepEqual(r.deleted, [2]);
  assert.match(calls.find((c) => c.method === 'DELETE' && c.url.includes('preventive_group_photo_log')).url, new RegExp(`group_id=eq\\.${GID}.*photo_index=in\\.\\(2\\)`));
  await assert.rejects(deletePreventiveGroupPhotos({ ...input, groupId: 'x' }, deps(fetch)), /Group tidak valid/);
});

// ---------- struktur ----------
test('struktur: migrasi memberi hak baca group_id dan menjaga foto group lewat QR; UI Tab Data dan Preventive terpasang', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const sql = read('supabase/migrations/20261207130000_preventive_groups.sql');
  assert.match(sql, /grant select \(group_id\) on public\.prima_assets to anon, authenticated/);
  assert.match(sql, /g\.qr_public_id is not null/);
  assert.match(sql, /revoke all on function public\.record_preventive_group_photo[\s\S]*grant execute on function public\.record_preventive_group_photo\(text, uuid, bigint, text, integer\) to service_role/);
  assert.match(read('src/components/features/TabData.tsx'), /<PreventiveGroupManager \/>/);
  const mgr = read('src/components/features/preventive-assets/PreventiveGroupManager.tsx');
  for (const text of ['Tambah group', 'Unggah QR', 'Ubah group', 'Hapus group']) assert.ok(mgr.includes(text), text);
  assert.match(read('src/components/features/TabPreventive.tsx'), /groupInfo: g\.group/);
});

test('groupLinkUrl: hanya tautan http(s) dari isi QR group', () => {
  const url = 'https://optima.injourneyairports.id/equipment/activity/group-assets/4c02f7e7-4df9-4766-ba72-f17329843159';
  assert.equal(groupLinkUrl({ qrTarget: url }), url);
  assert.equal(groupLinkUrl({ qrTarget: '  ' + url + ' ' }), url);
  assert.equal(groupLinkUrl({ qrTarget: null }), null);
  assert.equal(groupLinkUrl({ qrTarget: '' }), null);
  assert.equal(groupLinkUrl({ qrTarget: 'javascript:alert(1)' }), null);
  assert.equal(groupLinkUrl({ qrTarget: 'TEKS BIASA' }), null);
  assert.equal(groupLinkUrl({ qrTarget: 'https://a b' }), null);
});
