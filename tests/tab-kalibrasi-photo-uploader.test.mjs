import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

test('TabKalibrasi: uses shared PhotoUploader and cleans up redundant modal code', () => {
  const content = readFileSync(new URL('../src/components/features/TabKalibrasi.tsx', import.meta.url), 'utf8');
  // Uploader foto dipakai per lampiran peralatan lewat KalibrasiAttachment.
  const attachment = readFileSync(new URL('../src/components/features/kalibrasi/KalibrasiAttachment.tsx', import.meta.url), 'utf8');

  assert.match(content, /<KalibrasiAttachment/);
  assert.match(attachment, /import.*PhotoUploader.*from.*PhotoUploader/);
  assert.match(attachment, /<PhotoUploader/);
  assert.ok(!content.includes('editingKalibrasiPhoto'));
  assert.ok(!content.includes('handleKalibrasiSaveText'));
});
