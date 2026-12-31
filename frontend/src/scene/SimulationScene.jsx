import { lazy, memo, Suspense, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';

import CameraRig from './CameraRig.jsx';
import CrossingLabels from './CrossingLabels.jsx';
import Daylight from './Daylight.jsx';
import Signals from './Signals.jsx';
import Surroundings from './Surroundings.jsx';
import Vehicles from './Vehicles.jsx';

const Effects = lazy(() => import('./Effects.jsx'));

// From the slowest devices to the fastest
const QUALITY = [
  { sharpness: 1, shadows: false },
  { sharpness: 1.5, shadows: true, shadowSize: 1024 },
  { sharpness: 1.5, shadows: true, shadowSize: 2048 },
  { sharpness: 1.75, shadows: true, shadowSize: 2048, effects: true },
];
const ON_PHONE = 1;
const ON_LAPTOP = 3;
const TOO_SLOW = 42; // frames per second

/** Moves the playback on. Everything else in the scene reads `playback.current`. */
function Player({ playback }) {
  useFrame((_, seconds) => playback.advance(seconds));
  return null;
}

/**
 * The 3D view shared by every page. It only draws what the backend has sent.
 *
 * `view` is described in CameraRig.jsx, and `onRide` is called with the id of a vehicle the
 * visitor pressed. `covered` is how many pixels at the `top` and `bottom` are hidden behind
 * the controls. `junction` is the one being shown, and `onSelect` changes it.
 */
function SimulationScene({ map, playback, phone, view, covered, junction, onSelect, onRide }) {
  const [level, setLevel] = useState(phone ? ON_PHONE : ON_LAPTOP);
  const { sharpness, shadows, shadowSize = 1024, effects } = QUALITY[level];
  const overview = view.name === 'city' || view.name === 'map';

  return (
    <Canvas
      camera={{ fov: 40, near: 1.5, far: 2500 }}
      dpr={[1, sharpness]}
      shadows="percentage"
      gl={{ toneMapping: NeutralToneMapping }}
    >
      <PerformanceMonitor
        bounds={() => [TOO_SLOW, Infinity]}
        onDecline={() => setLevel((now) => Math.max(0, now - 1))}
      />
      <Daylight place={map.junctions[junction]} shadows={shadows} shadowSize={shadowSize} />

      <Player playback={playback} />
      <CameraRig
        map={map}
        playback={playback}
        view={view}
        junction={junction}
        covered={covered}
        onRide={onRide}
      />
      <Signals map={map} playback={playback} />
      {map.labels && overview && (
        <CrossingLabels labels={map.labels} selected={junction} onSelect={onSelect} />
      )}
      <Suspense fallback={null}>
        <Surroundings map={map} />
      </Suspense>
      <Suspense fallback={null}>
        <Vehicles playback={playback} />
      </Suspense>
      {effects && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
    </Canvas>
  );
}

export default memo(SimulationScene);
