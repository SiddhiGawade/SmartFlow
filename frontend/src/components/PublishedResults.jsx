import { Fragment } from 'react';

import { shortWait } from '../simulation/comparison.js';
import { seconds } from '../simulation/describe.js';

function Bar({ kind, name, value, longest }) {
  return (
    <div className="bar-line">
      <div className={`bar ${kind}`} style={{ width: `calc(${value} * var(--per-second))` }} />
      <span className="bar-value">{seconds(value)}</span>
      <span className="bar-tip" role="presentation">
        {name}: {seconds(value)} on average, {longest} s at most
      </span>
    </div>
  );
}

/** The results in benchmark.json, as a chart and as a table. */
export default function PublishedResults({ groups, runs, minutes }) {
  const rows = groups.flatMap((group) => group.rows);
  const highest = Math.max(...rows.map((row) => row.fixed.avg_wait));
  const longerWaits = groups.flatMap((group) =>
    group.rows
      .filter((row) => row.ai.longest_wait > row.fixed.longest_wait)
      .map((row) => ({ ...row, group: group.name })),
  );

  return (
    <section className="card" aria-label="Measured results">
      <div className="card-header">
        <div>
          <h2>Measured results</h2>
          <p>
            Average wait per vehicle. Each bar combines {runs} simulated runs of {minutes} minutes.
          </p>
        </div>
        <div className="legend">
          <span><span className="key fixed" />Fixed timer</span>
          <span><span className="key ai" />AI signal</span>
        </div>
      </div>

      <div className="bars" style={{ '--per-second': `calc((100% - 70px) / ${highest})` }}>
        {groups.map(({ name, rows: groupRows }) => (
          <Fragment key={name}>
            <h3>{name}</h3>
            {groupRows.map(({ amount, fixed, ai, reduction }) => (
              <div className="bar-row" key={amount}>
                <span className="bar-name">{amount} traffic</span>
                <div className="bar-pair">
                  <Bar
                    kind="fixed"
                    name="Fixed timer"
                    value={fixed.avg_wait}
                    longest={fixed.longest_wait}
                  />
                  <Bar
                    kind="ai"
                    name="AI signal"
                    value={ai.avg_wait}
                    longest={ai.longest_wait}
                  />
                </div>
                <strong className="bar-change">{reduction}% less</strong>
              </div>
            ))}
          </Fragment>
        ))}
      </div>

      {longerWaits.map(({ group, amount, fixed, ai }) => (
        <p className="note" key={group + amount}>
          One exception: in {amount.toLowerCase()} traffic on the {group.toLowerCase()}, the average
          was lower but the longest single wait was longer with the AI (
          {ai.longest_wait} s instead of {fixed.longest_wait} s).
        </p>
      ))}

      <details>
        <summary>Show all figures</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Traffic</th>
                <th scope="col">Fixed timer</th>
                <th scope="col">Tuned timer*</th>
                <th scope="col">Our rules†</th>
                <th scope="col">AI signal</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(({ name, rows: groupRows }) => (
                <Fragment key={name}>
                  <tr><th scope="rowgroup" colSpan={5}>{name}</th></tr>
                  {groupRows.map((row) => (
                    <tr key={row.amount}>
                      <th scope="row">{row.amount}</th>
                      {[row.fixed, row.best_fixed, row.adaptive, row.ai].map((result, i) => (
                        <td key={i}>
                          {shortWait(result.avg_wait)} <small>(longest {result.longest_wait} s)</small>
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          * The fixed timing that did best on separate practice runs for each kind of traffic. A real
          fixed timer cannot be adjusted for every situation, so this is a tougher opponent.
        </p>
        <p className="note">
          † A smart signal with rules written by hand. They see the whole road, while the AI sees only
          the 60 metres its cameras cover.
        </p>
      </details>
    </section>
  );
}
