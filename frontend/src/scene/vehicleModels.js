import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';

import { VEHICLE_LENGTH } from '../simulation/roads.js';
import { buildModel } from './model.js';
import { buildRickshaw } from './rickshaw.js';

export const CAR_COLOURS = [
  '#f4f5f6', '#c9ced3', '#c1121f', '#2f6690', '#f8f9fa', '#5a6b7b', '#e07a3f', '#2a9d8f', '#3a3f47',
  '#e3b23c',
];
const TRUCK_COLOURS = ['#f4a261', '#90be6d', '#577590', '#e5e5e5'];
const TRUCK_PAINT = { DarkRed_ScoutCar: '#8a8f98' };
const AMBULANCE_PAINT = {
  LightGreen_Ambulance: '#ffffff',
  Door_Ambulance: '#ffffff',
  DarkGreen_Ambulance: '#d62828',
  Yellow_Ambulance: '#ffd60a',
  Red_Ambulance: '#ff0000',
  Cross_Ambulance: '#ff0000',
};

// `share` is how common a model is, and `body` is the material that gets a vehicle's colour.
// `lamps` says where the lights are: metres to each side, height, and distance from the middle
// to the front and to the back.
const MODELS = {
  car: { file: '/models/Car.glb', share: 6.2, body: 'Blue', colours: CAR_COLOURS, lamps: [0.75, 0.82, 2.72, 2.74] },
  van: { file: '/models/Van.glb', share: 1.2, lamps: [0.8, 0.95, 2.7, 2.74] },
  truck: { file: '/models/Truck.glb', share: 1.1, body: 'DarkGreen_ScoutCar', colours: TRUCK_COLOURS, paint: TRUCK_PAINT, lamps: [0.8, 1.05, 2.7, 2.74] },
  rickshaw: { share: 1.5, lamps: [0.55, 0.75, 1.62, 1.6], length: 3.4 },
  ambulance: { file: '/models/Ambulance.glb', share: 0, paint: AMBULANCE_PAINT, scale: 1.2, lamps: [0.85, 1, 2.95, 3] },
};
const NAMES = Object.keys(MODELS);
const FILES = NAMES.flatMap((name) => MODELS[name].file ?? []);

useGLTF.preload(FILES);

/** Every model: { name, parts, colours, lamps, length }. */
export function useVehicleModels() {
  const files = useGLTF(FILES);
  return useMemo(
    () =>
      NAMES.map((name) => {
        const { file, body, paint, colours, lamps, scale = 1.1 } = MODELS[name];
        const length = MODELS[name].length ?? VEHICLE_LENGTH * scale;
        const parts = file
          ? buildModel(files[FILES.indexOf(file)].scene, { length, body, paint })
          : buildRickshaw();
        return { name, parts, colours, lamps, length };
      }),
    [files],
  );
}

/** The same vehicle always gets the same look, because it comes from its id. */
export function chooseLook({ id, kind }) {
  const number = parseInt(id, 16) || 0;
  let pick = (number % 1000) / 100;
  const model = NAMES.find((name) => (pick -= MODELS[name].share) < 0) ?? 'car';
  return { model: kind === 'ambulance' ? kind : model, colour: Math.floor(number / 1000) };
}
