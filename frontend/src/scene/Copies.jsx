import { useLayoutEffect, useRef } from 'react';
import { Color, Object3D } from 'three';

const placer = new Object3D();
const tint = new Color();

/** Draws the same shape in many places. Its children are the geometry and the material. */
export default function Copies({ items, geometry, material, castShadow = false, children }) {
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
    <instancedMesh
      key={items.length}
      ref={mesh}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow
    >
      {children}
    </instancedMesh>
  );
}
