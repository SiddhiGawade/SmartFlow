import LiveComparison from '../components/LiveComparison.jsx';
import PublishedResults from '../components/PublishedResults.jsx';
import StoryNav from '../components/StoryNav.jsx';
import benchmark from '../data/benchmark.json';
import { groupResults, reductionRange, shortWait } from '../simulation/comparison.js';
import { seconds } from '../simulation/describe.js';
import './Analytics.css';

const { runs, minutes, scenarios, ambulance } = benchmark;
const groups = groupResults(scenarios);

const HEADLINES = [
  {
    title: 'Less waiting at one junction',
    value: reductionRange(groups, 'stage1'),
    detail: 'Depending on the traffic',
  },
  {
    title: 'Less waiting on the highway',
    value: reductionRange(groups, 'stage2'),
    detail: 'With three crossings',
  },
  {
    title: 'Average ambulance wait',
    value: shortWait(ambulance.ai.avg_wait),
    detail: `Instead of ${seconds(ambulance.fixed.avg_wait)} with a fixed timer`,
  },
];

export default function Analytics() {
  return (
    <div className="analytics-container">
      <StoryNav page="analytics" onPage />

      <main className="analytics-content">
        <header className="analytics-header">
          <h1>Does it work?</h1>
          <p>The AI signal compared with a fixed timer. All figures come from simulations.</p>
        </header>

        <div className="headlines">
          {HEADLINES.map(({ title, value, detail }) => (
            <div className="headline" key={title}>
              <p className="headline-value">{value}</p>
              <h2>{title}</h2>
              <p>{detail}</p>
            </div>
          ))}
        </div>

        <LiveComparison />
        <PublishedResults groups={groups} runs={runs} minutes={minutes} />

        <section className="card" aria-label="How this was measured">
          <h2>How this was measured</h2>
          <ul className="method">
            <li>Both signals received exactly the same vehicles, at the same moments.</li>
            <li>
              The fixed timer gives each road of the junction 30 seconds of green. On the highway it
              gives the highway 35 seconds and the service road 15.
            </li>
            <li>
              The AI is a small neural network. It learned in the simulation by trying different
              green times and seeing how long vehicles waited. The traffic measured here was not part
              of its training.
            </li>
            <li>
              Fixed rules keep it safe and fair: every green lasts at least 5 seconds, a waiting road
              gets its turn after 40 seconds at most, vehicles that have waited long are let through,
              and an ambulance always goes first.
            </li>
            <li>
              A simulation is simpler than a real road: there are no pedestrians, right turns or
              breakdowns, and at the single junction everyone drives straight on. Real results would
              differ.
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
