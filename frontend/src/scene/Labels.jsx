import { useFrame } from '@react-three/fiber';
import { Camera } from 'lucide-react';
import { Vector3 } from 'three';

import { STOP_LINE } from '../simulation/roads.js';
import { POLE_OFFSET, SIGNAL_CAMERA_HEIGHT, approaches } from './views.js';

// Labels are ordinary page elements over the canvas. Each one says in `data-at` which place in
// the city it belongs to, and LabelMover keeps it there.

const point = new Vector3();

/** `labels` is a ref to the element that holds the labels. */
export function LabelMover({ labels }) {
  useFrame(({ camera, size }) => {
    for (const label of labels.current?.children ?? []) move(label, camera, size);
  });
  return null;
}

function move({ dataset, style }, camera, size) {
  point.set(...dataset.at.split(',').map(Number)).project(camera);
  const isAhead = point.z < 1;
  style.visibility = isAhead ? 'visible' : 'hidden';
  if (!isAhead) return;
  const x = ((point.x + 1) / 2) * size.width;
  const y = ((1 - point.y) / 2) * size.height;
  style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
}

/** Names on the map. Pressing one shows the signal of that crossing. */
export function CrossingNames({ names = [], selected, onSelect }) {
  return names.map(({ junction, text, x, z }) => (
    <div className="pin" key={junction} data-at={[x, 1, z]}>
      <button
        className="crossing-label"
        aria-pressed={junction === selected}
        onClick={() => onSelect(junction)}
      >
        {text}
      </button>
    </div>
  ));
}

/** How many vehicles each signal camera sees. SignalCameras writes the numbers. */
export function CameraCounts({ map, junction }) {
  return approaches(map)
    .filter((approach) => approach.junction === junction)
    .map(({ key, at }) => {
      const { x, z } = at(-STOP_LINE + 0.6, POLE_OFFSET);
      return (
        <div className="pin" key={key} data-at={[x, SIGNAL_CAMERA_HEIGHT + 3, z]} aria-hidden>
          <span className="camera-count">
            <Camera size={14} />
            <b data-count={key} />
          </span>
        </div>
      );
    });
}
