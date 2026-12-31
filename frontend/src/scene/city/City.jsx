import { Suspense, useEffect, useMemo } from 'react';
import { CylinderGeometry, IcosahedronGeometry, PlaneGeometry } from 'three';

import Copies from '../Copies.jsx';
import ParkedCars from '../ParkedCars.jsx';
import { BUILDERS, hospital } from './buildings.js';
import { materials } from './materials.js';
import { planBlocks, planKerbs, planPlots } from './plan.js';
import { Solids } from './solids.js';
import { blockGround, furnishKerb, kerbTrees, park, roadMarkings } from './streets.js';

const ROAD_COLOUR = '#565d69';
const LEAVES = ['#4f9a44', '#66ab4c', '#3f8a4a', '#86b34f'];

const poolShape = new PlaneGeometry(17, 17).rotateX(-Math.PI / 2);
const trunkShape = new CylinderGeometry(0.3, 0.45, 4, 7).translate(0, 2, 0);
const crownShape = (() => {
  const blobs = new Solids();
  for (const [radius, x, y, z, detail] of [[3, 0, 5.6, 0, 1], [2.3, 1.7, 4.7, 0.9, 0], [2.2, -1.6, 4.9, -0.8, 0], [1.9, 0.3, 7.7, -0.4, 0]]) {
    blobs.shape('#ffffff', new IcosahedronGeometry(radius, detail).translate(x, y, z));
  }
  return blobs.geometry();
})();

/** Everything that never moves. `cars` is how many parked cars to draw. */
export default function City({ map, cars }) {
  const city = useMemo(() => build(map), [map]);
  useEffect(() => () => Object.values(city.shapes).forEach((shape) => shape.dispose()), [city]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[2400, 2400]} />
        <meshLambertMaterial color={ROAD_COLOUR} />
      </mesh>
      {Object.entries(city.shapes).map(([name, shape]) => (
        <mesh
          key={name}
          geometry={shape}
          material={materials[name]}
          castShadow={name !== 'ground'}
          receiveShadow
        />
      ))}
      <Copies items={city.pools} geometry={poolShape} material={materials.lampPool} />
      <Copies items={city.trees} geometry={trunkShape} castShadow>
        <meshLambertMaterial color="#7a5636" />
      </Copies>
      <Copies items={city.trees} geometry={crownShape} castShadow>
        <meshLambertMaterial flatShading />
      </Copies>
      <Suspense fallback={null}>
        <ParkedCars places={city.parked} most={cars} />
      </Suspense>
    </>
  );
}

function build(map) {
  const solids = Object.fromEntries(
    ['ground', 'plain', 'glow', 'home', 'flats', 'glass'].map((name) => [name, new Solids()]),
  );
  const parked = [];
  const trees = [];
  const plant = ({ x, z, size, chance }) =>
    trees.push({
      position: [x, 0.1, z], scale: size, angle: chance * 6,
      colour: LEAVES[Math.floor(chance * LEAVES.length)],
    });

  const blocks = planBlocks(map);
  blocks.forEach((block, i) => {
    blockGround(solids.ground, block);
    if (block.district === 'park') park(solids, block, i).forEach(plant);
  });
  roadMarkings(solids.ground, map);

  const kerbs = planKerbs(map);
  const pools = kerbs.flatMap((kerb, i) => furnishKerb(solids, kerb, i));
  kerbs.forEach((kerb, i) => kerbTrees(kerb, i, map.view.city.direction).forEach(plant));

  const at = (x, z, angle) => {
    Object.values(solids).forEach((collection) => collection.from(x, z, angle));
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return (carX, carZ, turn, kind = 'car') =>
      parked.push({
        kind, angle: angle + turn, position: [x + carX * cos + carZ * sin, 0.24, z - carX * sin + carZ * cos],
      });
  };
  for (const plot of planPlots(blocks, map.hospital)) {
    const { district, x, z, angle, size, chance, corner } = plot;
    const garden = district === 'homes';
    if (corner && garden) {
      // An open corner, so the junction stays in view
      [[-3, 3], [4, -2], [5, 5]].forEach(([dx, dz], i) =>
        plant({ x: x + dx, z: z + dz, size: 0.5, chance: chance[i] }));
      continue;
    }
    BUILDERS[district](solids, plot, at(x, z, angle));
    if (garden) {
      const back = size / 2 - 2;
      plant({
        x: x + Math.cos(angle) * -5 - Math.sin(angle) * back,
        z: z + Math.sin(angle) * 5 - Math.cos(angle) * back,
        size: 0.55 + chance[0] * 0.3, chance: chance[2],
      });
    }
  }
  hospital(solids, at(map.hospital.x, map.hospital.z, 0));

  // The nearest to a junction first
  const distance = ({ position: [x, , z] }) =>
    Math.min(...Object.values(map.junctions).map((place) => Math.hypot(x - place.x, z - place.z)));
  parked.sort((a, b) => distance(a) - distance(b));

  return {
    shapes: Object.fromEntries(Object.entries(solids).map(([name, s]) => [name, s.geometry()])),
    pools, trees, parked,
  };
}
