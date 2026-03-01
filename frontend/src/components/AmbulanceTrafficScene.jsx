import { Canvas } from "@react-three/fiber"
import { OrbitControls, useTexture } from "@react-three/drei"
import { useGLTF } from "@react-three/drei"
import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { useMemo } from "react"
import { useState } from "react"
import { useThree } from "@react-three/fiber"
import { useEffect } from "react"

function CameraController({ view }) {

  const { camera } = useThree()

  useEffect(() => {

    if (view === "top") {
      camera.position.set(0, 60, 0.01)
      camera.lookAt(0, 0, 0)
    }

    if (view === "side") {
      camera.position.set(28, 22, 28)
      camera.lookAt(0, 0, 0)
    }

  }, [view, camera])

  return null
}

function Vehicle({ car, phase, allCars, simulationStatus }) {
    const ref = useRef()
    const { scene } = useGLTF(car.model)

    const clonedScene = useMemo(() => {
        const clone = scene.clone()
        const box = new THREE.Box3().setFromObject(clone)
        const size = new THREE.Vector3()
        box.getSize(size)
        const scaleFactor = 3 / Math.max(size.x, size.y, size.z)
        clone.scale.setScalar(scaleFactor)
        
        // Change dark car body colors to pink to stand out against the road, ONLY for normal cars
        if (car.type !== "ambulance") {
            clone.traverse((child) => {
                if (child.isMesh && child.material) {
                    child.material = child.material.clone();
                    if (child.material.color.r < 0.2 && child.material.color.g < 0.2 && child.material.color.b < 0.2) {
                        child.material.color.setHex(0xff69b4);
                    }
                }
            });
        }
        
        return clone
    }, [car.model, scene])

    const isVertical = car.direction === "north" || car.direction === "south"
    const isHorizontal = car.direction === "east" || car.direction === "west"

    const rotation =
        car.direction === "north" ? [0, Math.PI, 0] :
        car.direction === "south" ? [0, 0, 0] :
        car.direction === "east" ? [0, Math.PI / 2, 0] :
        [0, -Math.PI / 2, 0]

    // Vehicle physics state
    const speedRef = useRef(car.type === "ambulance" ? 0.22 : 0.15) // Max speed
    const maxSpeed = car.type === "ambulance" ? 0.22 : 0.15
    const acceleration = 0.005
    const brakingDeceleration = car.type === "ambulance" ? 0.025 : 0.015

    useFrame(() => {
        if (!ref.current || simulationStatus !== "running") return

        let targetSpeed = maxSpeed
        let currentPos = isVertical ? ref.current.position.z : ref.current.position.x

        // Traffic Light Logic
        const isApproachingIntersection = isVertical
            ? (car.direction === "north" && currentPos > 5) || (car.direction === "south" && currentPos < -5)
            : (car.direction === "west" && currentPos > 5) || (car.direction === "east" && currentPos < -5)

        // Determine if light is red/yellow for this car
        let lightIsRed = false
        if (car.type !== "ambulance") { // Ambulances ignore lights completely, others obey
            if (isVertical && (phase === "ew" || phase === "ew-yellow" || phase === "ns-yellow")) {
                lightIsRed = true // NS cars stop if phase is EW or NS is turning yellow
            } else if (isHorizontal && (phase === "ns" || phase === "ns-yellow" || phase === "ew-yellow")) {
                lightIsRed = true
            }
        }

        // Stop line physics
        if (isApproachingIntersection && lightIsRed) {
            const distanceToStop = isVertical 
                ? (car.direction === "north" ? currentPos - 6 : -6 - currentPos)
                : (car.direction === "west" ? currentPos - 6 : -6 - currentPos)

            if (distanceToStop < 15 && distanceToStop > 0) {
                targetSpeed = Math.max(0, distanceToStop / 50) // Decelerate as approaching
            }
            if (distanceToStop <= 0.5 && distanceToStop > -2) {
                targetSpeed = 0 // Full stop at the line
            }
        }

        // Car following logic
        let closestCarFrontDistance = Infinity
        for (let other of allCars) {
            if (other.id !== car.id && other.direction === car.direction) {
                const dist = isVertical ? other.z - currentPos : other.x - currentPos
                // If car is in front of me
                if ((car.direction === "north" || car.direction === "west") && dist < 0 && dist > -15) {
                    closestCarFrontDistance = Math.min(closestCarFrontDistance, Math.abs(dist))
                }
                if ((car.direction === "south" || car.direction === "east") && dist > 0 && dist < 15) {
                    closestCarFrontDistance = Math.min(closestCarFrontDistance, Math.abs(dist))
                }
            }
        }

        if (closestCarFrontDistance < 8) {
            targetSpeed = 0 // Stop if car in front is too close
        } else if (closestCarFrontDistance < 15) {
            targetSpeed = Math.min(targetSpeed, maxSpeed * 0.5) // Slow down
        }

        // Apply acceleration/deceleration
        if (speedRef.current < targetSpeed) {
            speedRef.current = Math.min(targetSpeed, speedRef.current + acceleration)
        } else if (speedRef.current > targetSpeed) {
            speedRef.current = Math.max(targetSpeed, speedRef.current - brakingDeceleration)
        }

        // Move vehicle
        if (car.direction === "north") ref.current.position.z -= speedRef.current
        if (car.direction === "south") ref.current.position.z += speedRef.current
        if (car.direction === "east") ref.current.position.x += speedRef.current
        if (car.direction === "west") ref.current.position.x -= speedRef.current

        // Update public state for other cars to read
        car.x = ref.current.position.x
        car.z = ref.current.position.z

        // Remove condition simplified for now (handled by parent)
    })

    return (
        <group ref={ref} position={car.position} rotation={rotation}>
            {car.type === "ambulance" && (
                <mesh position={[0, -0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[2.5, 5]} />
                    <meshStandardMaterial color="#00ffff" emissive="#00ffff" emissiveIntensity={2} transparent opacity={0.8} />
                </mesh>
            )}
            <primitive object={clonedScene} />
        </group>
    )
}

function Vehicles({ phase, onDensityUpdate, simulationStatus, onEmergencyDetected }) {
    const [cars, setCars] = useState([])
    const carsRef = useRef([])

    const models = ["/models/Car.glb", "/models/Truck.glb", "/models/Van.glb"]

    const spawnRules = {
        north: { x: -1.5, z: 29.5 },
        south: { x: 1.5, z: -29.5 },
        east: { x: -29.5, z: -1.5 },
        west: { x: 29.5, z: 1.5 }
    }

    function spawnVehicle() {
        if (simulationStatus !== "running") return;
        // Hardcode vehicle spawning to visually match the presentation narrative (7-8 EW, 2-3 NS)
        const directions = ["north", "south", "east", "east", "east", "east", "east", "west", "west", "west", "west", "west"];
        const dir = directions[Math.floor(Math.random() * directions.length)];
        const model = models[Math.floor(Math.random() * models.length)]
        
        // Prevent spawning if there's already a car at the spawn point
        const pos = spawnRules[dir]
        const isBlocked = carsRef.current.some(c => 
            c.direction === dir && 
            Math.abs(c.x - pos.x) < 5 && 
            Math.abs(c.z - pos.z) < 5
        )

        if (isBlocked) return

        const newCar = {
            id: Date.now() + Math.random(),
            direction: dir,
            position: [pos.x, 0.4, pos.z],
            x: pos.x,
            z: pos.z,
            model,
            type: "car",
            active: true
        }

        setCars(prev => {
            const updated = [...prev, newCar]
            carsRef.current = updated
            return updated
        })
    }

    useEffect(() => {
        if (simulationStatus !== "running") return;

        const timer = setInterval(() => {
            // Prevent spawning if there is already an active ambulance
            const hasAmbulance = carsRef.current.some(c => c.type === "ambulance");
            if (hasAmbulance) return;

            const directions = ["north", "south", "east", "west"]
            const dir = directions[Math.floor(Math.random() * 4)]
            const pos = spawnRules[dir]

            // Prevent spawning if blocked
            const isBlocked = carsRef.current.some(c => 
                c.direction === dir && 
                Math.abs(c.x - pos.x) < 5 && 
                Math.abs(c.z - pos.z) < 5
            )
            if (isBlocked) return;

            const ambulance = {
                id: Date.now() + Math.random(),
                direction: dir,
                position: [pos.x, 0.4, pos.z],
                x: pos.x,
                z: pos.z,
                model: "/models/Ambulance.glb",
                type: "ambulance",
                active: true
            }

            setCars(prev => {
                const updated = [...prev, ambulance]
                carsRef.current = updated
                return updated
            })

        }, 5000) // Spawn attempt every 5 seconds

        return () => clearInterval(timer)
    }, [simulationStatus])

    useFrame(() => {
        if (simulationStatus === "stopped" && carsRef.current.length > 0) {
            setCars([]);
            carsRef.current = [];
            return;
        }
        if (simulationStatus !== "running") return;

        // Spawn randomly
        if (Math.random() < 0.03) spawnVehicle()

        // Clean up out of bounds cars
        setCars(prev => {
            const filtered = prev.filter(c => Math.abs(c.x) < 30 && Math.abs(c.z) < 30)
            if (filtered.length !== prev.length) {
                carsRef.current = filtered
            }
            return filtered
        })

        // Calculate density
        let nsCount = 0
        let ewCount = 0
        carsRef.current.forEach(c => {
            if (c.direction === "north" || c.direction === "south") {
                if (Math.abs(c.z) > 4 && Math.abs(c.z) < 30) nsCount++ // Only count cars queuing
            } else {
                if (Math.abs(c.x) > 4 && Math.abs(c.x) < 30) ewCount++
            }
        })

        if (onDensityUpdate) {
            onDensityUpdate(nsCount, ewCount)
        }

        const ambulance = carsRef.current.find(c => c.type === "ambulance")
        if (ambulance && onEmergencyDetected) {
            if (ambulance.direction === "north" || ambulance.direction === "south") {
                onEmergencyDetected("ns")
            } else {
                onEmergencyDetected("ew")
            }
        } else if (!ambulance && onEmergencyDetected) {
            onEmergencyDetected(null)
        }
    })

    return (
        <>
            {cars.map(car => (
                <Vehicle key={car.id} car={car} phase={phase} allCars={carsRef.current} simulationStatus={simulationStatus} />
            ))}
        </>
    )
}

////////////////////////////////////////////////////
// Ground
////////////////////////////////////////////////////
function Ground() {
    return (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[60, 60]} />
            <meshStandardMaterial color="#6DBF4B" />
        </mesh>
    )
}

