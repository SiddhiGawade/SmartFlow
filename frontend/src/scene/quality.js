import { useCallback, useState } from 'react';

// From the slowest devices to the fastest
const LEVELS = [
  { sharpness: 1, shadows: false, shadowSize: 1024, people: 0, cars: 8, effects: false },
  { sharpness: 1.5, shadows: true, shadowSize: 1024, people: 60, cars: 14, effects: false },
  { sharpness: 1.5, shadows: true, shadowSize: 2048, people: 110, cars: 45, effects: false },
  { sharpness: 1.75, shadows: true, shadowSize: 2048, people: 160, cars: 60, effects: true },
];
const ON_PHONE = 1;
const ON_LAPTOP = 3;

/** How detailed the city is, and a function that makes it one level simpler. */
export function useQuality(phone) {
  const [level, setLevel] = useState(phone ? ON_PHONE : ON_LAPTOP);
  const lower = useCallback(() => setLevel((now) => Math.max(0, now - 1)), []);
  return [LEVELS[level], lower];
}
