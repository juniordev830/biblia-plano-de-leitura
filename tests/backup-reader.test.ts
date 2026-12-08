import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackupReader, serializeBackup } from '../src/backup.ts';
import type { ReadingState } from '../src/plan.ts';

const backup = (note: string) => serializeBackup({ plans: {}, notes: { 'GN:1': note } });
const utf8 = (text: string) => new Blob([text]).arrayBuffer();

test('applies only the latest selection when earlier reads finish later', async () => {
  const read = createBackupReader();
  let release!: (bytes: ArrayBuffer) => void;
  const notes: string[] = [];
  const restore = (state: ReadingState) => notes.push(state.notes['GN:1']);
  const older = read({ size: 200, arrayBuffer: () => new Promise(resolve => { release = resolve; }) }, restore, assert.fail);
  await read({ size: 200, arrayBuffer: () => utf8(backup('recente')) }, restore, assert.fail);
  release(await utf8(backup('antigo')));
  await older;
  assert.deepEqual(notes, ['recente']);
});

test('ignores stale read errors but reports failures for the current selection', async () => {
  const read = createBackupReader();
  let rejectOld!: (cause: Error) => void;
  const failures: unknown[] = [];
  const report = (cause: unknown) => failures.push(cause);
  const older = read({ size: 200, arrayBuffer: () => new Promise((_, reject) => { rejectOld = reject; }) }, assert.fail, report);
  await read({ size: 200, arrayBuffer: () => utf8(backup('recente')) }, () => {}, report);
  rejectOld(new Error('antigo'));
  await older;
  assert.deepEqual(failures, []);
  const active = new Error('seleção atual');
  await read({ size: 200, arrayBuffer: async () => { throw active; } }, assert.fail, report);
  assert.deepEqual(failures, [active]);
});


test('restaura UTF-8 com BOM sem substituir bytes inválidos em anotações', async () => {
  const read = createBackupReader();
  const restored: string[] = [];
  const restore = (state: ReadingState) => restored.push(state.notes['GN:1']);
  const errors: unknown[] = [];
  const report = (error: unknown) => errors.push(error);
  const [before, after] = backup('MARCADOR').split('MARCADOR');
  await read(new Blob([before, Uint8Array.of(0xc3), after]), restore, report);
  assert.deepEqual(restored, []);
  assert.equal(errors.length, 1);
  assert.match(String(errors[0]), /UTF-8 válido/);

  await read(new Blob(['\uFEFF', backup('Anotação fictícia')]), restore, assert.fail);
  assert.deepEqual(restored, ['Anotação fictícia']);
});

test('backup acima do limite não é lido', async () => {
  const read = createBackupReader();
  const errors: unknown[] = [];
  await read({
    size: 32_000_001,
    arrayBuffer: () => assert.fail('não deve tentar ler o arquivo'),
  }, assert.fail, error => errors.push(error));
  assert.equal(errors.length, 1);
  assert.match(String(errors[0]), /32 MB/);
});
