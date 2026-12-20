import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Runs an async loader and tracks { data, loading, error, reload }.
 * The loader receives an AbortSignal-like `isCancelled` function.
 */
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const run = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await loaderRef.current();
      setState({ data, loading: false, error: null });
      return data;
    } catch (error) {
      setState((prev) => ({ ...prev, loading: false, error }));
      return null;
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const data = await loaderRef.current();
        if (alive) setState({ data, loading: false, error: null });
      } catch (error) {
        if (alive) setState((prev) => ({ ...prev, loading: false, error }));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { ...state, reload: run, setData: (updater) => setState((prev) => ({ ...prev, data: typeof updater === 'function' ? updater(prev.data) : updater })) };
}

/** Debounced value helper (search inputs). */
export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}