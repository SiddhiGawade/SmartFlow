import { useEffect, useState } from 'react';

const KEY = 'presenting';
const QUIET_AFTER = 2200; // ms without moving the pointer

/**
 * Recording mode, for making videos. `?present=1` in the address turns it on until the tab is
 * closed or `?present=0` turns it off. It hides everything that is only for visitors.
 */
export function isPresenting() {
  const asked = new URLSearchParams(window.location.search).get('present');
  try {
    if (asked !== null) sessionStorage.setItem(KEY, asked);
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return asked === '1'; // storage can be blocked
  }
}

/** Calls the function named after a pressed key, such as { ArrowRight: next }. */
export function useKeys(enabled, actions) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event) => {
      const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      event.preventDefault();
      action();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
}

/** Whether the pointer has moved during the last seconds. */
export function usePointerActive(enabled) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const onMove = () => {
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), QUIET_AFTER);
    };
    document.addEventListener('pointermove', onMove);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointermove', onMove);
    };
  }, [enabled]);
  return active;
}
