import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Color, Object3D } from 'three';

import { VEHICLE_LENGTH } from '../simulation/roads.js';
import { buildModel } from './model.js';

const CAR_COLOURS = ['#e76f51', '#2a9d8f', '#e9c46a', '#f8f9fa', '#457b9d', '#c1121f', '#ff8fab', '#5a6b7b'];
const TRUCK_COLOURS = ['#f4a261', '#90be6d', '#577590', '#e5e5e5'];
const TRUCK_PAINT = { DarkRed_ScoutCar: '#8a8f98' };
const AMBULANCE_PAINT = {
  LightGreen_Ambulance: '#ffffff',
  Door_Ambulance: '#ffffff',
  DarkGreen_Ambulance: '#d62828',
  Yellow_Ambulance: '#ffd60a',
  Red_Ambulance: '#ff0000',
  Cross_Ambulance: '#ff0000',
};

// `share` is how common a model is; `body` is the material that gets a vehicle's colour
const MODELS = {
  car: { file: '/models/Car.glb', share: 7, body: 'Blue', colours: CAR_COLOURS },
  van: { file: '/models/Van.glb', share: 1.5 },
  truck: { file: '/models/Truck.glb', share: 1.5, body: 'DarkGreen_ScoutCar', colours: TRUCK_COLOURS, paint: TRUCK_PAINT },
  ambulance: { file: '/models/Ambulance.glb', share: 0, paint: AMBULANCE_PAINT, scale: 1.2 },
};
const NAMES = Object.keys(MODELS);
const FILES = NAMES.map((name) => MODELS[name].file);
const MAX_PER_MODEL = 250;

useGLTF.preload(FILES);

/** The same vehicle always gets the same look, because it comes from its id. */
function chooseLook(id) {
  const number = parseInt(id, 16) || 0;
  let pick = (number % 1000) / 100;
  const model = NAMES.find((name) => (pick -= MODELS[name].share) < 0) ?? 'car';
  return { model, colour: Math.floor(number / 1000) };
}

const placer = new Object3D();
const colour = new Color();

export default function Vehicles({ playback }) {
  const files = useGLTF(FILES);
  const models = useMemo(
    () =>
      NAMES.map((name, i) => ({
        name,
        colours: MODELS[name].colours,
        parts: buildModel(files[i].scene, {
          length: VEHICLE_LENGTH * (MODELS[name].scale ?? 1.1),
          body: MODELS[name].body,
          paint: MODELS[name].paint,
        }),
      })),
    [files],
  );
  const meshes = useRef({});
  const looks = useRef(new Map());

  useFrame(() => {
    const vehicles = playback.current?.vehicles ?? [];
    if (!vehicles.length) looks.current.clear();

    for (const { name, colours, parts } of models) {
      let count = 0;
      const drawn = parts.map((_, part) => meshes.current[`${name}${part}`]);
      for (const vehicle of vehicles) {
        let look = looks.current.get(vehicle.id);
        if (!look) looks.current.set(vehicle.id, (look = chooseLook(vehicle.id)));
        const model = vehicle.kind === 'ambulance' ? 'ambulance' : look.model;
        if (model !== name || count === MAX_PER_MODEL) continue;

        placer.position.set(vehicle.x, 0.2, vehicle.z);
        placer.rotation.set(0, vehicle.angle, 0);
        placer.scale.setScalar(Math.max(0.001, vehicle.size));
        placer.updateMatrix();
        drawn.forEach((mesh, part) => {
          mesh.setMatrixAt(count, placer.matrix);
          if (parts[part].tinted) {
            mesh.setColorAt(count, colour.set(colours[look.colour % colours.length]));
          }
        });
        count += 1;
      }
      for (const mesh of drawn) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <>
      {models.flatMap(({ name, parts }) =>
        parts.map(({ geometry, material }, part) => (
          <instancedMesh
            key={`${name}${part}`}
            ref={(mesh) => {
              meshes.current[`${name}${part}`] = mesh;
            }}
            args={[geometry, material, MAX_PER_MODEL]}
            count={0}
            frustumCulled={false}
            castShadow
            receiveShadow
          />
        )),
      )}
      <AmbulanceLights playback={playback} />
    </>
  );
}

/** Flashing lights, and a ring on the road so the ambulance is easy to find from above. */
function AmbulanceLights({ playback }) {
  const group = useRef();
  const ring = useRef();
  const red = useRef();
  const blue = useRef();

  useFrame(() => {
    const scene = playback.current;
    const ambulance = scene?.vehicles.find((v) => v.kind === 'ambulance');
    group.current.visible = Boolean(ambulance);
    if (!ambulance) return;
    group.current.position.set(ambulance.x, 0, ambulance.z);
    group.current.rotation.y = ambulance.angle;
    // Follows simulation time, so the lights freeze when the simulation is paused
    const flash = scene.time * 2.5;
    red.current.visible = flash % 1 < 0.5;
    blue.current.visible = !red.current.visible;
    const pulse = (scene.time * 1.2) % 1;
    ring.current.scale.setScalar(5 + pulse * 3);
    ring.current.material.opacity = 0.9 * (1 - pulse);
  });

  return (
    <group ref={group} visible={false}>
      <mesh ref={red} position={[-0.7, 3.2, 0.6]}>
        <boxGeometry args={[1, 0.6, 0.8]} />
        <meshBasicMaterial color="#ff1744" toneMapped={false} />
      </mesh>
      <mesh ref={blue} position={[0.7, 3.2, 0.6]}>
        <boxGeometry args={[1, 0.6, 0.8]} />
        <meshBasicMaterial color="#2979ff" toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.4}>
        <ringGeometry args={[0.82, 1, 40]} />
        <meshBasicMaterial color="#ff1744" transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}
