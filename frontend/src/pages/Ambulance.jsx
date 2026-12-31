import JunctionStats from '../components/JunctionStats.jsx';
import { Section, Stat } from '../components/panel.jsx';
import SimulationPage from '../components/SimulationPage.jsx';
import { seconds } from '../simulation/describe.js';
import { AMOUNTS } from '../simulation/junction.js';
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

function describeEmergency({ state, status }) {
  const { emergency, signals } = state.intersections.main;
  const present = Object.values(state.vehicles).some((v) => v.kind === 'ambulance');
  if (status === 'stopped') return 'Press Start to begin';
  if (!emergency) return present ? 'Ambulance has passed the signal' : 'No ambulance nearby';
  return signals[emergency] === 'green'
    ? `Ambulance heading ${emergency}: way is clear`
    : `Ambulance heading ${emergency}: changing the signal`;
}

export default function Ambulance() {
  const simulation = useSimulation('/ws/stage1', OPTIONS);
  const { state, status, sendAmbulance } = simulation;
  const present =
    state !== null &&
    (Boolean(state.intersections.main.emergency) ||
      Object.values(state.vehicles).some((v) => v.kind === 'ambulance'));

  return (
    <SimulationPage
      page="ambulance"
      title="Ambulance Priority"
      intro="When an ambulance comes near, its road gets the next green light."
      map={MAPS.stage1}
      simulation={simulation}
      amounts={AMOUNTS}
    >
      {state && (
        <Section title="Emergency" boxed>
          <p className={`emergency-status ${state.intersections.main.emergency ? 'active' : ''}`}>
            {describeEmergency(simulation)}
          </p>
          <Stat label="Ambulances passed" value={state.ambulances.passed} />
          <Stat
            label="Average ambulance wait"
            value={state.ambulances.passed ? seconds(state.ambulances.avg_wait) : '–'}
          />
          <button
            className="control-btn btn-ambulance"
            onClick={sendAmbulance}
            disabled={status !== 'running' || present}
          >
            🚑 Send ambulance
          </button>
        </Section>
      )}
      <JunctionStats state={state} title="Smart signal" />
    </SimulationPage>
  );
}
