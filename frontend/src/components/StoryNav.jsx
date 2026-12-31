import { useCallback, useRef, useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { STEPS } from '../data/story.js';
import { useDismiss } from './hooks.js';
import { isPresenting, useKeys } from './presenting.js';
import './StoryNav.css';

/**
 * The steps of the story, and where the visitor is. On phones the steps open as a list.
 * `onHelp` adds a button that starts the tour. In recording mode this is hidden, and the arrow
 * keys go to the next and the previous step.
 */
export default function StoryNav({ page, onPage = false, onHelp }) {
  const [open, setOpen] = useState(false);
  const nav = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(nav, open, close);
  const at = STEPS.findIndex((step) => step.id === page);

  const navigate = useNavigate();
  const presenting = isPresenting();
  const goTo = (step) => step && navigate(step.path);
  useKeys(presenting, {
    ArrowRight: () => goTo(STEPS[at + 1]),
    ArrowLeft: () => goTo(STEPS[at - 1]),
  });
  if (presenting) return null;

  return (
    <nav className={`story-nav ${onPage ? 'on-page' : ''}`} aria-label="Story" ref={nav}>
      <Link className="story-brand" to="/" aria-label="SmartFlow home">
        <img src="/icon.svg" alt="" />
        <span>SmartFlow</span>
      </Link>

      <button className="story-current" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>{at + 1} of {STEPS.length}</span> {STEPS[at].name}
        <ChevronDown size={18} aria-hidden />
      </button>

      <ol className={`story-steps ${open ? 'open' : ''}`}>
        {STEPS.map(({ id, path, name }, i) => (
          <li key={id} className={i < at ? 'done' : ''}>
            <Link to={path} aria-current={id === page ? 'step' : undefined}>
              <span className="story-number">{i + 1}</span>
              {name}
            </Link>
          </li>
        ))}
      </ol>

      {onHelp && (
        <button className="story-help" onClick={onHelp} aria-label="Show the tour">
          <CircleHelp size={20} />
        </button>
      )}
    </nav>
  );
}
