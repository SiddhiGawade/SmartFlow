import JunctionStats from '../components/JunctionStats.jsx';
import { Choice, Section } from '../components/panel.jsx';
import SimulationPage from '../components/SimulationPage.jsx';
import { AMOUNTS } from '../simulation/junction.js';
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

  return (
    <SimulationPage
      page="stage1"
      title="Smart Control"
      intro="The signal watches the traffic and gives green time to the road that needs it."
      map={MAPS.stage1}
      simulation={simulation}
      amounts={AMOUNTS}
    >
      <JunctionStats state={simulation.state} title="Smart signal" />
      <Section>
        <Choice
          label="Busier road"
          options={PATTERNS}
          value={simulation.settings.traffic}
          onChange={(traffic) => simulation.configure({ traffic })}
        />
      </Section>
    </SimulationPage>
  );
}
