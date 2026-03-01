import React, { useState, useRef, useMemo, useEffect } from 'react';
import './Stage2.css';
import LeftSidebar from '../components/LeftSidebar';
import RightSidebar from '../components/RightSidebar';
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";

//////////////////////////////////////////////////
// Building
//////////////////////////////////////////////////
function Building({ position, height }) {
    const texture = useTexture("/src/assets/textures/brick_wall.jpg")
    return (
        <mesh position={position}>
            <boxGeometry args={[8, height, 8]} />
            <meshStandardMaterial map={texture} />
        </mesh>
    )
}

function Buildings() {
  return (
    <>
      <Building position={[-60, 5, -30]} height={10} />
      <Building position={[60, 6, -40]} height={12} />
      <Building position={[-70, 7, 30]} height={14} />
      <Building position={[70, 5, 40]} height={10} />
    </>
  )
}

//////////////////////////////////////////////////
// Ground & City Blocks
//////////////////////////////////////////////////
function Ground() {
  return (
    <group>
      {/* Reduced Grass Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[160, 100]} />
        <meshStandardMaterial color="#6DBF4B" />
      </mesh>
      
      {/* City blocks (Concrete areas) to reduce the green visually */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.01, -30]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#a0a0a0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, 0.01, -40]}>
        <planeGeometry args={[40, 30]} />
        <meshStandardMaterial color="#a0a0a0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-60, 0.01, 30]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#a0a0a0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, 0.01, 30]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#a0a0a0" />
      </mesh>
    </group>
  )
}

//////////////////////////////////////////////////
// Main Highway & Sidewalks
//////////////////////////////////////////////////
function Highway() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
      <planeGeometry args={[200, 26]} />
      <meshStandardMaterial color="#333" />
    </mesh>
  )
}

function CrossRoad({ x }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 0]}>
      <planeGeometry args={[15, 200]} />
      <meshStandardMaterial color="#333" />
    </mesh>
  )
}

function Sidewalks() {
  const crossings = [-50, 50];
  const offset = 14;
  return (
    <>
      {crossings.map((x, i) => (
        <group key={i}>
          <mesh position={[x - offset, 0.5, -20]}><boxGeometry args={[10, 1, 10]} /><meshStandardMaterial color="#d0d0d0" /></mesh>
          <mesh position={[x + offset, 0.5, -20]}><boxGeometry args={[10, 1, 10]} /><meshStandardMaterial color="#d0d0d0" /></mesh>
          <mesh position={[x - offset, 0.5, 20]}><boxGeometry args={[10, 1, 10]} /><meshStandardMaterial color="#d0d0d0" /></mesh>
          <mesh position={[x + offset, 0.5, 20]}><boxGeometry args={[10, 1, 10]} /><meshStandardMaterial color="#d0d0d0" /></mesh>
        </group>
      ))}
    </>
  )
}

//////////////////////////////////////////////////
// Trees
//////////////////////////////////////////////////
function Tree({ position }) {
    return (
        <>
            <mesh position={[position[0], 1, position[2]]}>
                <cylinderGeometry args={[0.3, 0.3, 2]} />
                <meshStandardMaterial color="brown" />
            </mesh>
            <mesh position={[position[0], 3, position[2]]}>
                <sphereGeometry args={[1.5]} />
                <meshStandardMaterial color="green" />
            </mesh>
        </>
    )
}

function Trees() {
    return (
        <>
            <Tree position={[-30, 0, -20]} />
            <Tree position={[-10, 0, 15]} />
            <Tree position={[10, 0, -25]} />
            <Tree position={[30, 0, 18]} />
            <Tree position={[-70, 0, 20]} />
            <Tree position={[80, 0, -15]} />
        </>
    )
}

//////////////////////////////////////////////////
// Traffic Signals
//////////////////////////////////////////////////
function TrafficSignal({ position, rotation, state }) {
    const redColor = state === "red" ? "#ff0000" : "#220000"
    const yellowColor = state === "yellow" ? "#ffaa00" : "#221100"
    const greenColor = state === "green" ? "#00ff00" : "#002200"

    return (
        <group position={position} rotation={rotation}>
            {/* Pole */}
            <mesh position={[0, 2, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 4]} />
                <meshStandardMaterial color="#555" />
            </mesh>
            {/* Signal Box */}
            <mesh position={[0, 4.5, 0]}>
                <boxGeometry args={[0.6, 2, 0.6]} />
                <meshStandardMaterial color="#222" />
            </mesh>
            {/* Lights */}
            <mesh position={[0, 5.1, 0.31]}>
              <circleGeometry args={[0.2, 16]} />
              <meshStandardMaterial color={redColor} emissive={redColor} emissiveIntensity={state === "red" ? 2 : 0} />
            </mesh>
            <mesh position={[0, 4.5, 0.31]}>
              <circleGeometry args={[0.2, 16]} />
              <meshStandardMaterial color={yellowColor} emissive={yellowColor} emissiveIntensity={state === "yellow" ? 2 : 0} />
            </mesh>
            <mesh position={[0, 3.9, 0.31]}>
              <circleGeometry args={[0.2, 16]} />
              <meshStandardMaterial color={greenColor} emissive={greenColor} emissiveIntensity={state === "green" ? 2 : 0} />
            </mesh>
            
            {/* Point lights for glow effect */}
            {state === "red" && <pointLight position={[0, 5.1, 0.5]} color="#ff0000" intensity={20} distance={15} decay={2} />}
            {state === "yellow" && <pointLight position={[0, 4.5, 0.5]} color="#ffaa00" intensity={20} distance={15} decay={2} />}
            {state === "green" && <pointLight position={[0, 3.9, 0.5]} color="#00ff00" intensity={20} distance={15} decay={2} />}
        </group>
    )
}