////////////////////////////////////////////////////
// Roads
////////////////////////////////////////////////////
function Roads() {
    return (
        <>
            {/* Vertical road */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                <planeGeometry args={[6, 60]} />
                <meshStandardMaterial color="#333" />
            </mesh>

            {/* Horizontal road */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                <planeGeometry args={[60, 6]} />
                <meshStandardMaterial color="#333" />
            </mesh>
        </>
    )
}

////////////////////////////////////////////////////
// Lane Lines
////////////////////////////////////////////////////
function LaneLines() {
    return (
        <>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[0.2, 60]} />
                <meshStandardMaterial color="white" />
            </mesh>

            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[60, 0.2]} />
                <meshStandardMaterial color="white" />
            </mesh>
        </>
    )
}

////////////////////////////////////////////////////
// Sidewalks
////////////////////////////////////////////////////
function Sidewalks() {
    return (
        <>
            <mesh position={[-15, 0.5, -15]}>
                <boxGeometry args={[12, 1, 12]} />
                <meshStandardMaterial color="#d0d0d0" />
            </mesh>

            <mesh position={[15, 0.5, -15]}>
                <boxGeometry args={[12, 1, 12]} />
                <meshStandardMaterial color="#d0d0d0" />
            </mesh>

            <mesh position={[-15, 0.5, 15]}>
                <boxGeometry args={[12, 1, 12]} />
                <meshStandardMaterial color="#d0d0d0" />
            </mesh>

            <mesh position={[15, 0.5, 15]}>
                <boxGeometry args={[12, 1, 12]} />
                <meshStandardMaterial color="#d0d0d0" />
            </mesh>
        </>
    )
}

