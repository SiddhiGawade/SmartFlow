import SimulationPage from '../components/SimulationPage.jsx';
import { seconds } from '../simulation/describe.js';
import { AMOUNTS, ROADS } from '../simulation/junction.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage1,
  initialSettings: {
    ai_mode: 'fixed',
    traffic: 'north_south_heavy',
    spawn_rate: 0.1,
    speed_multiplier: 1,
  },
};

export default function Problem() {
  const simulation = useSimulation('/ws/stage1', OPTIONS);
  const { total } = simulation.state?.stats ?? {};
  const wasted = simulation.state?.intersections.main.wasted_green;

  return (
    <SimulationPage
      page="problem"
      title="A fixed timer"
      intro="This signal follows a timer. It cannot see which road is busy."
      map={MAPS.stage1}
      simulation={simulation}
      roads={ROADS}
      amounts={AMOUNTS}
      suggest={({ configure }) => ({
        text: 'heavy traffic, twice as fast',
        apply: () => configure({ spawn_rate: 0.15, speed_multiplier: 2 }),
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
