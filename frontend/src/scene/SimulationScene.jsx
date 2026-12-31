import { lazy, memo, Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';

import CameraRig from './CameraRig.jsx';
import City from './city/City.jsx';
import Daylight from './Daylight.jsx';
import { CameraCounts, CrossingNames, LabelMover } from './Labels.jsx';
import People from './People.jsx';
import { useQuality } from './quality.js';
import SignalCameras from './SignalCameras.jsx';
import Signals from './Signals.jsx';
import SpeedCheck from './SpeedCheck.jsx';
import Vehicles from './Vehicles.jsx';

const Effects = lazy(() => import('./Effects.jsx'));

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
 * the controls. `junction` is the one being shown, and `onSelect` changes it. `time` is the
 * time of day, and `cameras` says whether there are cameras on the signals.
 */
function SimulationScene({
  map, playback, phone, view, covered, junction, time, cameras, onSelect, onRide,
}) {
  const [{ sharpness, shadows, shadowSize, people, cars, effects }, onSlow] = useQuality(phone);
  const labels = useRef(null);

  return (
    <>
      <Canvas
        camera={{ fov: 40, near: 1.5, far: 2500 }}
        dpr={[1, sharpness]}
        shadows="percentage"
        gl={{ toneMapping: NeutralToneMapping }}
      >
        <SpeedCheck onSlow={onSlow} />
        <Daylight
          time={time}
          place={map.junctions[junction]}
          shadows={shadows}
          shadowSize={shadowSize}
        />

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
        <LabelMover labels={labels} />
        {cameras && (
          <SignalCameras
            map={map}
            playback={playback}
            junction={junction}
            labels={labels}
          />
        )}
        <City map={map} cars={cars} />
        {people > 0 && <People map={map} playback={playback} count={people} />}
        <Suspense fallback={null}>
          <Vehicles playback={playback} />
        </Suspense>
        {effects && (
          <Suspense fallback={null}>
            <Effects />
          </Suspense>
        )}
      </Canvas>
      <div className="pins" ref={labels}>
        {(view.name === 'city' || view.name === 'map') && (
          <CrossingNames names={map.labels} selected={junction} onSelect={onSelect} />
        )}
        {view.name === 'city' && cameras && <CameraCounts map={map} junction={junction} />}
      </div>
    </>
  );
}

export default memo(SimulationScene);