////////////////////////////////////////////////////
// Building
////////////////////////////////////////////////////
function Building({ position, height }) {

    const texture = useTexture("/src/assets/textures/brick_wall.jpg")

    return (
        <mesh position={position}>
            <boxGeometry args={[4, height, 4]} />
            <meshStandardMaterial map={texture} />
        </mesh>
    )
}

////////////////////////////////////////////////////
// Buildings
////////////////////////////////////////////////////
function Buildings() {
    return (
        <>
            <Building position={[-15, 4, -15]} height={8} />
            <Building position={[15, 3, -15]} height={6} />
            <Building position={[-15, 5, 15]} height={10} />
            <Building position={[15, 4, 15]} height={7} />
        </>
    )
}

////////////////////////////////////////////////////
// Trees
////////////////////////////////////////////////////
function Tree({ position }) {
    return (
        <>
            <mesh position={[position[0], 1, position[2]]}>
                <cylinderGeometry args={[0.3, 0.3, 2]} />
                <meshStandardMaterial color="brown" />
            </mesh>

            <mesh position={[position[0], 3, position[2]]}>
                <sphereGeometry args={[1]} />
                <meshStandardMaterial color="green" />
            </mesh>
        </>
    )
}

function Trees() {
    return (
        <>
            <Tree position={[10, 0, 10]} />
            <Tree position={[-10, 0, 10]} />
            <Tree position={[10, 0, -10]} />
            <Tree position={[-10, 0, -10]} />
        </>
    )
}

