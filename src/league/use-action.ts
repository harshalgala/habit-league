import { useState } from 'react';
import { LeagueError } from './api';

/** Runs one league call at a time and keeps its error as text to show beside the button. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (name: string, work: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(name);
    setError(null);
    try {
      await work();
      return true;
    } catch (e) {
      setError(e instanceof LeagueError ? e.message : 'Something went wrong. Try again.');
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, setError, run };
}
