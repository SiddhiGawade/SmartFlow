import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshLambertMaterial, Object3D, SphereGeometry } from 'three';

import { planBlocks } from './city/plan.js';
import { Solids } from './city/solids.js';
import { placeWalker, planWalkers } from './city/walkers.js';

const CLOTHES = ['#e4572e', '#2e86ab', '#f2b134', '#7b5ea7', '#f4f1ea', '#3d8b6d', '#d1495b', '#33415c'];
const SKIN = ['#8d5a3b', '#a9714b', '#c68f65', '#7a4a30'];
const TALL = 1.02;
const FADE = 4; // metres at the ends of a walk

const placer = new Object3D();
const material = new MeshLambertMaterial();

const parts = (() => {
  const legs = [-1, 1].map((side) => {
    const solids = new Solids();
    solids.box('#fff', [side * 0.12, -0.8, 0], [0.19, 0.8, 0.24]);
    return { geometry: solids.geometry(), y: 0.8, swing: side, colour: () => '#39424e' };
  });
  const body = new Solids();
  body.box('#fff', [0, 0.78, 0], [0.46, 0.72, 0.3]);
  for (const x of [-0.29, 0.29]) body.box('#fff', [x, 0.85, 0], [0.12, 0.62, 0.2]);
  return [
    ...legs,
    { geometry: body.geometry(), y: 0, swing: 0, colour: (i) => CLOTHES[i % CLOTHES.length] },
    { geometry: new SphereGeometry(0.21, 10, 8).translate(0, 1.74, 0), y: 0, swing: 0, colour: (i) => SKIN[i % SKIN.length] },
  ];
})();

/** People walking on the pavements. They are decoration, and never cross a road. */
export default function People({ map, playback, count }) {
  const people = useMemo(() => planWalkers(planBlocks(map), count), [map, count]);
  const meshes = useRef([]);
  const colours = useMemo(
    () => parts.map(({ colour }) => people.map((_, i) => new Color(colour(i * 5 + (i >> 3))))),
    [people],
  );

  useFrame(() => {
    const time = playback.current?.time ?? 0;
    people.forEach((person, i) => {
      const { x, z, walked, heading, toEnd } = placeWalker(person, time);
      const size = TALL * Math.min(1, toEnd / FADE);
      const step = walked * 4.2 + i;
      parts.forEach(({ y, swing }, part) => {
        placer.position.set(x, 0.18 + size * (y + Math.abs(Math.sin(step)) * 0.05), z);
        placer.rotation.set(swing * Math.sin(step) * 0.55, heading, 0, 'YXZ');
        placer.scale.setScalar(Math.max(0.001, size));
        placer.updateMatrix();
        meshes.current[part].setMatrixAt(i, placer.matrix);
      });
    });
    meshes.current.forEach((mesh, part) => {
      if (!mesh) return;
      if (!mesh.instanceColor) colours[part].forEach((shade, i) => mesh.setColorAt(i, shade));
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  return parts.map(({ geometry }, part) => (
    <instancedMesh
      key={`${part} ${people.length}`}
      ref={(mesh) => { meshes.current[part] = mesh; }}
      args={[geometry, material, people.length]}
      frustumCulled={false}
      castShadow
    />
  ));
}
