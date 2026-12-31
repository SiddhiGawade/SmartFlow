import { useEffect, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';

const TOO_SLOW = 42; // frames per second
const LOADING_TIME = 8000; // ms in which slow frames say nothing about the device

/** Calls `onSlow` whenever the device cannot keep up. */
export default function SpeedCheck({ onSlow }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), LOADING_TIME);
    return () => clearTimeout(timer);
  }, []);
  return ready && <PerformanceMonitor bounds={() => [TOO_SLOW, Infinity]} onDecline={onSlow} />;
}
