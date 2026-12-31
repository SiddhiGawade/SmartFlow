import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Vector3 } from 'three';

/** Points the camera so the important part of the map fits in the uncovered space. */
export default function CameraRig({ framing, view, coveredRight }) {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const { width, height } = useThree((state) => state.size);

  useEffect(() => {
    if (!controls || !width || !height) return;
    const free = Math.max(width - coveredRight, width / 2);
    const slope = Math.tan((camera.fov * Math.PI) / 360);
    const fitDepth = framing.halfDepth / slope;
    const fitWidth = (framing.halfWidth * height) / (slope * free);

    if (view.name === 'side') {
      // Narrow windows need to stand further back
      const distance = framing.sideDistance * Math.max(1, (1.5 * height) / free);
      camera.position.copy(new Vector3(...framing.side).setLength(distance));
    } else {
      camera.position.set(0, Math.max(fitDepth, fitWidth), 0.01);
    }
    controls.target.set(0, 0, 0);
    controls.update();
  }, [camera, controls, framing, view, width, height, coveredRight]);

  // Shift the picture sideways, so its middle is the middle of the uncovered space
  useEffect(() => {
    const shift = Math.min(coveredRight, width / 2) / 2;
    camera.setViewOffset(width, height, shift, 0, width, height);
    return () => camera.clearViewOffset();
  }, [camera, width, height, coveredRight]);

  return (
    <OrbitControls
      makeDefault
      maxPolarAngle={Math.PI * 0.47}
      minDistance={25}
      maxDistance={900}
    />
  );
}
