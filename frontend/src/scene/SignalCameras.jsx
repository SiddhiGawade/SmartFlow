import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial,
  Object3D, ShaderMaterial,
} from 'three';

import { ROAD_HALF_WIDTH, STOP_LINE, VEHICLE_LENGTH } from '../simulation/roads.js';
import { materials } from './city/materials.js';
import { Solids } from './city/solids.js';
import { POLE_OFFSET, SIGNAL_CAMERA_HEIGHT, approaches } from './views.js';

const BLUE = '#5cb8ff'; // never red, amber or green, which belong to the signals
// What a camera sees, from the middle of the junction to the middle of a vehicle. The backend
// counts the vehicles whose front is up to 60 metres before the stop line
const NEAR = STOP_LINE + VEHICLE_LENGTH / 2;
const FAR = NEAR + 60;
const LENS = -STOP_LINE + 0.1;
const MAX_FRAMES = 80;
const BLINK = 1.6; // seconds

const beamMaterial = new ShaderMaterial({
  uniforms: { colour: { value: new Color(BLUE) }, time: { value: 0 } },
  vertexShader: `
    attribute vec2 spread;
    varying vec2 at;
    varying float away;
    void main() {
      at = spread;
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      away = length(seen.xyz);
      gl_Position = projectionMatrix * seen;
    }`,
  // at.x: 0 at the lens and 1 on the road; at.y: 0 near and 1 far along the road
  fragmentShader: `
    uniform vec3 colour;
    uniform float time;
    varying vec2 at;
    varying float away;
    void main() {
      float onRoad = step(0.999, at.x);
      float sweep = smoothstep(0.05, 0.0, abs(at.y - fract(time * 0.45)));
      float side = mix(0.2, 0.0, smoothstep(0.0, 0.95, at.x));
      side *= smoothstep(25.0, 60.0, away); // clear for a viewer inside the beam
      float road = (0.17 + 0.35 * sweep) * smoothstep(1.0, 0.55, at.y);
      gl_FragColor = vec4(colour, mix(side, road, onRoad));
      #include <colorspace_fragment>
    }`,
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  toneMapped: false,
});
const frameMaterial = new MeshBasicMaterial({ color: BLUE, toneMapped: false });
const blinkMaterial = new MeshBasicMaterial({ color: BLUE, toneMapped: false });

const placer = new Object3D();

/**
 * Simulated cameras on the poles of the signals. At the junction being shown, each has a blue
 * beam over its road, and the vehicles inside it get a frame. `labels` holds the page elements
 * that show how many there are.
 */
