import { memo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

import CameraRig from './CameraRig.jsx';
import CrossingLabels from './CrossingLabels.jsx';
import Signals from './Signals.jsx';
import Surroundings from './Surroundings.jsx';
import Vehicles from './Vehicles.jsx';

/** Moves the playback on. Everything else in the scene reads `playback.current`. */
function Player({ playback }) {
  useFrame((_, seconds) => playback.advance(seconds));
  return null;
}

/**
 * The 3D view shared by every page. It only draws what the backend has sent.
 *
 * `view` is { name: 'top' | 'side' }. A new object moves the camera back into place.
 * `covered` is how many pixels at the `top` and `bottom` are hidden behind the controls.
 * `selected` is the junction whose signal is shown, and `onSelect` changes it.
 */
function SimulationScene({ map, playback, view, covered, selected, onSelect }) {
  return (
    <Canvas camera={{ fov: 40, near: 5, far: 2500 }} dpr={[1, 2]}>
      <color attach="background" args={['#cfe6ee']} />
      <fog attach="fog" args={['#cfe6ee', 350, 1100]} />
      <hemisphereLight args={['#ffffff', '#8a9a5b', 1.6]} />
      <directionalLight position={[80, 160, 60]} intensity={2.2} />

      <Player playback={playback} />
      <CameraRig framing={map.view} view={view} covered={covered} />
      <Signals map={map} playback={playback} />
      {map.labels && (
        <CrossingLabels labels={map.labels} selected={selected} onSelect={onSelect} />
      )}
      <Suspense fallback={null}>
        <Surroundings map={map} />
      </Suspense>
      <Suspense fallback={null}>
        <Vehicles playback={playback} />
      </Suspense>
    </Canvas>
  );
}

export default memo(SimulationScene);
