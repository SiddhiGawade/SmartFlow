import { Html } from '@react-three/drei';

/** Names on the map. Pressing one shows the signal of that crossing. */
export default function CrossingLabels({ labels, selected, onSelect }) {
  return labels.map(({ junction, text, x, z }) => (
    <Html key={junction} position={[x, 1, z]} center zIndexRange={[5, 0]}>
      <button
        className="crossing-label"
        aria-pressed={junction === selected}
        onClick={() => onSelect(junction)}
      >
        {text}
      </button>
    </Html>
  ));
}
