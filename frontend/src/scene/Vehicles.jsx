import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, Color, Matrix4, MeshBasicMaterial, Object3D, PlaneGeometry } from 'three';

import { materials } from './city/materials.js';
import { chooseLook, useVehicleModels } from './vehicleModels.js';

const MAX_PER_MODEL = 200;
const MAX_LAMPS = 500;
const WHEEL_RADIUS = 0.36;
const STANDING = 0.4; // metres per second
const LAG = 0.35; // seconds; how fast the remembered speed follows the real one
const BRAKING = 0.3; // metres per second below the remembered speed

const lampShape = new BoxGeometry(0.42, 0.2, 0.1);
const beamShape = new PlaneGeometry(4.6, 13).rotateX(-Math.PI / 2);
const lampMaterial = new MeshBasicMaterial({ toneMapped: false });
const HEADLIGHT = new Color(1.5, 1.4, 1.15);
const TAIL_LIGHT = new Color('#8f1414');
const BRAKE_LIGHT = new Color(2.4, 0.12, 0.08);

const placer = new Object3D();
const wheelPlacer = new Object3D();
const local = new Matrix4();
const matrix = new Matrix4();
const colour = new Color();

/** Every vehicle the backend sends, with turning wheels, headlights and brake lights. */
export default function Vehicles({ playback }) {
  const models = useVehicleModels();
  const lamps = useMemo(() => Object.fromEntries(models.map((m) => [m.name, m.lamps])), [models]);
  const meshes = useRef({});
  const lampMesh = useRef();
  const beamMesh = useRef();
  const memory = useRef({ time: 0, looks: new Map() });

  useFrame(() => {
    const scene = playback.current;
    const vehicles = scene?.vehicles ?? [];
    const { looks } = memory.current;
    if (!vehicles.length) looks.clear();
    // Follows simulation time, so wheels and lights freeze when the simulation is paused
    const passed = Math.min(1, Math.max(0, (scene?.time ?? 0) - memory.current.time));
    memory.current.time = scene?.time ?? 0;

    for (const vehicle of vehicles) {
      let look = looks.get(vehicle.id);
      if (!look) {
        look = { ...chooseLook(vehicle), usual: vehicle.speed, rolled: 0 };
        looks.set(vehicle.id, look);
      }
      look.rolled += (vehicle.speed * passed) / WHEEL_RADIUS;
      look.usual += (vehicle.speed - look.usual) * Math.min(1, passed / LAG);
    }

    for (const { name, colours, parts } of models) {
      const drawn = parts.map((_, part) => meshes.current[`${name}${part}`]);
      let count = 0;
      for (const vehicle of vehicles) {
        const look = looks.get(vehicle.id);
        if (look.model !== name || count === MAX_PER_MODEL) continue;
        place(vehicle);
        for (let part = 0; part < parts.length; part += 1) {
          const { axle, tinted } = parts[part];
          if (axle) {
            wheelPlacer.position.set(0, axle.y, axle.z);
            wheelPlacer.rotation.set(look.rolled, 0, 0);
            wheelPlacer.updateMatrix();
            drawn[part].setMatrixAt(count, matrix.multiplyMatrices(placer.matrix, wheelPlacer.matrix));
          } else {
            drawn[part].setMatrixAt(count, placer.matrix);
          }
          if (tinted) drawn[part].setColorAt(count, colour.set(colours[look.colour % colours.length]));
        }
        count += 1;
      }
      drawn.forEach((mesh) => finish(mesh, count));
    }

    const dark = materials.headlightPool.visible;
    let lit = 0;
    let beams = 0;
    const lamp = (x, y, z, shade) => {
      if (lit === MAX_LAMPS) return;
      lampMesh.current.setMatrixAt(lit, matrix.multiplyMatrices(placer.matrix, local.makeTranslation(x, y, z)));
      lampMesh.current.setColorAt(lit, shade);
      lit += 1;
    };
    for (const vehicle of vehicles) {
      const look = looks.get(vehicle.id);
      const [side, height, front, back] = lamps[look.model];
      const isBraking = vehicle.speed < STANDING || look.usual - vehicle.speed > BRAKING;
      place(vehicle);
      for (const x of [-side, side]) {
        if (dark) lamp(x, height, front, HEADLIGHT);
        if (isBraking) lamp(x, height, -back, BRAKE_LIGHT);
        else if (dark) lamp(x, height, -back, TAIL_LIGHT);
      }
      if (dark && beams < MAX_PER_MODEL) {
        beamMesh.current.setMatrixAt(
          beams,
          matrix.multiplyMatrices(placer.matrix, local.makeTranslation(0, 0.05, front + 5)),
        );
        beams += 1;
      }
    }
    finish(lampMesh.current, lit);
    finish(beamMesh.current, beams);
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
      <instancedMesh ref={lampMesh} args={[lampShape, lampMaterial, MAX_LAMPS]} count={0} frustumCulled={false} />
      <instancedMesh
        ref={beamMesh}
        args={[beamShape, materials.headlightPool, MAX_PER_MODEL]}
        count={0}
        frustumCulled={false}
      />
      <AmbulanceLights playback={playback} />
    </>
  );
}

function place({ x, z, angle, size }) {
  placer.position.set(x, 0.02, z);
  placer.rotation.set(0, angle, 0);
  placer.scale.setScalar(Math.max(0.001, size));
  placer.updateMatrix();
}

function finish(mesh, count) {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
      <mesh ref={red} position={[-0.7, 3.02, 0.6]}>
        <boxGeometry args={[1, 0.6, 0.8]} />
        <meshBasicMaterial color="#ff1744" toneMapped={false} />
      </mesh>
      <mesh ref={blue} position={[0.7, 3.02, 0.6]}>
        <boxGeometry args={[1, 0.6, 0.8]} />
        <meshBasicMaterial color="#2979ff" toneMapped={false} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.22}>
        <ringGeometry args={[0.82, 1, 40]} />
        <meshBasicMaterial color="#ff1744" transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}
