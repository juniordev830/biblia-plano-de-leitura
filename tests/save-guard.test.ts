import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveIfUnchanged } from '../src/save-guard.ts';

test('não sobrescreve notas ou progresso gravados depois por outra aba', () => {
  const key = 'leitura-v1';
  const initial = '{"notes":{},"plans":{}}';
  const newer = '{"notes":{"GN:2":"Outra aba"},"plans":{"365":{"done":{"1":"2026-12-01"}}}}';
  const values = new Map([[key, initial]]);
  const storage = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } };
  assert.equal(saveIfUnchanged(storage, key, initial, newer), true);
  assert.equal(saveIfUnchanged(storage, key, initial, '{"notes":{"GN:1":"Aba antiga"}}'), false);
  assert.equal(values.get(key), newer);
  values.delete(key);
  assert.equal(saveIfUnchanged(storage, key, newer, initial), false);
  assert.equal(values.has(key), false);
  assert.equal(saveIfUnchanged(storage, key, null, initial), true);
});
