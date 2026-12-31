import { useCallback, useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';

import { cityView, mapView, rideView, signalView, streetView } from './views.js';

const GLIDE = 0.55; // how gently the camera moves, in seconds
const OPENING_GLIDE = 1.1;
const OPENING_WAIT = 3; // seconds to wait for the traffic at most
const RIDE_GLIDE = 0.25;
const NEW_CAR_GLIDE = 0.8;
const NEW_CAR_TIME = 2; // seconds to reach another car
const TAP = 8; // pixels; moving further than this is a drag
const FINGER = 44; // pixels from a vehicle that still count as pressing it

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Moves the camera between the views. `view` is { name, vehicle }, where name is 'city',
 * 'ride', 'signal' or 'map'. A new object moves the camera back into place.
 * Pressing a vehicle calls `onRide` with its id.
 */
export default function CameraRig({ map, playback, view, junction, covered, onRide }) {
  const { top, bottom } = covered;
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const { width, height } = useThree((state) => state.size);
  const controls = useRef(null);
  const opening = useRef({ place: null, waited: 0, done: false });
  const ride = useRef({ id: null, since: 0 });

  const go = useCallback(({ from, to }, glide, smooth = true) => {
    controls.current.smoothTime = glide;
    controls.current.setLookAt(...from, ...to, smooth && !prefersStill());
  }, []);

  useEffect(() => {
    if (!width || !height) return;
    const place = map.junctions[junction];
    const window = { width, height, top, bottom, fov: camera.fov };
    if (view.name === 'ride') {
      ride.current = { id: view.vehicle ?? null, since: 0 };
      return;
    }
    const places = {
      city: () => cityView(map.view, place, window),
      map: () => mapView(map.view, window),
      signal: () => signalView(map, junction),
    };
    const next = places[view.name]();
    if (opening.current.done) {
      go(next, GLIDE);
    } else {
      // Begin on the street, and rise once there is traffic to see
      go(streetView(place), 0, false);
      opening.current.place = next;
    }
  }, [camera, go, map, junction, view, width, height, top, bottom]);

  useFrame((_, seconds) => {
    const start = opening.current;
    if (!start.done && start.place) {
      start.waited += Math.min(seconds, 0.1);
      if (!playback.current && start.waited < OPENING_WAIT) return;
      start.done = true;
      go(start.place, OPENING_GLIDE);
    }
    if (view.name !== 'ride') return;
    const vehicles = playback.current?.vehicles ?? [];
    let vehicle = vehicles.find((v) => v.id === ride.current.id && v.size === 1);
    if (!vehicle) {
      vehicle = nextRide(vehicles, map.junctions[junction]);
      if (!vehicle) return;
      ride.current = { id: vehicle.id, since: 0 };
    }
    ride.current.since += seconds;
    go(rideView(vehicle), ride.current.since < NEW_CAR_TIME ? NEW_CAR_GLIDE : RIDE_GLIDE);
  });

  // Shift the picture up or down, so its middle is the middle of the uncovered space
  useEffect(() => {
    camera.setViewOffset(width, height, 0, (bottom - top) / 2, width, height);
    return () => camera.clearViewOffset();
  }, [camera, width, height, top, bottom]);

  // Pressing near a vehicle is enough, because they can be small on a phone
  useEffect(() => {
    let start = null;
    const onDown = (event) => {
      start = [event.clientX, event.clientY];
    };
    const onUp = (event) => {
      const isTap =
        start && Math.hypot(event.clientX - start[0], event.clientY - start[1]) < TAP;
      start = null;
      if (!isTap) return;
      const box = canvas.getBoundingClientRect();
      const point = new Vector3();
      let best = null;
      let nearest = FINGER;
      for (const vehicle of playback.current?.vehicles ?? []) {
        point.set(vehicle.x, 1, vehicle.z).project(camera);
        if (point.z > 1) continue; // behind the camera
        const x = ((point.x + 1) / 2) * box.width + box.left;
        const y = ((1 - point.y) / 2) * box.height + box.top;
        const distance = Math.hypot(event.clientX - x, event.clientY - y);
        if (distance < nearest) {
          best = vehicle;
          nearest = distance;
        }
      }
      if (best) onRide(best.id);
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointerup', onUp);
    return () => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
    };
  }, [camera, canvas, playback, onRide]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      enabled={view.name === 'city' || view.name === 'map'}
      maxPolarAngle={Math.PI * 0.47}
      minDistance={14}
      maxDistance={600}
      draggingSmoothTime={0.12}
    />
  );
}

/** A vehicle that will soon reach the junction, so that there is something to see. */
function nextRide(vehicles, { x, z }) {
  const distance = (vehicle) => {
    const ahead = (x - vehicle.x) * Math.sin(vehicle.angle) + (z - vehicle.z) * Math.cos(vehicle.angle);
    const away = Math.hypot(x - vehicle.x, z - vehicle.z);
    return ahead > 20 && vehicle.size === 1 ? away : Infinity;
  };
  const best = vehicles.reduce((a, b) => (distance(b) < distance(a) ? b : a), vehicles[0]);
  return best && distance(best) < Infinity ? best : undefined;
}
