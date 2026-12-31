import { useCallback, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { nextStep } from '../data/story.js';
import { useDismiss } from './hooks.js';
import { RestartButton, RunButton } from './RunButton.jsx';

function Menu({ label, value, children }) {
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(menu, open, close);
  return (
    <div className="menu" ref={menu}>
      <button className="menu-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{label}</span> {value} <ChevronDown size={16} aria-hidden />
      </button>
      {open && <div className="menu-panel hud-card">{children}</div>}
    </div>
  );
}

export function NextLink({ page }) {
  const next = nextStep(page);
  return (
    <Link className="next-link" to={next.path}>
      <span>Next: </span>{next.name} <ChevronRight size={18} aria-hidden />
    </Link>
  );
}

/** The controls on wide screens. `settings` are { name, value, control, menu }. */
export default function Dock({ page, simulation, settings, action }) {
  return (
    <div className="dock hud-card" role="group" aria-label="Controls">
      <RunButton simulation={simulation} />
      <RestartButton simulation={simulation} />
      {settings.map(({ name, value, control, menu }) =>
        menu ? (
          <Menu key={name} label={name} value={value}>{control}</Menu>
        ) : (
          <div key={name}>{control}</div>
        ),
      )}
      {action}
      <NextLink page={page} />
    </div>
  );
}
