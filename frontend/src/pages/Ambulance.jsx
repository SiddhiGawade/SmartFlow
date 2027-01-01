import { Siren } from 'lucide-react';

import SimulationPage from '../components/SimulationPage.jsx';
import { seconds } from '../simulation/describe.js';
import { AMOUNTS, ROADS } from '../simulation/junction.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage1,
  initialSettings: {
    ai_mode: 'adaptive',
    traffic: 'balanced',
    spawn_rate: 0.1,
    speed_multiplier: 1,
    ambulance_interval: 45,
  },
};

export default function Ambulance() {
  const simulation = useSimulation('/ws/stage1', OPTIONS);
  const { state, status, sendAmbulance } = simulation;
  const { passed = 0, avg_wait: wait } = state?.ambulances ?? {};
  const present =
    state !== null &&
    (Boolean(state.intersections.main.emergency) ||
      Object.values(state.vehicles).some((v) => v.kind === 'ambulance'));

  return (
    <SimulationPage
      page="ambulance"
      title="A clear road"
      intro="When an ambulance comes near, its road gets the next green."
      map={MAPS.stage1}
      simulation={simulation}
      roads={ROADS}
      amounts={AMOUNTS}
      suggest={({ setTime }) => ({
        text: 'watch an ambulance at night',
        apply: () => setTime('night'),
      })}
      figures={[
        ['Average ambulance wait', passed ? seconds(wait) : '–'],
        ['Ambulances passed', passed],
        ['Average wait, others', seconds(state?.stats.total.avg_wait)],
        ['Vehicles passed', state?.stats.total.passed ?? 0],
      ]}
      action={
        <button
          className="action-btn"
          onClick={sendAmbulance}
          disabled={status !== 'running' || present}
          aria-label="Send ambulance"
        >
          <Siren size={18} aria-hidden /> <span className="wide-only">Send</span> ambulance
        </button>
      }
    />
  );
}
