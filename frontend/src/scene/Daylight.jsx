import { useEffect, useRef } from 'react';
import { BackSide, Color } from 'three';

const HORIZON = '#ffe3bf';
const SKY = '#7ea6d8';
const SUN = [-85, 78, 48];
const SHADOW_REACH = 105; // metres around the junction that have shadows

const uniforms = { horizon: { value: new Color(HORIZON) }, sky: { value: new Color(SKY) } };
const vertexShader = `
  varying float up;
  void main() {
    up = normalize(position).y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = `
  uniform vec3 horizon;
  uniform vec3 sky;
  varying float up;
  void main() {
    gl_FragColor = vec4(mix(horizon, sky, smoothstep(0.0, 0.45, up)), 1.0);
    #include <colorspace_fragment>
  }`;

/** Warm, low light. Shadows are drawn around `place`. */
export default function Daylight({ place: { x, z }, shadows, shadowSize }) {
  const sun = useRef(null);
  useEffect(() => {
    const { target } = sun.current;
    target.position.set(x, 0, z);
    target.updateMatrixWorld();
  }, [x, z]);

  return (
    <>
      <mesh scale={1500} renderOrder={-1}>
        <sphereGeometry args={[1, 24, 16]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          side={BackSide}
          depthWrite={false}
          toneMapped={false}
          fog={false}
        />
      </mesh>
      <fog attach="fog" args={[HORIZON, 260, 900]} />
      <hemisphereLight args={['#dbe8ff', '#a08a5c', 1.5]} />
      <directionalLight
        ref={sun}
        color="#ffd9a3"
        position={[x + SUN[0], SUN[1], z + SUN[2]]}
        intensity={3.4}
        castShadow={shadows}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-SHADOW_REACH}
        shadow-camera-right={SHADOW_REACH}
        shadow-camera-top={SHADOW_REACH}
        shadow-camera-bottom={-SHADOW_REACH}
        shadow-camera-near={1}
        shadow-camera-far={330}
        shadow-bias={-0.0004}
        shadow-normalBias={0.12}
      />
    </>
  );
}
