import { useLayoutEffect, useMemo, useRef } from 'react';
import { Html, useTexture } from '@react-three/drei';
import { Color, Object3D, RepeatWrapping, SRGBColorSpace } from 'three';

import brick from '../assets/textures/brick_wall.jpg';
import { ROAD_HALF_WIDTH, STOP_LINE } from '../simulation/roads.js';

const MAP_SIZE = 2400;
const ROAD_COLOUR = '#3a3d42';
const PAVEMENT = 3; // metres on each side of a road
const BLOCK = 20; // metres between buildings
const BUILDING_WIDTH = 12;
const BUILDING_HEIGHTS = [6, 9, 13];
const BUILDING_TINTS = ['#ffffff', '#ffe5cc', '#f2d6c2', '#e8e8f0'];

/** Everything that never moves. */
export default function Surroundings({ map }) {
  const { roads, crossings, plots } = useMemo(() => plan(map), [map]);

  return (
    <>
      <Flat size={[MAP_SIZE, MAP_SIZE]} colour="#83b765" />
      {roads.map(({ key, ...road }) => (
        <Road key={key} {...road} />
      ))}
      {Object.values(map.junctions).map(({ x, z }) => (
        <Flat key={x} size={[STOP_LINE * 2, STOP_LINE * 2]} at={[x, 0.06, z]} colour="#c9c5bb" />
      ))}
      {Object.values(map.junctions).map(({ x, z }) => (
        <Junction key={x} x={x} z={z} />
      ))}
      <Copies items={crossings}>
        <boxGeometry args={[0.75, 0.02, 2.4]} />
        <meshStandardMaterial color="#e8e8e8" />
      </Copies>
      <Buildings plots={plots.filter((plot) => plot.building)} />
      <Trees plots={plots.filter((plot) => !plot.building)} />
      {map.labels?.map(({ text, x, z }) => (
        <Html key={text} position={[x, 1, z]} center zIndexRange={[5, 0]} className="scene-label">
          {text}
        </Html>
      ))}
    </>
  );
}

/** Decide where everything goes. Always gives the same result for the same map. */
function plan({ junctions, view }) {
  const places = Object.values(junctions);
  const columns = places.map(({ x }) => x);
  const roads = [
    { key: 'east-west', at: 0, alongX: true, gaps: columns },
    ...columns.map((x) => ({ key: x, at: x, alongX: false, gaps: [0] })),
  ];

  const crossings = places.flatMap(({ x, z }) =>
    [-5, -3.5, -2, -0.5, 1, 2.5, 4].flatMap((offset) =>
      [-7.8, 7.8].flatMap((distance) => [
        { position: [x + offset + 0.5, 0.2, z + distance] },
        { position: [x + distance, 0.2, z + offset + 0.5], angle: Math.PI / 2 },
      ]),
    ),
  );

  // A repeatable stand-in for Math.random
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const plots = [];
  const clear = ROAD_HALF_WIDTH + PAVEMENT + BUILDING_WIDTH / 2 + 5;
  const reach = view.halfWidth * 1.9;
  for (let x = -reach; x <= reach; x += BLOCK) {
    for (let z = -110; z <= 110; z += BLOCK) {
      const plot = {
        x: x + (random() - 0.5) * 5,
        z: z + (random() - 0.5) * 5,
        building: random() < 0.42,
        kind: random(),
      };
      const nearRoad =
        Math.abs(plot.z) < clear || columns.some((column) => Math.abs(plot.x - column) < clear);
      if (!nearRoad) plots.push(plot);
    }
  }
  return { roads, crossings, plots };
}

function Flat({ size, at = [0, 0, 0], colour }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={at}>
      <planeGeometry args={size} />
      <meshStandardMaterial color={colour} />
    </mesh>
  );
}

