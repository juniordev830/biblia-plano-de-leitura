export function saveIfUnchanged(
  storage: Pick<Storage, 'getItem' | 'setItem'>, key: string, expected: string | null, next: string,
): boolean {
  if (storage.getItem(key) !== expected) return false;
  storage.setItem(key, next);
  return true;
}

/** The read/check/write must be serialized across cooperating tabs. */
export async function withStorageLock<T>(key: string, action: () => T): Promise<T> {
  if (!navigator.locks) throw new Error('O navegador não oferece bloqueio seguro entre abas.');
  return navigator.locks.request(key, { mode: 'exclusive' }, action);
}
