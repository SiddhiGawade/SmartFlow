import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial, MeshStandardMaterial } from 'three';

import { LANE_OFFSET, ROAD_HALF_WIDTH, Roads, STOP_LINE } from '../simulation/roads.js';

const COLOURS = { red: '#ff1f1f', yellow: '#ffb700', green: '#12e05c' };
const LIGHTS = ['red', 'yellow', 'green']; // from top to bottom

const glowing = Object.fromEntries(
  LIGHTS.map((name) => [name, new MeshBasicMaterial({ color: COLOURS[name], toneMapped: false })]),
);
const dark = new MeshStandardMaterial({ color: '#2b2b2b' });

/** One signal for every lane at every junction, in the colours the backend sends. */
export default function Signals({ map, playback }) {
  const signals = useMemo(() => {
    const roads = new Roads(map);
    return Object.entries(map.lanes).flatMap(([lane, { junctions, signal }]) =>
      junctions.map((junction) => ({
        key: `${junction} ${lane}`,
        junction,
        signal,
        line: roads.at(lane, junction, -STOP_LINE + 0.6, LANE_OFFSET),
        post: roads.at(lane, junction, -STOP_LINE + 0.6, ROAD_HALF_WIDTH + 1.6),
      })),
    );
  }, [map]);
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

  return signals.map(({ key, line, post }) => (
    <group key={key}>
      {/* A stop line in the colour of the signal, which can be read from any side */}
      <mesh ref={keep(`${key} line`)} position={[line.x, 0.24, line.z]} rotation-y={line.angle}>
        <boxGeometry args={[5.4, 0.12, 1.2]} />
      </mesh>
      <group position={[post.x, 0, post.z]} rotation-y={post.angle + Math.PI}>
        <mesh position-y={2.4} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 4.8]} />
          <meshStandardMaterial color="#555" />
        </mesh>
        <mesh position-y={6.6} castShadow>
          <boxGeometry args={[1.9, 4.8, 1]} />
          <meshStandardMaterial color="#1c1c1c" />
        </mesh>
        {LIGHTS.map((name, i) => (
          <mesh key={name} ref={keep(`${key} ${name}`)} position={[0, 8.05 - i * 1.45, 0.45]}>
            <sphereGeometry args={[0.62, 16, 12]} />
          </mesh>
        ))}
      </group>
    </group>
  ));
}
