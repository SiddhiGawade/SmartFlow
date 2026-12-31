import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { NeutralToneMapping, Vector3 } from 'three';

import { MAPS } from '../simulation/roads.js';
import City from './city/City.jsx';
import Daylight from './Daylight.jsx';
import { DemoTraffic } from './demoTraffic.js';
import People from './People.jsx';
import { useQuality } from './quality.js';
import SignalCameras from './SignalCameras.jsx';
import Signals from './Signals.jsx';
import SpeedCheck from './SpeedCheck.jsx';
import Vehicles from './Vehicles.jsx';

const Effects = lazy(() => import('./Effects.jsx'));
const MAP = MAPS.stage1;
const NO_LABELS = { current: null };

// Where the camera is for each of the first three sections, in metres
const SHOTS = [
  { from: [5.5, 2.5, 33], to: [-1.5, 4.6, 0] }, // on the street, behind the waiting cars
  { from: [32, 21, 45], to: [-2, 0, 6] }, // the queue, and the empty road with a green light
  { from: [13, 11, 31], to: [-7, 5, 4] }, // the cameras on the signals
];
const GLIDE = 0.45; // seconds

const from = new Vector3();
const to = new Vector3();
const between = new Vector3();

/** Moves along the shots while the page scrolls. `scroll` is a ref: 0 to 2. */
function ScrollCamera({ scroll }) {
  const camera = useThree((state) => state.camera);
  const [target] = useState(() => new Vector3(...SHOTS[0].to));

  useFrame((_, seconds) => {
    const at = Math.min(SHOTS.length - 1.001, Math.max(0, scroll.current));
    const [here, next] = [SHOTS[Math.floor(at)], SHOTS[Math.floor(at) + 1]];
    const part = at % 1;
    const smooth = part * part * (3 - 2 * part);
    from.set(...here.from).lerp(between.set(...next.from), smooth);
    to.set(...here.to).lerp(between.set(...next.to), smooth);
    const amount = 1 - Math.exp(-seconds / GLIDE);
    camera.position.lerp(from, amount);
    target.lerp(to, amount);
    camera.lookAt(target);
  });
  return null;
}

/** Moves the scene out from under the text: to the right on wide screens, down on phones. */
function MakeRoom({ share }) {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  useEffect(() => {
    camera.setViewOffset(width, height, -width * share.x, -height * share.y, width, height);
    return () => camera.clearViewOffset();
  }, [camera, width, height, share]);
  return null;
}

const BESIDE_TEXT = { x: 0.16, y: 0 };
const BELOW_TEXT = { x: 0.14, y: 0.2 };

function Traffic({ traffic }) {
  useFrame((_, seconds) => {
    traffic.advance(seconds);
  });
  return null;
}

/**
 * The city behind the first sections of the landing page. `smart` turns on the cameras and
 * the signal that looks. `active` is false while it is scrolled out of view. `onReady` is
 * called when there is something to see.
 */
export default function LandingScene({ scroll, smart, active, phone, onReady }) {
  const [traffic] = useState(() => new DemoTraffic(MAP));
  const [quality, onSlow] = useQuality(phone);
  useEffect(() => traffic.setMode(smart ? 'smart' : 'timer'), [traffic, smart]);

  return (
    <Canvas
      camera={{ fov: phone ? 58 : 42, near: 0.8, far: 2500, position: SHOTS[0].from }}
      dpr={[1, quality.sharpness]}
      shadows="percentage"
      gl={{ toneMapping: NeutralToneMapping }}
      frameloop={active ? 'always' : 'never'}
      aria-hidden
    >
      <SpeedCheck onSlow={onSlow} />
      <Daylight
        time="evening"
        place={MAP.junctions.main}
        shadows={quality.shadows}
        shadowSize={quality.shadowSize}
      />
      <Traffic traffic={traffic} />
      <ScrollCamera scroll={scroll} />
      <MakeRoom share={phone ? BELOW_TEXT : BESIDE_TEXT} />
      <Signals map={MAP} playback={traffic} />
      {smart && <SignalCameras map={MAP} playback={traffic} junction="main" labels={NO_LABELS} />}
      <City map={MAP} cars={quality.cars} />
      {quality.people > 0 && <People map={MAP} playback={traffic} count={quality.people} />}
      <Suspense fallback={null}>
        <Vehicles playback={traffic} />
        <Ready onReady={onReady} />
      </Suspense>
      {quality.effects && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
    </Canvas>
  );
}

/** Waits for the first pictures, because those are drawn before all shapes are ready. */
function Ready({ onReady }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) onReady();
  });
  return null;
}