function TrafficSignals({ phase }) {
    const nsState = phase === "ns" ? "green" : (phase === "ns-yellow" ? "yellow" : "red")
    const ewState = phase === "ew" ? "green" : (phase === "ew-yellow" ? "yellow" : "red")
    const crossings = [-50, 50];

    return (
        <>
            {crossings.map((x, i) => (
                <group key={i}>
                    {/* Highway direction signals (East-West) */}
                    <TrafficSignal position={[x - 9, 0, -14]} rotation={[0, -Math.PI / 2, 0]} state={ewState} />
                    <TrafficSignal position={[x + 9, 0, 14]} rotation={[0, Math.PI / 2, 0]} state={ewState} />
                    {/* Service Road signals (North-South) */}
                    <TrafficSignal position={[x - 9, 0, 14]} rotation={[0, Math.PI, 0]} state={nsState} />
                    <TrafficSignal position={[x + 9, 0, -14]} rotation={[0, 0, 0]} state={nsState} />
                </group>
            ))}
        </>
    )
}

//////////////////////////////////////////////////
// Lane Markings
//////////////////////////////////////////////////
function HighwayLines() {
  const crossings = [-50, 50]
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <planeGeometry args={[200, 0.2]} />
        <meshStandardMaterial color="white" />
      </mesh>
      {crossings.map((x, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.05, 0]}>
          <planeGeometry args={[0.2, 200]} />
          <meshStandardMaterial color="white" />
        </mesh>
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

function Vehicle({ path, speed, model, offsetDist, simulationStatus }) {
  const ref = useRef()
  const { scene } = useGLTF(model)
  const pathLength = useMemo(() => path.getLength(), [path])
  const currentDist = useRef(offsetDist)

  const clonedScene = useMemo(() => {
    const clone = scene.clone()
    clone.traverse((child) => {
        if (child.isMesh && child.material) {
            child.material = child.material.clone();
            if (child.material.color.r < 0.2 && child.material.color.g < 0.2 && child.material.color.b < 0.2) {
                child.material.color.setHex(0xff69b4); // Pink for dark cars
            }
        }
    });
    return clone
  }, [scene])

  useFrame((state, delta) => {
    if (simulationStatus === "stopped") {
      if (ref.current.visible) ref.current.visible = false;
      currentDist.current = offsetDist;
      return;
    }

    if (simulationStatus === "running") {
      currentDist.current += speed * delta
    }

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
      {/* Set rotation to [0, Math.PI, 0] so models face forward along the path direction */}
      <group scale={0.06} rotation={[0, Math.PI, 0]}>
        <primitive object={clonedScene} />
      </group>
    </group>
  )
}

function TrafficSystem({ phase, simulationStatus, onDensityUpdate }) {
  const paths = useMemo(() => {
    return [
      // 0: H1 Straight (+X) - Highway Eastbound
      createCurvePath([{ type: 'line', start: [-120, 0.4, 6.5], end: [120, 0.4, 6.5] }]),
      // 1: H2 Straight (-X) - Highway Westbound
      createCurvePath([{ type: 'line', start: [120, 0.4, -6.5], end: [-120, 0.4, -6.5] }]),
      
      // 2: C1 to H1 Merge (from top C1, turning right/East onto Highway)
      createCurvePath([
        { type: 'line', start: [-56.5, 0.4, -120], end: [-56.5, 0.4, -20] },
        { type: 'quad', start: [-56.5, 0.4, -20], ctrl: [-56.5, 0.4, 6.5], end: [-43.5, 0.4, 6.5] },
        { type: 'line', start: [-43.5, 0.4, 6.5], end: [120, 0.4, 6.5] }
      ]),
      // 3: C2 to H2 Merge (from bottom C2, turning left/West onto Highway)
      createCurvePath([
        { type: 'line', start: [56.5, 0.4, 120], end: [56.5, 0.4, 20] },
        { type: 'quad', start: [56.5, 0.4, 20], ctrl: [56.5, 0.4, -6.5], end: [43.5, 0.4, -6.5] },
        { type: 'line', start: [43.5, 0.4, -6.5], end: [-120, 0.4, -6.5] }
      ]),
      
      // 4: H1 to C2 Exit (Highway Eastbound, turning right/South into C2)
      createCurvePath([
        { type: 'line', start: [-120, 0.4, 6.5], end: [37, 0.4, 6.5] },
        { type: 'quad', start: [37, 0.4, 6.5], ctrl: [43.5, 0.4, 6.5], end: [43.5, 0.4, 20] },
        { type: 'line', start: [43.5, 0.4, 20], end: [43.5, 0.4, 120] }
      ]),
      // 5: H2 to C1 Exit (Highway Westbound, turning right/North into C1)
      createCurvePath([
        { type: 'line', start: [120, 0.4, -6.5], end: [-37, 0.4, -6.5] },
        { type: 'quad', start: [-37, 0.4, -6.5], ctrl: [-43.5, 0.4, -6.5], end: [-43.5, 0.4, -20] },
        { type: 'line', start: [-43.5, 0.4, -20], end: [-43.5, 0.4, -120] }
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
    // Heavy weighting towards highway straight paths (0 and 1) due to priority
    const pathWeights = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 3, 4, 5];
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

  useEffect(() => {
    // Generate mock densities based on phase and time
    const interval = setInterval(() => {
      onDensityUpdate(
        Math.floor(Math.random() * 3) + 1, // NS (Service Roads) Density
        Math.floor(Math.random() * 8) + 5  // EW (Highway) Density
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [onDensityUpdate]);

  return (
    <group>
      {vehicles.map((v) => (
        <Vehicle 
          key={v.id} 
          path={paths[v.pathIndex]} 
          speed={v.speed} 
          model={v.model} 
          offsetDist={v.offsetDist} 
          simulationStatus={simulationStatus}
        />
      ))}
    </group>
  );
}

export default function Stage2() {
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [simulationStatus, setSimulationStatus] = useState("stopped");
  const [view, setView] = useState("top");
  
  const [phase, setPhase] = useState("ew");
  const [timer, setTimer] = useState(15);
  const [densities, setDensities] = useState({ ns: 0, ew: 0 });

  // Traffic Signal Timer Logic with Priority for Highway (ew)
  useEffect(() => {
    if (simulationStatus !== "running") return;
    
    const interval = setInterval(() => {
        setTimer(t => {
            if (t > 1) return t - 1

            // Time reached 0, transition phase
            setPhase(currentPhase => {
                if (currentPhase === "ew") return "ew-yellow"
                if (currentPhase === "ew-yellow") return "ns"
                if (currentPhase === "ns") return "ns-yellow"
                if (currentPhase === "ns-yellow") return "ew"
                return "ew"
            })
            return 0 // will be overwritten immediately by the effect below
        })
    }, 1000)

    return () => clearInterval(interval)
  }, [simulationStatus])

  // Effect to set the next timer duration when phase changes
  useEffect(() => {
    if (phase === "ew") {
        setTimer(15) // Highway gets high priority (longer green)
    } else if (phase === "ns") {
        setTimer(4)  // Service Roads get shorter green
    } else {
        setTimer(3)  // Yellow lights
    }
  }, [phase, simulationStatus])

  const trafficStats = {
    timer,
    phase: phase.includes("ew") ? "Highway" : "Service Roads",
    densityNS: densities.ns,
    densityEW: densities.ew
  }

  return (
    <div className="stage2-container">
      <LeftSidebar 
        isOpen={leftSidebarOpen} 
        toggleSidebar={() => setLeftSidebarOpen(!leftSidebarOpen)} 
        activePage="stage2" 
      />

      <div className="content-area">
        <div style={{ position: 'absolute', top: '20px', left: '40px', zIndex: 10, pointerEvents: 'none' }}>
           <h1 style={{ margin: '0 0 5px 0', fontSize: '1.6rem', color: '#4ade80', letterSpacing: '1px' }}>Solution Stage 2</h1>
           <p className="subtitle" style={{ color: '#888', fontSize: '0.85rem', marginBottom: '15px' }}>Highway Priority & Service Roads</p>
        </div>

        {/* 3D View container */}
        <div style={{ flex: 1, width: "100%", position: "relative" }}>
          <Canvas style={{ background: '#fefae0', width: '100%', height: '100%' }} camera={{ position: view === "top" ? [0, 80, 80] : [60, 40, 60], fov: 50 }} shadows>
            <ambientLight intensity={0.7} />
            <directionalLight position={[10, 30, 20]} intensity={1} castShadow />
            
            <Ground />
            
            <group rotation={[0, 0, 0]}>
              <Highway />
              <CrossRoad x={-50} />
              <CrossRoad x={50} />
              <HighwayLines />
              <TrafficSignals phase={phase} />
              <TrafficSystem 
                phase={phase} 
                simulationStatus={simulationStatus} 
                onDensityUpdate={(ns, ew) => setDensities({ ns, ew })}
              />
            </group>

            <Sidewalks />
            <Trees />
            <Buildings />
            <OrbitControls maxPolarAngle={Math.PI / 2} minDistance={40} maxDistance={200} />
          </Canvas>
        </div>
      </div>

      <RightSidebar 
        isOpen={rightSidebarOpen}
        toggleSidebar={() => setRightSidebarOpen(!rightSidebarOpen)}
        trafficStats={trafficStats}
        view={view}
        setView={setView}
        title="Stage 2 Control"
        simulationStatus={simulationStatus}
        setSimulationStatus={setSimulationStatus}
      />
    </div>
  );
}

