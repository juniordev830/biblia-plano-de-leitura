import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBackupReader, serializeBackup } from '../src/backup.ts';
import type { ReadingState } from '../src/plan.ts';

const backup = (note: string) => serializeBackup({ plans: {}, notes: { 'GN:1': note } });

test('applies only the latest selection when earlier reads finish later', async () => {
  const read = createBackupReader();
  let release!: (text: string) => void;
  const notes: string[] = [];
  const restore = (state: ReadingState) => notes.push(state.notes['GN:1']);
  const older = read({ size: 200, text: () => new Promise(resolve => { release = resolve; }) }, restore, assert.fail);
  await read({ size: 200, text: async () => backup('recente') }, restore, assert.fail);
  release(backup('antigo'));
  await older;
  assert.deepEqual(notes, ['recente']);
});

test('ignores stale read errors but reports failures for the current selection', async () => {
  const read = createBackupReader();
  let rejectOld!: (cause: Error) => void;
  const failures: unknown[] = [];
  const report = (cause: unknown) => failures.push(cause);
  const older = read({ size: 200, text: () => new Promise((_, reject) => { rejectOld = reject; }) }, assert.fail, report);
  await read({ size: 200, text: async () => backup('recente') }, () => {}, report);
  rejectOld(new Error('antigo'));
  await older;
  assert.deepEqual(failures, []);
  const active = new Error('seleção atual');
  await read({ size: 200, text: async () => { throw active; } }, assert.fail, report);
  assert.deepEqual(failures, [active]);
});
