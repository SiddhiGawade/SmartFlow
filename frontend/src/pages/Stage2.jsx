import { Canvas, useFrame } from "@react-three/fiber"
import { OrbitControls } from "@react-three/drei"
import { useState, useRef, useMemo } from "react"
import * as THREE from "three"
import { useGLTF, Clone } from "@react-three/drei"
function Building({ position, height }) {

  return (
    <mesh position={position}>

      <boxGeometry args={[8, height, 8]} />

      <meshStandardMaterial color="#b58a5a" />

    </mesh>
  )
}

function Buildings() {

  return (
    <>

      <Building position={[-60, 5, -60]} height={10} />
      <Building position={[60, 6, -70]} height={12} />
      <Building position={[-70, 7, 60]} height={14} />
      <Building position={[70, 5, 70]} height={10} />

    </>
  )

}
//////////////////////////////////////////////////
// Ground
//////////////////////////////////////////////////
function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial color="#2f6b2f" />
    </mesh>
  )
}

//////////////////////////////////////////////////
// Main Highway
//////////////////////////////////////////////////
function Highway() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
      <planeGeometry args={[200, 26]} />
      <meshStandardMaterial color="#2f2f2f" />
    </mesh>
  )
}

//////////////////////////////////////////////////
// Crossing Roads
//////////////////////////////////////////////////
function CrossRoad({ x }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.02, 0]}>
      <planeGeometry args={[15, 200]} />
      <meshStandardMaterial color="#3a3a3a" />
    </mesh>
  )
}

//////////////////////////////////////////////////
// Lane Markings
//////////////////////////////////////////////////
function HighwayLines() {

  const crossings = [-50, 50]

  return (
    <>
      {/* center divider */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[200, 0.2]} />
        <meshStandardMaterial color="white" />
      </mesh>



      {/* crossing road lane lines */}
      {crossings.map((x, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.04, 0]}>
          <planeGeometry args={[0.2, 200]} />
          <meshStandardMaterial color="white" />
        </mesh>
      ))}
    </>
  )
}

//////////////////////////////////////////////////
// Crossings Generator
//////////////////////////////////////////////////
function Crossings() {

  const positions = [-50, 50]

  return (
    <>
      {positions.map((x, i) => (
        <CrossRoad key={i} x={x} />
      ))}
    </>
  )
}

//////////////////////////////////////////////////
// Traffic System
//////////////////////////////////////////////////
function createCurvePath(segments) {
  const path = new THREE.CurvePath();
  segments.forEach(seg => {
    if (seg.type === 'line') {
      path.add(new THREE.LineCurve3(new THREE.Vector3(...seg.start), new THREE.Vector3(...seg.end)));
    } else if (seg.type === 'quad') {
      path.add(new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...seg.start),
        new THREE.Vector3(...seg.ctrl),
        new THREE.Vector3(...seg.end)
      ));
    }
  });
  return path;
}

function Vehicle({ path, speed, model, offsetDist }) {
  const ref = useRef()
  const { scene } = useGLTF(model)
  const pathLength = useMemo(() => path.getLength(), [path])
  const currentDist = useRef(offsetDist)

  useFrame((state, delta) => {
    currentDist.current += speed * delta

    if (currentDist.current > pathLength + 5) {
      currentDist.current = -Math.random() * 80 - 10;
    }

    if (currentDist.current < 0) {
      if (ref.current.visible) ref.current.visible = false;
      return;
    }

    if (!ref.current.visible) ref.current.visible = true;

    let u = currentDist.current / pathLength;
    if (u > 1) u = 1;

    const pos = path.getPointAt(u);
    ref.current.position.copy(pos);

    if (u < 0.99) {
      const p2 = path.getPointAt(u + 0.01);
      ref.current.lookAt(p2);
    } else {
      const p0 = path.getPointAt(0.99);
      const p1 = path.getPointAt(1);
      const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
      ref.current.lookAt(pos.clone().add(dir));
    }
  })

  return (
    <group ref={ref} visible={false}>
      {/* Many 3D models default to facing X instead of Z, apply corrective rotation */}
      <group scale={0.06} rotation={[0, Math.PI / 2, 0]}>
        <Clone object={scene} />
      </group>
    </group>
  )
}

