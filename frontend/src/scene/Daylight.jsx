import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, Vector3 } from 'three';

import { setGlow } from './city/materials.js';

const SHADOW_REACH = 105; // metres around the junction that have shadows
const CHANGE = 0.9; // how gently the light changes, in seconds

// `glow` is how brightly windows, street lights and headlights shine, from 0 to 1
const TIMES = {
  day: {
    horizon: '#dcecf5', sky: '#5b9fdc', sun: '#fff3dc', sunlight: 3.2, from: [-70, 110, 55],
    above: '#eef4ff', below: '#aaa88f', ambient: 2.3, glow: 0,
  },
  evening: {
    horizon: '#ffcf9e', sky: '#6f8fc9', sun: '#ffc98c', sunlight: 2.9, from: [-88, 74, 56],
    above: '#e3e3f5', below: '#b5a089', ambient: 2.3, glow: 0.55,
  },
  night: {
    horizon: '#3a4a72', sky: '#0f1832', sun: '#b4c6ff', sunlight: 1, from: [-60, 95, 60],
    above: '#a3b4e0', below: '#4b4a58', ambient: 1.5, glow: 1,
  },
};
const COLOURS = ['horizon', 'sky', 'sun', 'above', 'below'];
const NUMBERS = ['sunlight', 'ambient', 'glow'];

const read = (time) => ({
  ...time,
  ...Object.fromEntries(COLOURS.map((name) => [name, new Color(time[name])])),
  from: new Vector3(...time.from),
});
const TARGETS = Object.fromEntries(Object.entries(TIMES).map(([name, time]) => [name, read(time)]));

const vertexShader = `
  varying float up;
  void main() {
    up = normalize(position).y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = `
  uniform vec3 horizon;
  uniform vec3 sky;
  varying float up;
  void main() {
    gl_FragColor = vec4(mix(horizon, sky, smoothstep(0.0, 0.4, up)), 1.0);
    #include <colorspace_fragment>
  }`;

/** The sky, sun and haze at `time`: 'day', 'evening' or 'night'. Shadows are around `place`. */
export default function Daylight({ time, place: { x, z }, shadows, shadowSize }) {
  const haze = useRef(null);
  const sun = useRef(null);
  const ambient = useRef(null);
  const dome = useRef(null);
  const now = useRef(null);

  useEffect(() => {
    const { target } = sun.current;
    target.position.set(x, 0, z);
    target.updateMatrixWorld();
  }, [x, z]);

  useFrame((_, seconds) => {
    const target = TARGETS[time];
    if (!now.current) now.current = read(TIMES[time]);
    const light = now.current;
    const part = 1 - Math.exp(-seconds / CHANGE);
    for (const name of COLOURS) light[name].lerp(target[name], part);
    for (const name of NUMBERS) light[name] += (target[name] - light[name]) * part;
    light.from.lerp(target.from, part);

    dome.current.uniforms.horizon.value.copy(light.horizon);
    dome.current.uniforms.sky.value.copy(light.sky);
    haze.current.color.copy(light.horizon);
    ambient.current.color.copy(light.above);
    ambient.current.groundColor.copy(light.below);
    ambient.current.intensity = light.ambient;
    sun.current.color.copy(light.sun);
    sun.current.intensity = light.sunlight;
    sun.current.position.set(x + light.from.x, light.from.y, z + light.from.z);
    setGlow(light.glow);
  });

  return (
    <>
      <mesh scale={1500} renderOrder={-1}>
        <sphereGeometry args={[1, 24, 16]} />
        <shaderMaterial
          ref={dome}
          args={[{
            uniforms: { horizon: { value: new Color() }, sky: { value: new Color() } },
            vertexShader,
            fragmentShader,
          }]}
          side={BackSide}
          depthWrite={false}
          toneMapped={false}
          fog={false}
        />
      </mesh>
      <fog ref={haze} attach="fog" args={['#ffffff', 170, 620]} />
      <hemisphereLight ref={ambient} />
      <directionalLight
        ref={sun}
        castShadow={shadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={1}
        shadow-camera-far={330}
        shadow-bias={-0.0004}
        shadow-normalBias={0.12}
      />
    </>
  );
}
