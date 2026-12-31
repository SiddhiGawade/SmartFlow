import { count, describeReason, describeSignal, seconds, waiting } from '../simulation/describe.js';
import { ROADS } from '../simulation/junction.js';
import { Section, Stat } from './panel.jsx';

/** Live figures for the single junction used by the Problem, Stage 1 and Ambulance pages. */
export default function JunctionStats({ state, title = 'Signal' }) {
  if (!state) return null;
  const { main } = state.intersections;
  const signal = describeSignal(main, ROADS, state.ai_mode);
  const queues = waiting(main, ROADS);
  const { total } = state.stats;

  return (
    <>
      <Section title={title} boxed>
        <Stat label="Now" value={signal.text} colour={signal.colour} />
        <Stat label={signal.timer.label} value={signal.timer.value} large />
        <p className="signal-reason">{describeReason(main.reason)}</p>
        {ROADS.map(({ name }, i) => (
          <Stat key={name} label={name} value={`${count(queues[i], 'vehicle')} waiting`} />
        ))}
      </Section>
      <Section title="So far" boxed>
        <Stat label="Average wait" value={seconds(total.avg_wait)} />
        <Stat label="Longest wait" value={seconds(total.longest_wait)} />
        <Stat label="Wasted green time" value={seconds(main.wasted_green)} />
        <Stat label="Vehicles passed" value={total.passed} />
      </Section>
    </>
  );
}
