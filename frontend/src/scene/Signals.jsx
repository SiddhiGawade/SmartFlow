import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderGeometry, MeshBasicMaterial, MeshLambertMaterial } from 'three';

import { LANE_OFFSET, STOP_LINE } from '../simulation/roads.js';
import { materials } from './city/materials.js';
import { Solids } from './city/solids.js';
import { POLE_OFFSET, SIGNAL_CAMERA_HEIGHT, approaches } from './views.js';

const COLOURS = { red: '#ff1f1f', yellow: '#ffb700', green: '#12e05c' };
const LIGHTS = ['red', 'yellow', 'green']; // from top to bottom
const HEAD = { y: 7.1, z: 0.3 }; // the middle of the lights, above the lane
const GAP = 1.35; // between the lights

const glowing = Object.fromEntries(
  LIGHTS.map((name) => [name, new MeshBasicMaterial({ color: COLOURS[name], toneMapped: false })]),
);
const dark = new MeshLambertMaterial({ color: '#30343b' });

/** One signal for every lane at every junction, in the colours the backend sends. */
export default function Signals({ map, playback }) {
  const signals = useMemo(
    () =>
      approaches(map).map(({ key, lane, junction, at }) => ({
        key,
        junction,
        signal: map.lanes[lane].signal,
        line: at(-STOP_LINE + 0.6, LANE_OFFSET),
        post: at(-STOP_LINE + 0.6, POLE_OFFSET),
      })),
    [map],
  );
  const posts = useMemo(() => buildPosts(signals), [signals]);
  useEffect(() => () => posts.dispose(), [posts]);
  const meshes = useRef({});

  useFrame(() => {
    const { intersections } = playback.current ?? {};
    for (const { key, junction, signal } of signals) {
      const colour = intersections?.[junction]?.signals[signal] ?? 'red';
      for (const name of LIGHTS) {
        meshes.current[`${key} ${name}`].material = name === colour ? glowing[name] : dark;
      }
      meshes.current[`${key} line`].material = glowing[colour];
    }
  });

  const keep = (name) => (mesh) => {
    meshes.current[name] = mesh;
  };

  return (
    <>
      <mesh geometry={posts} material={materials.plain} castShadow receiveShadow />
      {signals.map(({ key, line, post }) => (
        <group key={key}>
          {/* A stop line in the colour of the signal, which can be read from any side */}
          <mesh ref={keep(`${key} line`)} position={[line.x, 0.03, line.z]} rotation-y={line.angle}>
            <boxGeometry args={[5.4, 0.08, 1.1]} />
          </mesh>
          <group position={[post.x, 0, post.z]} rotation-y={post.angle + Math.PI}>
            {LIGHTS.map((name, i) => (
              <mesh
                key={name}
                ref={keep(`${key} ${name}`)}
                position={[LANE_OFFSET - POLE_OFFSET, HEAD.y + (1 - i) * GAP, HEAD.z + 0.32]}
                scale-z={0.45}
              >
                <sphereGeometry args={[0.58, 18, 12]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </>
  );
}

/** Poles with an arm that holds the lights above the lane. */
function buildPosts(signals) {
  const solids = new Solids();
  const lane = LANE_OFFSET - POLE_OFFSET;
  const pole = new CylinderGeometry(0.14, 0.2, SIGNAL_CAMERA_HEIGHT - 0.3, 10)
    .translate(0, (SIGNAL_CAMERA_HEIGHT - 0.3) / 2, 0);
  for (const { post } of signals) {
    solids.from(post.x, post.z, post.angle + Math.PI);
    solids.shape('#565d66', pole);
    solids.box('#3b4048', [0, 0.18, 0], [0.44, 0.5, 0.44]);
    solids.box('#565d66', [lane / 2, HEAD.y + 0.1, -0.15], [-lane, 0.2, 0.2]);
    // A pale edge makes the dark box stand out from the road behind it
    solids.box('#e9e4d6', [lane, HEAD.y - 2.25, HEAD.z - 0.37], [1.9, 4.5, 0.12]);
    solids.box('#1d2127', [lane, HEAD.y - 2.1, HEAD.z], [1.6, 4.2, 0.6]);
    for (const i of [-1, 0, 1]) {
      solids.box('#14171b', [lane, HEAD.y + i * GAP + 0.6, HEAD.z + 0.45], [1.2, 0.07, 0.35]);
    }
  }
  return solids.geometry();
}
