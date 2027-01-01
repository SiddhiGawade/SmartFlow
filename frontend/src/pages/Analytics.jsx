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
    value: shortWait(ambulance.adaptive.avg_wait),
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
          <p>The smart signal compared with a fixed timer. All figures come from simulations.</p>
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
              The smart signal follows simple rules. It keeps a green while vehicles are still
              arriving, and changes when that road is clear and someone is coming on the other one.
              It knows only what its cameras see: the last 60 metres before the signal.
            </li>
            <li>
              Limits keep it safe and fair: every green lasts at least 5 seconds, a waiting road gets
              its turn after 40 seconds at most, and an ambulance always goes first.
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
