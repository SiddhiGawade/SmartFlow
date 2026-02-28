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

function Vehicle({ position, direction, model }) {

    const ref = useRef()
    const { scene } = useGLTF(model)

    // clone model
    const clonedScene = useMemo(() => {
        const clone = scene.clone()

        // calculate bounding box
        const box = new THREE.Box3().setFromObject(clone)
        const size = new THREE.Vector3()
        box.getSize(size)

        // normalize size
        const maxDim = Math.max(size.x, size.y, size.z)
        const scaleFactor = 3 / maxDim   // 2 units wide vehicle

        clone.scale.setScalar(scaleFactor)

        return clone
    }, [scene])

    const speed = 0.1

    const rotation =
        direction === "north" ? [0, Math.PI, 0] :
            direction === "south" ? [0, 0, 0] :
                direction === "east" ? [0, Math.PI / 2, 0] :
                    [0, -Math.PI / 2, 0]

    useFrame(() => {

        if (!ref.current) return

        if (direction === "north") {
            ref.current.position.z -= speed
            if (ref.current.position.z < -30) ref.current.visible = false
        }

        if (direction === "south") {
            ref.current.position.z += speed
            if (ref.current.position.z > 30) ref.current.visible = false
        }

        if (direction === "east") {
            ref.current.position.x += speed
            if (ref.current.position.x > 30) ref.current.visible = false
        }

        if (direction === "west") {
            ref.current.position.x -= speed
            if (ref.current.position.x < -30) ref.current.visible = false
        }

    })

    return (
        <group
            ref={ref}
            position={position}
            rotation={rotation}
        >
            <primitive object={clonedScene} />
        </group>
    )
}


function Vehicles() {

    const [cars, setCars] = useState([])

    const models = [
        "/models/Car.glb",
        "/models/Truck.glb",
        "/models/Van.glb"
    ]

    function spawnVehicle() {

        const directions = ["north", "south", "east", "west"]
        const dir = directions[Math.floor(Math.random() * 4)]

        const model = models[Math.floor(Math.random() * models.length)]

        let position

        const laneLeft = -1.5
        const laneRight = 1.5
        const edge = 30
        const y = 0.4

        if (dir === "north") position = [laneRight, y, edge]
        if (dir === "south") position = [laneLeft, y, -edge]

        if (dir === "east") position = [-edge, y, laneLeft]
        if (dir === "west") position = [edge, y, laneRight]

        setCars(prev => [
            ...prev,
            {
                id: Date.now() + Math.random(),
                direction: dir,
                position,
                model
            }
        ])

    }

    useFrame(() => {
        if (Math.random() < 0.02) spawnVehicle()
    })

    return (
        <>
            {cars.map(car => (
                <Vehicle
                    key={car.id}
                    position={car.position}
                    direction={car.direction}
                    model={car.model}
                />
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
// Main Scene
////////////////////////////////////////////////////
function TrafficScene() {
    const [view, setView] = useState("top")

    return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>

      {/* VIEW BUTTONS */}
    <div
    style={{
        position: "absolute",
        top: 80,
        left: 80,
        zIndex: 10,
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        background: "rgba(255,255,255,0.9)",
        padding: "14px",
        borderRadius: "14px",
        boxShadow: "0 8px 25px rgba(0,0,0,0.25)",
        backdropFilter: "blur(6px)"

    }}
>

  <button
    onClick={() => setView("top")}
    style={{
      padding: "10px 18px",
      border: "none",
      borderRadius: "8px",
      fontWeight: "600",
      fontSize: "14px",
      cursor: "pointer",
      background: view === "top" ? "#2563eb" : "#e5e7eb",
      color: view === "top" ? "white" : "#222",
      transition: "all 0.2s",
    }}
  >
    Top View
  </button>

  <button
    onClick={() => setView("side")}
    style={{
      padding: "10px 18px",
      border: "none",
      borderRadius: "8px",
      fontWeight: "600",
      fontSize: "14px",
      cursor: "pointer",
      background: view === "side" ? "#16a34a" : "#e5e7eb",
      color: view === "side" ? "white" : "#222",
      transition: "all 0.2s"
    }}
  >
    Side View
  </button>

</div>

        <Canvas
            style={{ width: "100%", height: "100%", background: "#fefae0" }}
            shadows
            camera={{ position: [0, 60, 0.01], fov: 55 }}
            >

            <CameraController view={view} />

            <ambientLight intensity={0.7} />

            <directionalLight
                position={[10, 20, 10]}
                intensity={1}
                castShadow
            />

            <Ground />
            <Roads />
            <LaneLines />
            <Sidewalks />
            <Buildings />
            <Trees />
            <Vehicles />

            <OrbitControls
                enableRotate={true}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 2}
                minDistance={10}
                maxDistance={80}
            />

        </Canvas>
        </div>
    )
}

export default TrafficScene