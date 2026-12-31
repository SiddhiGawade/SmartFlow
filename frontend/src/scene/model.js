import { Box3, Color, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Turns a model file into one or two shapes that can be drawn hundreds of times cheaply.
 * The result is centred, stands on the ground and is `length` metres long.
 *
 * `body` names the material that each vehicle tints with its own colour.
 * `paint` replaces the colours of other materials.
 */
export function buildModel(scene, { length, body, paint = {} }) {
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  const scale = length / size.z;

  const textured = [];
  const painted = [];
  const tinted = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { material } = mesh;
    let geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.translate(-centre.x, -box.min.y, -centre.z).scale(scale, scale, scale);
    if (geometry.index) geometry = geometry.toNonIndexed();

    if (material.map) {
      textured.push({ geometry, material, tinted: false });
      return;
    }
    const isBody = material.name === body;
    const colour = paint[material.name] ? new Color(paint[material.name]) : material.color;
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    const { count } = geometry.attributes.position;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) (isBody ? WHITE : colour).toArray(colours, i * 3);
    geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
    (isBody ? tinted : painted).push(geometry);
  });

  const merge = (geometries, isTinted) =>
    geometries.length
      ? [{
          geometry: mergeGeometries(geometries),
          material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
          tinted: isTinted,
        }]
      : [];
  return [...textured, ...merge(painted, false), ...merge(tinted, true)];
}

const WHITE = new Color('white');