function TrafficSystem() {
  const car = useGLTF("/models/Car.glb")
  const truck = useGLTF("/models/Truck.glb")
  const van = useGLTF("/models/Van.glb")
  const ambulance = useGLTF("/models/Ambulance.glb")
  const convertible = useGLTF("/models/Convertible.glb")

  const modelMap = {
    car: car.scene,
    truck: truck.scene,
    van: van.scene,
    ambulance: ambulance.scene,
    convertible: convertible.scene
  }
  const paths = useMemo(() => {
    return [
      // 0: H1 Straight (+X)
      createCurvePath([{ type: 'line', start: [-120, 0.4, 6.5], end: [120, 0.4, 6.5] }]),
      // 1: H2 Straight (-X)
      createCurvePath([{ type: 'line', start: [120, 0.4, -6.5], end: [-120, 0.4, -6.5] }]),
      // 2: C1 to H1 Merge
      createCurvePath([
        { type: 'line', start: [-46.25, 0.4, 120], end: [-46.25, 0.4, 20] },
        { type: 'quad', start: [-46.25, 0.4, 20], ctrl: [-46.25, 0.4, 6.5], end: [-32.75, 0.4, 6.5] },
        { type: 'line', start: [-32.75, 0.4, 6.5], end: [120, 0.4, 6.5] }
      ]),
      // 3: C2 to H2 Merge
      createCurvePath([
        { type: 'line', start: [46.25, 0.4, -120], end: [46.25, 0.4, -20] },
        { type: 'quad', start: [46.25, 0.4, -20], ctrl: [46.25, 0.4, -6.5], end: [32.75, 0.4, -6.5] },
        { type: 'line', start: [32.75, 0.4, -6.5], end: [-120, 0.4, -6.5] }
      ]),
      // 4: H1 to C2 Exit
      createCurvePath([
        { type: 'line', start: [-120, 0.4, 6.5], end: [32.75, 0.4, 6.5] },
        { type: 'quad', start: [32.75, 0.4, 6.5], ctrl: [46.25, 0.4, 6.5], end: [46.25, 0.4, 20] },
        { type: 'line', start: [46.25, 0.4, 20], end: [46.25, 0.4, 120] }
      ]),
      // 5: H2 to C1 Exit
      createCurvePath([
        { type: 'line', start: [120, 0.4, -6.5], end: [-32.75, 0.4, -6.5] },
        { type: 'quad', start: [-32.75, 0.4, -6.5], ctrl: [-46.25, 0.4, -6.5], end: [-46.25, 0.4, -20] },
        { type: 'line', start: [-46.25, 0.4, -20], end: [-46.25, 0.4, -120] }
      ])
    ];
  }, []);

  const vehicles = useMemo(() => {
    const v = [];
    const models = [
      "/models/Car.glb",
      "/models/Truck.glb",
      "/models/Van.glb",
      "/models/Ambulance.glb",
      "/models/Convertible.glb"
    ];
    // Heavily weight straight highway paths (0 and 1) more than crossings for denser highway traffic
    const pathWeights = [0, 0, 0, 0, 1, 1, 1, 1, 2, 3, 4, 5];
    for (let i = 0; i < 80; i++) {
      const pIdx = pathWeights[Math.floor(Math.random() * pathWeights.length)];
      v.push({
        id: i,
        pathIndex: pIdx,
        speed: 18 + Math.random() * 8, // slightly faster
        model: models[Math.floor(Math.random() * models.length)],
        offsetDist: -Math.random() * 200 // closer spawn queue
      });
    }
    return v;
  }, []);

  return (
    <group>
      {vehicles.map((v) => (
        <Vehicle key={v.id} path={paths[v.pathIndex]} speed={v.speed} model={v.model} offsetDist={v.offsetDist} />))}
    </group>
  );
}

//////////////////////////////////////////////////
// Scene
//////////////////////////////////////////////////
function Stage2() {

  return (
    <Canvas camera={{ position: [0, 80, 80], fov: 50 }} shadows>

      <ambientLight intensity={0.7} />

      <directionalLight
        position={[10, 30, 20]}
        intensity={1}
      />

      <Ground />
      {/* ROTATED ROAD SYSTEM */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <Highway />
        <Crossings />
        <HighwayLines />
        <TrafficSystem />
        {/* ROTATED ROAD SYSTEM */}
      </group>

      <Buildings />


      <OrbitControls
        maxPolarAngle={Math.PI / 2}
        minDistance={40}
        maxDistance={200}
      />

    </Canvas>
  )
}
useGLTF.preload("/models/Car.glb")
useGLTF.preload("/models/Truck.glb")
useGLTF.preload("/models/Van.glb")
useGLTF.preload("/models/Ambulance.glb")
useGLTF.preload("/models/Convertible.glb")

export default Stage2