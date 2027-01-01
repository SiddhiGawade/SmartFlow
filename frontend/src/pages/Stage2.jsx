import SimulationPage from '../components/SimulationPage.jsx';
import { seconds } from '../simulation/describe.js';
import { HIGHWAY_AMOUNTS, HIGHWAY_ROADS } from '../simulation/junction.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage2,
  initialSettings: { ai_mode: 'adaptive', spawn_rate: 0.15, speed_multiplier: 1 },
};

const JUNCTIONS = Object.keys(MAPS.stage2.junctions).map((id, i) => ({ id, name: `${i + 1}` }));

export default function Stage2() {
  const simulation = useSimulation('/ws/stage2', OPTIONS);
  const { total, highway, service } = simulation.state?.stats ?? {};

  return (
    <SimulationPage
      page="stage2"
      title="A smart highway"
      intro="Three crossings on one highway. Each signal decides for itself."
      map={MAPS.stage2}
      simulation={simulation}
      junctions={JUNCTIONS}
      roads={HIGHWAY_ROADS}
      amounts={HIGHWAY_AMOUNTS}
      suggest={({ setView }) => ({
        text: 'ride along the highway',
        apply: () => setView({ name: 'ride' }),
      })}
      figures={[
        ['Average wait', seconds(total?.avg_wait)],
        ['On the highway', seconds(highway?.avg_wait)],
        ['On service roads', seconds(service?.avg_wait)],
        ['Longest wait', seconds(total?.longest_wait)],
        ['Vehicles passed', total?.passed ?? 0],
      ]}
    />
  );
}