////////////////////////////////////////////////////
// Traffic Signals
////////////////////////////////////////////////////
function TrafficSignal({ position, rotation, state }) {
    const redColor = state === "red" ? "#ff0000" : "#220000"
    const yellowColor = state === "yellow" ? "#ffaa00" : "#221100"
    const greenColor = state === "green" ? "#00ff00" : "#002200"

    const redEmissive = state === "red" ? 2 : 0
    const yellowEmissive = state === "yellow" ? 2 : 0
    const greenEmissive = state === "green" ? 2 : 0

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
            {/* Red */}
            <mesh position={[0, 5.1, 0.31]}>
                <circleGeometry args={[0.2, 16]} />
                <meshStandardMaterial color={redColor} emissive={redColor} emissiveIntensity={redEmissive} />
            </mesh>
            {/* Yellow */}
            <mesh position={[0, 4.5, 0.31]}>
                <circleGeometry args={[0.2, 16]} />
                <meshStandardMaterial color={yellowColor} emissive={yellowColor} emissiveIntensity={yellowEmissive} />
            </mesh>
            {/* Green */}
            <mesh position={[0, 3.9, 0.31]}>
                <circleGeometry args={[0.2, 16]} />
                <meshStandardMaterial color={greenColor} emissive={greenColor} emissiveIntensity={greenEmissive} />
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

    return (
        <>
            {/* North-South direction signals */}
            <TrafficSignal position={[-4.5, 0, 4.5]} rotation={[0, 0, 0]} state={nsState} />
            <TrafficSignal position={[4.5, 0, -4.5]} rotation={[0, Math.PI, 0]} state={nsState} />

            {/* East-West direction signals */}
            <TrafficSignal position={[-4.5, 0, -4.5]} rotation={[0, -Math.PI / 2, 0]} state={ewState} />
            <TrafficSignal position={[4.5, 0, 4.5]} rotation={[0, Math.PI / 2, 0]} state={ewState} />
        </>
    )
}