/** Covers the pavement and road markings where two roads meet, and rounds the corners. */
function Junction({ x, z }) {
  const width = ROAD_HALF_WIDTH * 2;
  const corner = STOP_LINE - ROAD_HALF_WIDTH;
  return (
    <group position={[x, 0, z]}>
      <Flat size={[width, STOP_LINE * 2]} at={[0, 0.16, 0]} colour={ROAD_COLOUR} />
      <Flat size={[STOP_LINE * 2, width]} at={[0, 0.17, 0]} colour={ROAD_COLOUR} />
      {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => (
        <group key={`${sx}${sz}`}>
          <Flat
            size={[corner, corner]}
            at={[sx * (ROAD_HALF_WIDTH + corner / 2), 0.1, sz * (ROAD_HALF_WIDTH + corner / 2)]}
            colour={ROAD_COLOUR}
          />
          <mesh rotation-x={-Math.PI / 2} position={[sx * STOP_LINE, 0.14, sz * STOP_LINE]}>
            <circleGeometry args={[corner, 16, Math.atan2(sz, -sx) - Math.PI / 4, Math.PI / 2]} />
            <meshStandardMaterial color="#c9c5bb" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Road({ at, alongX, gaps }) {
  const dashes = useMemo(() => {
    const items = [];
    for (let along = -420; along <= 420; along += 8) {
      if (gaps.some((gap) => Math.abs(along - gap) < STOP_LINE + 2)) continue;
      items.push({ position: [0, 0.12, along] });
    }
    return items;
  }, [gaps]);

  const width = ROAD_HALF_WIDTH * 2;
  return (
    <group position={alongX ? [0, 0, at] : [at, 0, 0]} rotation-y={alongX ? Math.PI / 2 : 0}>
      <Flat size={[width + PAVEMENT * 2, MAP_SIZE]} at={[0, 0.04, 0]} colour="#c9c5bb" />
      <Flat size={[width, MAP_SIZE]} at={[0, 0.08, 0]} colour={ROAD_COLOUR} />
      <Copies items={dashes}>
        <boxGeometry args={[0.35, 0.02, 4]} />
        <meshStandardMaterial color="#ffffff" />
      </Copies>
    </group>
  );
}

function Buildings({ plots }) {
  const original = useTexture(brick);
  const textures = useMemo(
    () =>
      BUILDING_HEIGHTS.map((height) => {
        const texture = original.clone();
        texture.colorSpace = SRGBColorSpace;
        texture.wrapS = RepeatWrapping;
        texture.wrapT = RepeatWrapping;
        texture.repeat.set(2, (2 * height) / BUILDING_WIDTH);
        return texture;
      }),
    [original],
  );
  const groups = useMemo(
    () =>
      BUILDING_HEIGHTS.map((height, i) => {
        const chosen = plots.filter((p) => Math.floor(p.kind * BUILDING_HEIGHTS.length) === i);
        return {
          walls: chosen.map(({ x, z }, n) => ({
            position: [x, height / 2, z],
            colour: BUILDING_TINTS[n % BUILDING_TINTS.length],
          })),
          roofs: chosen.map(({ x, z }) => ({ position: [x, height + 0.25, z] })),
        };
      }),
    [plots],
  );

  return groups.map(({ walls, roofs }, i) => (
    <group key={BUILDING_HEIGHTS[i]}>
      <Copies items={walls}>
        <boxGeometry args={[BUILDING_WIDTH, BUILDING_HEIGHTS[i], BUILDING_WIDTH]} />
        <meshStandardMaterial map={textures[i]} />
      </Copies>
      <Copies items={roofs}>
        <boxGeometry args={[BUILDING_WIDTH + 0.8, 0.5, BUILDING_WIDTH + 0.8]} />
        <meshStandardMaterial color="#9c8f86" />
      </Copies>
    </group>
  ));
}

function Trees({ plots }) {
  const { trunks, leaves } = useMemo(
    () => ({
      trunks: plots.map(({ x, z }) => ({ position: [x, 1.5, z] })),
      leaves: plots.map(({ x, z, kind }) => ({
        position: [x, 5, z],
        scale: 0.8 + kind * 0.6,
        colour: kind < 0.5 ? '#3f8f3a' : '#5aa845',
      })),
    }),
    [plots],
  );
  return (
    <>
      <Copies items={trunks}>
        <cylinderGeometry args={[0.45, 0.55, 3, 8]} />
        <meshStandardMaterial color="#7a5230" />
      </Copies>
      <Copies items={leaves}>
        <icosahedronGeometry args={[3, 1]} />
        <meshStandardMaterial flatShading />
      </Copies>
    </>
  );
}

const placer = new Object3D();
const tint = new Color();

/** Draws the same shape in many places. Its children are the geometry and the material. */
function Copies({ items, children }) {
  const mesh = useRef();
  useLayoutEffect(() => {
    items.forEach(({ position, angle = 0, scale = 1, colour }, i) => {
      placer.position.set(...position);
      placer.rotation.set(0, angle, 0);
      placer.scale.setScalar(scale);
      placer.updateMatrix();
      mesh.current.setMatrixAt(i, placer.matrix);
      if (colour) mesh.current.setColorAt(i, tint.set(colour));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [items]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, items.length]}>
      {children}
    </instancedMesh>
  );
}
