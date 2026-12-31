import JunctionStats from '../components/JunctionStats.jsx';
import SimulationPage from '../components/SimulationPage.jsx';
import { AMOUNTS, ROADS } from '../simulation/junction.js';
import { MAPS } from '../simulation/roads.js';
import { useSimulation } from '../simulation/useSimulation.js';

const OPTIONS = {
  map: MAPS.stage1,
  autoStart: true,
  initialSettings: {
    ai_mode: 'fixed',
    traffic: 'north_south_heavy',
    spawn_rate: 0.1,
    speed_multiplier: 1,
  },
};

export default function Problem() {
  const simulation = useSimulation('/ws/stage1', OPTIONS);
  const junction = simulation.state?.intersections.main;

  return (
    <SimulationPage
      page="problem"
      title="The Problem"
      alert
      intro="A traditional signal follows a fixed timer. Empty roads get a green light while busy roads wait."
      map={MAPS.stage1}
      simulation={simulation}
      amounts={AMOUNTS}
      overlay={
        junction?.wasting >= 2 && (
          <div className="wasted-time-toast">
            Wasted green time: {Math.floor(junction.wasting)} s
            <span>Nobody is using the {ROADS[junction.phase].name} green light</span>
          </div>
        )
      }
    >
      <JunctionStats state={simulation.state} title="Fixed timer" />
    </SimulationPage>
  );
}
