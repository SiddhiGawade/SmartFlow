import { memo, useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

import { addToHistory, reduction, RUN_LENGTH } from '../simulation/comparison.js';
import { clock, seconds } from '../simulation/describe.js';
import { AMOUNTS } from '../simulation/junction.js';
import { useSimulation } from '../simulation/useSimulation.js';
import ConnectionStatus from './ConnectionStatus.jsx';
import { Choice } from './panel.jsx';

const INITIAL_SETTINGS = { traffic: 'north_south_heavy', spawn_rate: 0.1, speed_multiplier: 10 };
const PATTERNS = [
  { value: 'north_south_heavy', label: 'One busy road' },
  { value: 'balanced', label: 'All equal' },
];
const SPEEDS = [5, 10, 20].map((value) => ({ value, label: `${value}×` }));
const MINUTE = 60;
const WARM_UP = 2 * MINUTE; // too early to say anything about the difference

const ROWS = [
  { name: 'Average wait', key: 'avg_wait', format: seconds },
  { name: 'Longest wait', key: 'longest_wait', format: seconds },
  { name: 'Vehicles waiting now', key: 'waiting', format: String },
  { name: 'Vehicles passed', key: 'passed', format: String },
];

/** Both signals run at the same moment on the backend, with exactly the same vehicles. */
export default function LiveComparison() {
  const [history, setHistory] = useState([]);
  const onState = useCallback((state) => setHistory((points) => addToHistory(points, state)), []);
  const simulation = useSimulation('/ws/compare', {
    initialSettings: INITIAL_SETTINGS,
    onState,
  });
  const { state, status, settings, starting, start, pause, resume, stop, configure } = simulation;

  const time = state?.time ?? 0;
  const finished = time >= RUN_LENGTH;
  useEffect(() => {
    if (finished && status === 'running') pause();
  }, [finished, status, pause]);

  const change = (changes) => {
    configure(changes);
    // Results from two kinds of traffic must not be mixed
    if (status !== 'stopped') start(changes);
  };

  const { fixed, adaptive } = state?.results ?? {};
  const lower = fixed?.avg_wait ? reduction(fixed.avg_wait, adaptive.avg_wait) : 0;
  const waiting = starting && status !== 'running';

  return (
    <section className="card live" aria-label="Live comparison">
      <div className="card-header">
        <div>
          <h2>Live comparison</h2>
          <p>The same vehicles arrive at two copies of one junction, each with its own signal.</p>
        </div>
        <div className="live-buttons">
          {status === 'running' && <button onClick={pause}>Pause</button>}
          {status === 'paused' && !finished && <button onClick={resume}>Resume</button>}
          {(status === 'stopped' || finished) && (
            <button className="primary" onClick={() => start()} disabled={waiting}>
              {waiting ? 'Starting…' : finished ? 'Run again' : 'Start'}
            </button>
          )}
          {(status !== 'stopped' || waiting) && <button onClick={stop}>Stop</button>}
        </div>
      </div>

      <div className="live-settings">
        <Choice
          label="Traffic"
          options={AMOUNTS}
          value={settings.spawn_rate}
          onChange={(spawn_rate) => change({ spawn_rate })}
        />
        <Choice
          label="Roads"
          options={PATTERNS}
          value={settings.traffic}
          onChange={(traffic) => change({ traffic })}
        />
        <Choice
          label="Speed"
          options={SPEEDS}
          value={settings.speed_multiplier}
          onChange={(speed_multiplier) => configure({ speed_multiplier })}
        />
      </div>

      <ConnectionStatus simulation={simulation} />

      <div className="live-results">
        <div>
          <p className="live-headline" aria-live="off">
            {time >= WARM_UP && fixed.avg_wait > 0
              ? lower > 0
                ? `${lower}% less waiting${finished ? '' : ' so far'}`
                : `No improvement${finished ? '' : ' so far'}`
              : status === 'stopped'
                ? 'Press Start to compare'
                : 'Collecting data…'}
          </p>
          <table className="live-table">
            <thead>
              <tr>
                <td>{clock(time)} of {clock(RUN_LENGTH)}</td>
                <th scope="col"><span className="key fixed" />Fixed timer</th>
                <th scope="col"><span className="key adaptive" />Smart signal</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(({ name, key, format }) => (
                <tr key={key}>
                  <th scope="row">{name}</th>
                  <td>{fixed && time > 0 ? format(fixed[key]) : '–'}</td>
                  <td>{adaptive && time > 0 ? format(adaptive[key]) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <WaitChart history={history} />
      </div>
    </section>
  );
}

const TICKS = Array.from({ length: RUN_LENGTH / MINUTE / 3 + 1 }, (_, i) => i * 3 * MINUTE);

const WaitChart = memo(function WaitChart({ history }) {
  return (
    <figure className="live-chart">
      <figcaption>Average wait per vehicle since the start, in seconds</figcaption>
      <ResponsiveContainer width="100%" height={230}>
        <LineChart data={history} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#ececec" vertical={false} />
          <XAxis
            dataKey="time"
            type="number"
            domain={[0, RUN_LENGTH]}
            ticks={TICKS}
            tickFormatter={(time) => `${time / MINUTE} min`}
            stroke="#b5b5b5"
            tick={AXIS_TEXT}
          />
          <YAxis
            width={34}
            domain={[0, (highest) => Math.max(4, Math.ceil(highest / 4) * 4)]}
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={AXIS_TEXT}
          />
          <Tooltip
            labelFormatter={clock}
            formatter={seconds}
            contentStyle={TOOLTIP}
            itemStyle={{ color: '#283618' }}
          />
          <Line dataKey="fixed" name="Fixed timer" stroke="#e76f51" {...LINE} />
          <Line dataKey="adaptive" name="Smart signal" stroke="#2a78d6" {...LINE} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
});

const AXIS_TEXT = { fontSize: 12, fill: '#4a5230' };
const TOOLTIP = { border: '1px solid #dda15e', borderRadius: 8, fontSize: 13, color: '#283618' };
const LINE = {
  type: 'linear',
  strokeWidth: 2,
  strokeLinecap: 'round',
  dot: false,
  activeDot: { r: 4, stroke: '#ffffff', strokeWidth: 2 },
  isAnimationActive: false,
};