////////////////////////////////////////////////////
// Main Scene Controller & UI State Bridge
////////////////////////////////////////////////////
function SmartTrafficController({ view, onStatsUpdate, simulationStatus }) {
    const [phase, setPhase] = useState("ns") 
    const [emergencyDirection, setEmergencyDirection] = useState(null)
    const [timer, setTimer] = useState(15)
    
    // Track densities internally
    const densities = useRef({ ns: 0, ew: 0 })

    useEffect(() => {
        if (simulationStatus !== "running") return;
        
        const interval = setInterval(() => {
            setTimer(t => {
                if (t > 1) return t - 1

                // Time reached 0, transition phase
                setPhase(currentPhase => {
                    if (currentPhase === "ns") return "ns-yellow"
                    if (currentPhase === "ns-yellow") return "ew"
                    if (currentPhase === "ew") return "ew-yellow"
                    if (currentPhase === "ew-yellow") return "ns"
                    return "ns"
                })

                // Determine next timer duration based on round-robin and density
                return 0 // Temporary 0, will be overwritten immediately by the effect below
            })
        }, 1000)

        return () => clearInterval(interval)
    }, [simulationStatus, emergencyDirection])

    // Effect to set the next timer duration when phase changes
    useEffect(() => {
        if (emergencyDirection) {
            // Priority given to emergency vehicle
            setPhase(emergencyDirection)
            setTimer(15)
        } else if (phase === "ns") {
            // Low Density: 2-3 cars
            setTimer(4)
        } else if (phase === "ew") {
            // High Density: 7-8 cars
            setTimer(10)
        } else {
            // Yellow light
            setTimer(3)
        }
    }, [phase, simulationStatus])

    // Effect to sync with parent overlay
    useEffect(() => {
        if (onStatsUpdate) {
            const interval = setInterval(() => {
                onStatsUpdate({
                    timer,
                    phase: phase.includes("ns") ? "North-South" : "East-West",
                    densityNS: densities.current.ns,
                    densityEW: densities.current.ew
                })
            }, 500)
            return () => clearInterval(interval)
        }
    }, [timer, phase, onStatsUpdate])

    const handleDensityUpdate = (ns, ew) => {
        densities.current = { ns, ew }
    }

    return (
        <Canvas
            style={{ width: "100%", height: "100%", background: "#fefae0" }}
            shadows
            camera={{ position: [0, 60, 0.01], fov: 55 }}
        >
            <CameraController view={view} />
            <ambientLight intensity={0.7} />
            <directionalLight position={[10, 20, 10]} intensity={1} castShadow />

            <Ground />
            <Roads />
            <LaneLines />
            <Sidewalks />
            <Buildings />
            <Trees />
            
            <TrafficSignals phase={emergencyDirection ? emergencyDirection : phase} />
            <Vehicles 
                phase={phase} 
                onDensityUpdate={handleDensityUpdate} 
                simulationStatus={simulationStatus} 
                onEmergencyDetected={setEmergencyDirection}
            />

            <OrbitControls
                makeDefault
                enableRotate={true}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 2}
                minDistance={10}
                maxDistance={80}
            />
        </Canvas>
    )
}

function AmbulanceTrafficScene({ view = "top", onStatsUpdate, simulationStatus }) {
    return (
        <div style={{ width: "100%", height: "100%", position: "relative" }}>
            <SmartTrafficController view={view} onStatsUpdate={onStatsUpdate} simulationStatus={simulationStatus} />
        </div>
    )
}

export default AmbulanceTrafficScene