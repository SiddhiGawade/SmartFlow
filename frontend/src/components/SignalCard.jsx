import { BrainCircuit } from 'lucide-react';

import { describeDecision, describeSignal, waiting } from '../simulation/describe.js';

const LAMPS = ['red', 'yellow', 'green'];
const LONGEST_BAR = 12; // vehicles

/** Which road has which colour, for the small lights next to the road names. */
function roadColour(junction, road) {
  return junction?.signals[road.directions[0]] ?? 'red';
}

export function Lamps({ colour }) {
  return (
    <span className="lamps" aria-hidden>
      {LAMPS.map((lamp) => (
        <span key={lamp} className={lamp === colour ? `on ${lamp}` : ''} />
      ))}
    </span>
  );
}

/** How many vehicles stand still on each road. */
export function Queues({ junction, roads }) {
  const queues = junction ? waiting(junction, roads) : roads.map(() => 0);
  return (
    <ul className="queues">
      {roads.map((road, i) => (
        <li key={road.name}>
          <span className={`road-light ${roadColour(junction, road)}`} aria-hidden />
          <span className="queue-road">{road.name}</span>
          <span className="queue-bar" aria-hidden>
            <span style={{ width: `${Math.min(1, queues[i] / LONGEST_BAR) * 100}%` }} />
          </span>
          <span className="queue-count">
            {queues[i]}<span className="visually-hidden"> waiting</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The signal now: its colour, the road it is for, and the time. */
export function SignalNow({ state, junction, roads }) {
  const now = state?.intersections[junction];
  const signal = now && describeSignal(now, roads, state.ai_mode);
  return (
    <div className="signal-now">
      <Lamps colour={signal?.colour} />
      <div>
        <strong>{signal ? signal.short : '–'}</strong>
        <span>{signal ? `${signal.timer.label} ${signal.timer.value}` : 'Not started'}</span>
      </div>
    </div>
  );
}

/** What the AI last chose for this junction, and what its cameras see now. */
function AiDecision({ state, junction, roads }) {
  const now = state?.intersections[junction];
  if (state?.ai_mode !== 'ai' || !now.seen) return null;
  const { seen, decision } = describeDecision(now, roads);
  return (
    <div className="ai-decision">
      <h2><BrainCircuit size={16} aria-hidden /> AI decision</h2>
      <strong>{decision}</strong>
      <span>Cameras see {seen}</span>
    </div>
  );
}

export default function SignalCard({ title, state, junction, roads, children }) {
  return (
    <section className="hud-card signal-card" aria-label="Signal">
      <h1>{title}</h1>
      {children}
      <SignalNow state={state} junction={junction} roads={roads} />
      <h2>Vehicles waiting</h2>
      <Queues junction={state?.intersections[junction]} roads={roads} />
      <AiDecision state={state} junction={junction} roads={roads} />
    </section>
  );
}
