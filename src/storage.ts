import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { saveIfUnchanged } from './save-guard.ts';

export function useLocalState<T>(key: string, fallback: T, decode: (raw: string) => T): [T, Dispatch<SetStateAction<T>>, string, (value: T) => void] {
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
  const [blocked, setBlocked] = useState(Boolean(initial.error));

  function replaceState(value: T) {
    const raw = JSON.stringify(value);
    let saved: boolean;
    try {
      saved = saveIfUnchanged(localStorage, key, savedRaw.current, raw);
    } catch {
      throw new Error('Não foi possível gravar o backup no navegador. Os registros anteriores foram preservados.');
    }
    if (!saved) {
      setBlocked(true);
      setError(conflictMessage);
      throw new Error(conflictMessage);
    }
    savedRaw.current = raw;
    lastSaved.current = { key, value };
    setState(value);
    setBlocked(false);
    setError('');
  }

  useEffect(() => {
    if (blocked) return;
    if (lastSaved.current?.key === key && Object.is(lastSaved.current.value, state)) return;
    try {
      const raw = JSON.stringify(state);
      if (!saveIfUnchanged(localStorage, key, savedRaw.current, raw)) {
        setBlocked(true);
        setError(conflictMessage);
        return;
      }
      savedRaw.current = raw;
      lastSaved.current = { key, value: state };
      setError('');
    } catch {
      setError('O navegador impediu o armazenamento. As alterações podem se perder ao fechar a página.');
    }
  }, [blocked, conflictMessage, key, state]);
  return [state, setState, error, replaceState];
}
