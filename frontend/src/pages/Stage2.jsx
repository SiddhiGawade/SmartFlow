import { Section, Stat } from '../components/panel.jsx';
import SimulationPage from '../components/SimulationPage.jsx';
import { describeReason, describeSignal, seconds, waiting } from '../simulation/describe.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage2,
  initialSettings: { ai_mode: 'adaptive', spawn_rate: 0.15, speed_multiplier: 1 },
};

const ROADS = [
  { name: 'Highway', directions: ['highway_east', 'highway_west'] },
  { name: 'Service road', directions: ['service_north', 'service_south'] },
];

const AMOUNTS = [
  { value: 0.1, label: 'Light' },
  { value: 0.15, label: 'Normal' },
  { value: 0.2, label: 'Heavy' },
];

function Crossing({ number, intersection, aiMode }) {
  const signal = describeSignal(intersection, ROADS, aiMode);
  const [highway, service] = waiting(intersection, ROADS);
  return (
    <div className="crossing">
      <Stat label={`Crossing ${number}`} value={signal.text} colour={signal.colour} />
      <p className="signal-reason">{describeReason(intersection.reason)}</p>
      <p className="crossing-queues">
        Waiting: highway {highway}, service road {service}
      </p>
    </div>
  );
}

export default function Stage2() {
  const simulation = useSimulation('/ws/stage2', OPTIONS);
  const { state } = simulation;

  return (
    <SimulationPage
      page="stage2"
      title="Highway Control"
      intro="Three crossings on a highway. The highway has priority, and each crossing decides for itself."
      map={MAPS.stage2}
      simulation={simulation}
      amounts={AMOUNTS}
    >
      {state && (
        <>
          <Section title="Signals" boxed>
            {Object.entries(state.intersections).map(([name, intersection], i) => (
              <Crossing
                key={name}
                number={i + 1}
                intersection={intersection}
                aiMode={state.ai_mode}
              />
            ))}
          </Section>
          <Section title="So far" boxed>
            <Stat label="Highway average wait" value={seconds(state.stats.highway.avg_wait)} />
            <Stat label="Service road average wait" value={seconds(state.stats.service.avg_wait)} />
            <Stat label="Vehicles passed" value={state.stats.total.passed} />
          </Section>
        </>
      )}
    </SimulationPage>
  );
}
