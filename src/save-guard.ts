export function saveIfUnchanged(
  storage: Pick<Storage, 'getItem' | 'setItem'>, key: string, expected: string | null, next: string,
): boolean {
  if (storage.getItem(key) !== expected) return false;
  storage.setItem(key, next);
  return true;
}
