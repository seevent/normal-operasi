import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  kalibrasiAttachmentSlots,
  attachmentMatchEntry,
  planAttachmentUploads,
} from '../src/lib/utils/kalibrasiAttachments.ts';

const a = (equipmentNumber, assetType, name) => ({ equipmentNumber, assetType, name });
const ASSETS = [
  a('ESE1', 'X-RAY KABIN', 'X-Ray Kabin PSCP D No.1'),
  a('ESE2', 'X-RAY KABIN', 'X-Ray Kabin PSCP D No.2'),
  a('ESE3', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector PSCP 2D No.1'),
  a('ESE4', 'WALK THROUGH METAL DETECTOR', 'Walk Through Metal Detector PSCP 2D No.2'),
  a('ESE5', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu BL E1'),
  a('ESE6', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu BL E2'),
  a('ESE7', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu Avio E1'),
  a('ESE8', 'ACCESS CONTROL SYSTEM', 'Access Control System Pintu BL D1'),
];

test('slot lampiran: satu per peralatan, urut sesuai blok parameter', () => {
  const slots = kalibrasiAttachmentSlots({ id: 7, peralatan: ['WTMD', 'X-Ray'], lokasi1: 'PSCP D', lokasi2: '1', acLokasi: [] });
  assert.deepEqual(slots.map((s) => [s.key, s.jenis, s.acLokasi]), [
    ['7|X-Ray', 'X-Ray', null],
    ['7|WTMD', 'WTMD', null],
  ]);
});

test('slot lampiran: Access Control satu per lokasi yang dicentang', () => {
  const slots = kalibrasiAttachmentSlots({ id: 9, peralatan: ['Access Control'], acLokasi: ['BL E', 'Aviobridge E'] });
  assert.deepEqual(slots.map((s) => [s.key, s.jenis, s.acLokasi]), [
    ['9|Access Control|BL E', 'Access Control', 'BL E'],
    ['9|Access Control|Aviobridge E', 'Access Control', 'Aviobridge E'],
  ]);
});

test('slot lampiran: peralatan tanpa blok parameter tetap dapat lampiran, di akhir', () => {
  const slots = kalibrasiAttachmentSlots({ id: 1, peralatan: ['Alat Baru', 'ETD'], acLokasi: [] });
  assert.deepEqual(slots.map((s) => s.jenis), ['ETD', 'Alat Baru']);
});

test('entri pencocokan dibatasi ke satu peralatan / satu lokasi Access Control', () => {
  const entry = { id: 1, peralatan: ['X-Ray', 'WTMD'], lokasi1: 'PSCP D', lokasi2: '1', acLokasi: [], xrayModel: 'Semua X-Ray' };
  const [xray] = kalibrasiAttachmentSlots(entry);
  assert.deepEqual(attachmentMatchEntry(entry, xray).peralatan, ['X-Ray']);
  assert.equal(attachmentMatchEntry(entry, xray).lokasi1, 'PSCP D');

  const ac = { id: 2, peralatan: ['Access Control'], acLokasi: ['BL E', 'BL D'] };
  const [blE] = kalibrasiAttachmentSlots(ac);
  assert.deepEqual(attachmentMatchEntry(ac, blE).acLokasi, ['BL E']);
});

test('foto X-Ray hanya ke aset X-Ray, foto WTMD hanya ke aset WTMD', () => {
  const entry = { id: 1, peralatan: ['X-Ray', 'WTMD'], lokasi1: 'PSCP D', lokasi2: '1', acLokasi: [] };
  const [xray, wtmd] = kalibrasiAttachmentSlots(entry);
  const plan = planAttachmentUploads(
    [
      { entry, slot: xray, files: ['foto-xray'] },
      { entry, slot: wtmd, files: ['foto-wtmd'] },
    ],
    ASSETS,
  );
  assert.deepEqual(plan.uploads.map((u) => [u.asset.equipmentNumber, u.files]), [
    ['ESE1', ['foto-xray']],
    ['ESE3', ['foto-wtmd']],
  ]);
});

test('Access Control BL E: foto masuk ke tiap aset BL E (BL E1, BL E2), bukan Avio E / BL D', () => {
  const entry = { id: 3, peralatan: ['Access Control'], acLokasi: ['BL E', 'BL D'] };
  const [blE, blD] = kalibrasiAttachmentSlots(entry);
  const plan = planAttachmentUploads(
    [
      { entry, slot: blE, files: ['foto-bl-e'] },
      { entry, slot: blD, files: ['foto-bl-d'] },
    ],
    ASSETS,
  );
  assert.deepEqual(plan.uploads.map((u) => [u.asset.equipmentNumber, u.files]), [
    ['ESE5', ['foto-bl-e']],
    ['ESE6', ['foto-bl-e']],
    ['ESE8', ['foto-bl-d']],
  ]);
});

test('lampiran tanpa foto tidak dikirim; aset yang sama dari dua lampiran menerima keduanya berurutan', () => {
  const e1 = { id: 1, peralatan: ['X-Ray'], lokasi1: 'PSCP D', lokasi2: '2', acLokasi: [] };
  const e2 = { id: 2, peralatan: ['X-Ray', 'WTMD'], lokasi1: 'PSCP D', lokasi2: '2', acLokasi: [] };
  const [s1] = kalibrasiAttachmentSlots(e1);
  const [s2x, s2w] = kalibrasiAttachmentSlots(e2);
  const plan = planAttachmentUploads(
    [
      { entry: e1, slot: s1, files: ['a'] },
      { entry: e2, slot: s2x, files: ['b'] },
      { entry: e2, slot: s2w, files: [] },
    ],
    ASSETS,
  );
  assert.deepEqual(plan.uploads.map((u) => [u.asset.equipmentNumber, u.files]), [['ESE2', ['a', 'b']]]);
});

test('lampiran yang tidak cocok dengan aset dilaporkan', () => {
  const entry = { id: 1, peralatan: ['Extension Conveyor'], lokasi1: 'HBSCP', lokasi2: '', acLokasi: [] };
  const [slot] = kalibrasiAttachmentSlots(entry);
  const plan = planAttachmentUploads([{ entry, slot, files: ['x'] }], ASSETS);
  assert.equal(plan.uploads.length, 0);
  assert.equal(plan.unmatched.length, 1);
});

test('Tab Kalibrasi: lampiran per peralatan, tanpa tambah grup kolase', () => {
  const tab = readFileSync(new URL('../src/components/features/TabKalibrasi.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(tab, /Tambah Grup Kolase/);
  assert.doesNotMatch(tab, /addKalibrasiPhotoGroup/);
  assert.match(tab, /kalibrasiAttachmentSlots/);
  const fields = readFileSync(new URL('../src/components/features/kalibrasi/KalibrasiParameterFields.tsx', import.meta.url), 'utf8');
  for (const jenis of ['Extension Conveyor', 'X-Ray', 'WTMD', 'HHMD', 'Body Scanner', 'ETD', 'Access Control']) {
    assert.ok(fields.includes(`renderAttachment?.('${jenis}')`), jenis);
  }
});