export default function SignalCameras({ map, playback, junction, labels }) {
  const cameras = useMemo(
    () =>
      approaches(map).map(({ key, lane, junction: place, at }) => ({
        key,
        direction: map.lanes[lane].signal,
        junction: place,
        pole: at(-STOP_LINE + 0.6, POLE_OFFSET),
        lens: at(LENS, POLE_OFFSET),
        // The road in the picture, as limits for x and z
        corners: [at(-NEAR, 0), at(-NEAR, ROAD_HALF_WIDTH), at(-FAR, ROAD_HALF_WIDTH), at(-FAR, 0)],
      })),
    [map],
  );
  const watching = useMemo(
    () => cameras.filter((camera) => camera.junction === junction),
    [cameras, junction],
  );
  const bodies = useMemo(() => buildBodies(cameras), [cameras]);
  const beams = useMemo(() => buildBeams(watching), [watching]);
  useEffect(() => () => Object.values(bodies).forEach((shape) => shape.dispose()), [bodies]);
  useEffect(() => () => beams.dispose(), [beams]);

  const frames = useRef();

  useFrame(() => {
    const scene = playback.current;
    const time = scene?.time ?? 0;
    beamMaterial.uniforms.time.value = time;
    blinkMaterial.color.set(BLUE).multiplyScalar(time % BLINK < BLINK / 2 ? 1.6 : 0.2);

    let framed = 0;
    watching.forEach(({ key, direction, corners }) => {
      const [x0, x1] = limits(corners.map(({ x }) => x));
      const [z0, z1] = limits(corners.map(({ z }) => z));
      for (const { x, z, angle } of scene?.vehicles ?? []) {
        if (x < x0 || x > x1 || z < z0 || z > z1 || framed === MAX_FRAMES) continue;
        placer.position.set(x, 0.05, z);
        placer.rotation.set(0, angle, 0);
        placer.updateMatrix();
        frames.current.setMatrixAt(framed, placer.matrix);
        framed += 1;
      }
      const seen = scene?.intersections[junction]?.seen?.[direction] ?? 0;
      const label = labels.current?.querySelector(`[data-count="${key}"]`);
      if (label && label.textContent !== String(seen)) label.textContent = seen;
    });
    frames.current.count = framed;
    frames.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <mesh geometry={bodies.plain} material={materials.plain} castShadow />
      <mesh geometry={bodies.blink} material={blinkMaterial} />
      <mesh geometry={beams} material={beamMaterial} renderOrder={2} />
      <instancedMesh
        ref={frames}
        args={[frameShape, frameMaterial, MAX_FRAMES]}
        count={0}
        frustumCulled={false}
      />
    </>
  );
}

const limits = (values) => [Math.min(...values), Math.max(...values)];

/** Corner marks around a vehicle, like those drawn by software that finds objects. */
const frameShape = (() => {
  const solids = new Solids();
  const [width, height, length] = [2.7, 2.3, VEHICLE_LENGTH + 0.9];
  const [arm, thin] = [0.85, 0.11];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of [0, height]) {
        const [x, z] = [(sx * width) / 2, (sz * length) / 2];
        solids.box('#fff', [x - (sx * arm) / 2, y, z], [arm, thin, thin]);
        solids.box('#fff', [x, y, z - (sz * arm) / 2], [thin, thin, arm]);
        solids.box('#fff', [x, y ? y - arm * 0.7 : 0, z], [thin, arm * 0.7, thin]);
      }
    }
  }
  return solids.geometry();
})();

function buildBodies(cameras) {
  const plain = new Solids();
  const blink = new Solids();
  const y = SIGNAL_CAMERA_HEIGHT - 0.4;
  const lens = new CylinderGeometry(0.3, 0.3, 0.3, 14).rotateX(Math.PI / 2).translate(0, y + 0.55, 1.15);
  for (const { pole } of cameras) {
    // Faces the traffic, which comes from behind the heading of the lane
    for (const solids of [plain, blink]) solids.from(pole.x, pole.z, pole.angle + Math.PI);
    plain.box('#3b4048', [0, y - 0.15, 0], [0.4, 0.3, 0.4]);
    plain.box('#f3f5f7', [0, y + 0.1, 0.2], [0.95, 0.9, 1.7]);
    plain.box('#d5dade', [0, y + 1, 0.35], [1.2, 0.12, 2.2]);
    plain.shape('#15181d', lens);
    blink.box('#ffffff', [0.3, y + 0.75, 1.06], [0.18, 0.18, 0.1]);
    blink.box('#ffffff', [0, y + 1.12, -0.3], [0.3, 0.22, 0.3]);
  }
  return { plain: plain.geometry(), blink: blink.geometry() };
}

/** For every camera: four see-through sides, and the road that it sees. */
function buildBeams(cameras) {
  const positions = [];
  const spreads = [];
  const add = ({ x, z }, y, across, along) => {
    positions.push(x, y, z);
    spreads.push(across, along);
  };
  for (const { lens, corners } of cameras) {
    corners.forEach((corner, i) => {
      add(lens, SIGNAL_CAMERA_HEIGHT, 0, 0);
      add(corner, 0.1, 0.998, 0);
      add(corners[(i + 1) % 4], 0.1, 0.998, 0);
    });
    for (const i of [0, 1, 2, 0, 2, 3]) add(corners[i], 0.1, 1, i < 2 ? 0 : 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('spread', new Float32BufferAttribute(spreads, 2));
  return geometry;
}
