import { useGLTF } from "@react-three/drei"

function VehicleModel({ modelPath, position, rotation, scale = 1 }) {

  const { scene } = useGLTF(modelPath)

  return (
    <primitive
      object={scene}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  )
}

export default VehicleModel