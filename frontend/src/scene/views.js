// Where the camera stands for each view: { from: [x, y, z], to: [x, y, z] } in metres.

import { ROAD_HALF_WIDTH, Roads, STOP_LINE } from '../simulation/roads.js';

/** Height of the camera on each signal. */
export const SIGNAL_CAMERA_HEIGHT = 8.2;
/** From the middle of the road to the pole of a signal. */
export const POLE_OFFSET = ROAD_HALF_WIDTH + 0.35;

const slope = (fov) => Math.tan((fov * Math.PI) / 360);

/**
 * Every lane that leads to a signal: { key, lane, junction, at }. `at(distance, offset)` is a place
 * `distance` metres past the middle of the junction.
 */
export function approaches(map) {
  const roads = new Roads(map);
  return Object.entries(map.lanes).flatMap(([lane, { junctions }]) =>
    junctions.map((junction) => ({
      key: `${junction} ${lane}`,
      lane,
      junction,
      at: (distance, offset) => roads.at(lane, junction, distance, offset),
    })),
  );
}

/** From an angle, close enough to recognise vehicles. */
export function cityView({ city }, { x, z }, { width, height }) {
  const [dx, dy, dz] = city.direction;
  // Tall, narrow windows need to stand further back
  const distance = city.distance * Math.max(1, Math.min(1.5, (1.25 * height) / width));
  const scale = distance / Math.hypot(dx, dy, dz);
  return { from: [x + dx * scale, dy * scale, z + dz * scale], to: [x, 0, z] };
}

/** The whole map from above, fitted into the part of the window that is not covered. */
export function mapView({ halfWidth, halfDepth }, { width, height, top, bottom, fov }) {
  const free = Math.max(height - top - bottom, height / 2);
  const fitDepth = (halfDepth * height) / (slope(fov) * free);
  const fitWidth = (halfWidth * height) / (slope(fov) * width);
  return { from: [0, Math.max(fitDepth, fitWidth), 0.01], to: [0, 0, 0] };
}

/** What the camera on a signal sees: the vehicles coming towards it. */
export function signalView(map, junction) {
  const { at } = approaches(map).find((approach) => approach.junction === junction);
  const pole = at(-STOP_LINE - 0.8, POLE_OFFSET - 0.4);
  const road = at(-STOP_LINE - 28);
  return { from: [pole.x, SIGNAL_CAMERA_HEIGHT, pole.z], to: [road.x, 0, road.z] };
}

/** Behind and above one vehicle. */
export function rideView({ x, z, angle }) {
  const ahead = [Math.sin(angle), Math.cos(angle)];
  return {
    from: [x - ahead[0] * 15, 6.4, z - ahead[1] * 15],
    to: [x + ahead[0] * 3, 1, z + ahead[1] * 3],
  };
}

/** Low above the road, where the opening shot begins. */
export function streetView({ x, z }) {
  return { from: [x + 5, 2.6, z + 62], to: [x, 3.4, z] };
}
