import SimulationPage from '../components/SimulationPage.jsx';
import { seconds } from '../simulation/describe.js';
import { AMOUNTS, ROADS } from '../simulation/junction.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage1,
  // The same traffic as on the Problem page, so the two can be compared
  initialSettings: {
    ai_mode: 'adaptive',
    traffic: 'north_south_heavy',
    spawn_rate: 0.1,
    speed_multiplier: 1,
  },
};

const PATTERNS = [
  { value: 'north_south_heavy', label: 'N-S' },
  { value: 'balanced', label: 'Neither' },
  { value: 'east_west_heavy', label: 'E-W' },
];

export default function Stage1() {
  const simulation = useSimulation('/ws/stage1', OPTIONS);
  const { total } = simulation.state?.stats ?? {};
  const wasted = simulation.state?.intersections.main.wasted_green;

  return (
    <SimulationPage
      page="stage1"
      title="A smart signal"
      intro="Same roads, same traffic. Now cameras count the vehicles, and the signal responds."
      map={MAPS.stage1}
      simulation={simulation}
      roads={ROADS}
      amounts={AMOUNTS}
      patterns={PATTERNS}
      suggest={({ configure }) => ({
        text: 'make the other road busy',
        apply: () => configure({ traffic: 'east_west_heavy' }),
      })}
      figures={[
        ['Average wait', seconds(total?.avg_wait)],
        ['Green light nobody used', seconds(wasted)],
        ['Longest wait', seconds(total?.longest_wait)],
        ['Vehicles passed', total?.passed ?? 0],
      ]}
    />
  );
}
