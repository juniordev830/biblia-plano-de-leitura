import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { saveIfUnchanged, withStorageLock } from './save-guard.ts';

export function useLocalState<T>(key: string, fallback: T, decode: (raw: string) => T): [T, Dispatch<SetStateAction<T>>, string, (value: T) => Promise<void>] {
  const conflictMessage = 'Os dados locais mudaram em outra aba. A gravação anterior foi preservada. Baixe um backup desta aba antes de recarregar para guardar suas alterações.';
  const [initial] = useState(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
      return { value: raw === null ? fallback : decode(raw), error: '', raw };
    } catch {
      return { value: fallback, raw, error: 'Não foi possível ler os dados locais. Seus registros foram preservados. Use um backup válido para restaurar.' };
    }
  });
  const [state, setState] = useState(initial.value);
  const savedRaw = useRef(initial.raw ?? null);
  const lastSaved = useRef<{ key: string; value: T } | null>(
    initial.raw != null ? { key, value: initial.value } : null,
  );
  const [error, setError] = useState(initial.error);
  const blocked = useRef(Boolean(initial.error));
  const revision = useRef(0);

  async function replaceState(value: T) {
    ++revision.current; // Cancel queued saves from the pre-restore view.
    try {
      await withStorageLock(key, () => {
        const raw = JSON.stringify(value);
        if (!saveIfUnchanged(localStorage, key, savedRaw.current, raw)) {
          blocked.current = true;
          setError(conflictMessage);
          throw new Error(conflictMessage);
        }
        savedRaw.current = raw;
        lastSaved.current = { key, value };
        blocked.current = false;
        setState(value);
        setError('');
      });
    } catch (cause) {
      if (cause instanceof Error && cause.message === conflictMessage) throw cause;
      throw new Error('Não foi possível gravar o backup com segurança. Os registros anteriores foram preservados.');
    }
  }

  useEffect(() => {
    if (blocked.current) return;
    if (lastSaved.current?.key === key && Object.is(lastSaved.current.value, state)) return;
    const ticket = ++revision.current;
    void withStorageLock(key, () => {
      if (blocked.current || ticket !== revision.current) return;
      const raw = JSON.stringify(state);
      if (!saveIfUnchanged(localStorage, key, savedRaw.current, raw)) {
        blocked.current = true;
        setError(conflictMessage);
        return;
      }
      savedRaw.current = raw;
      lastSaved.current = { key, value: state };
      setError('');
    }).catch(() => {
      setError('O navegador impediu a gravação segura. Baixe um backup antes de fechar a página.');
    });
  }, [conflictMessage, key, state]);
  return [state, setState, error, replaceState];
}
