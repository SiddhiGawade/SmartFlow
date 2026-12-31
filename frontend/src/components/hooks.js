import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** Whether a CSS media query matches now. */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (changed) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => window.matchMedia(query).matches,
  );
}

/** The newest `value`, but each one stays for `hold` ms so there is time to read it. */
export function useSteady(value, hold) {
  const [shown, setShown] = useState(value);
  const since = useRef(0);
  useEffect(() => {
    if (value === shown) return undefined;
    const timer = setTimeout(() => {
      since.current = performance.now();
      setShown(value);
    }, Math.max(0, since.current + hold - performance.now()));
    return () => clearTimeout(timer);
  }, [value, shown, hold]);
  return shown;
}

/** Calls `close` on Escape or a press outside `ref`, while `open`. */
export function useDismiss(ref, open, close) {
  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event) => {
      if (!ref.current?.contains(event.target)) close();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

/** One of `options`, kept while the visitor moves between pages. */
export function useRemembered(name, first, options) {
  const [value, setValue] = useState(() => {
    try {
      const kept = sessionStorage.getItem(name);
      return options.some((option) => option.value === kept) ? kept : first;
    } catch {
      return first; // storage can be blocked
    }
  });
  const choose = (next) => {
    setValue(next);
    try {
      sessionStorage.setItem(name, next);
    } catch {
      // It is only a convenience
    }
  };
  return [value, choose];
}
