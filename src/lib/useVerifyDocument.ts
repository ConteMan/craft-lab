import { useEffect, useRef, useState } from 'react';
import type { VerifyDocument } from '../types';
import { defaultStudyStorage } from './storageAdapter';
import { createEmptyVerifyDocument } from './verify';

export function useVerifyDocument(slug?: string, initial?: VerifyDocument) {
  const [doc, setDoc] = useState(() => initial ?? createEmptyVerifyDocument());
  const current = useRef(doc);
  const writes = useRef(Promise.resolve());
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [reload, setReload] = useState(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'failed'>('idle');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void defaultStudyStorage.loadVerify(slug, initial).then((loaded) => {
      if (!active) return;
      current.current = loaded;
      setDoc(loaded);
      setLoadState('ready');
    }, () => { if (active) setLoadState('failed'); });
    return () => { active = false; };
  }, [slug, initial, reload]);

  function persist(next: VerifyDocument) {
    if (!slug) return;
    setSaveState('saving');
    writes.current = writes.current.then(async () => {
      const saved = await defaultStudyStorage.saveVerify(slug, next);
      if (current.current === next) setSaveState(saved ? 'idle' : 'failed');
    });
  }

  function update(change: (entries: VerifyDocument['entries'], updatedAt: string) => VerifyDocument['entries']) {
    if (loadState !== 'ready') return;
    const updatedAt = new Date().toISOString();
    const next = { ...current.current, updatedAt, entries: change(current.current.entries, updatedAt) };
    current.current = next;
    setDoc(next);
    persist(next);
  }

  function retry() {
    if (loadState === 'failed') {
      setLoadState('loading');
      setReload((value) => value + 1);
    } else {
      persist(current.current);
    }
  }

  return { doc, update, loadState, saveState, retry };
}
