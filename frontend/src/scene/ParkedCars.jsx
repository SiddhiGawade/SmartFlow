import { useMemo } from 'react';

import Copies from './Copies.jsx';
import { CAR_COLOURS, useVehicleModels } from './vehicleModels.js';

/** Decoration beside the buildings, never on a road. `most` limits how many are drawn. */
export default function ParkedCars({ places, most }) {
  const models = useVehicleModels();
  const groups = useMemo(
    () =>
      models.flatMap(({ name, parts }) => {
        const items = places
          .slice(0, most)
          .map((place, i) => ({ ...place, colour: CAR_COLOURS[(i * 7) % CAR_COLOURS.length] }))
          .filter(({ kind }) => kind === name);
        if (!items.length) return [];
        return parts.map((part, i) => ({
          key: `${name}${i}`,
          geometry: part.axle ? part.geometry.clone().translate(0, part.axle.y, part.axle.z) : part.geometry,
          material: part.material,
          items: part.tinted ? items : items.map((item) => ({ ...item, colour: null })),
        }));
      }),
    [models, places, most],
  );
  return groups.map((group) => <Copies {...group} key={group.key} castShadow />);
}
