import { useState } from 'react';

import LeftSidebar from '../components/LeftSidebar.jsx';
import LiveComparison from '../components/LiveComparison.jsx';
import PublishedResults from '../components/PublishedResults.jsx';
import benchmark from '../data/benchmark.json';
import { groupResults, reductionRange } from '../simulation/comparison.js';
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
    value: seconds(ambulance.adaptive.avg_wait),
    detail: `Instead of ${seconds(ambulance.fixed.avg_wait)} with a fixed timer`,
  },
];

export default function Analytics() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="analytics-container">
      <LeftSidebar
        isOpen={menuOpen}
        toggleSidebar={() => setMenuOpen(!menuOpen)}
        activePage="analytics"
      />

      <main className={`analytics-content ${menuOpen ? 'sidebar-open' : ''}`}>
        <header className="analytics-header">
          <h1>Does it work?</h1>
          <p>Adaptive signals compared with a fixed timer. All figures come from simulations.</p>
        </header>

        <div className="headlines">
          {HEADLINES.map(({ title, value, detail }) => (
            <div className="card headline" key={title}>
              <h2>{title}</h2>
              <p className="headline-value">{value}</p>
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
              The adaptive signal follows clear rules based on the vehicles near it. It does not use
              machine learning.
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
