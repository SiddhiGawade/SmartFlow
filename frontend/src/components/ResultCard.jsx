import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

import { Stat } from './panel.jsx';

/** One large figure, and the others on request. `figures` are [label, value] pairs. */
export default function ResultCard({ figures: [[label, value], second, ...rest] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="hud-card result-card" aria-label="Results so far">
      <p className="result-label">{label}</p>
      <p className="result-value">{value}</p>
      <dl>
        <Stat label={second[0]} value={second[1]} />
        {open && rest.map(([name, figure]) => <Stat key={name} label={name} value={figure} />)}
      </dl>
      <button className="more" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Less' : 'More'} <ChevronDown size={16} aria-hidden />
      </button>
    </section>
  );
}
