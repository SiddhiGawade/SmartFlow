import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';

const AFTER = 25000; // ms

/** One idea for something to try, after a while. `suggestion` is { text, apply }. */
export default function Suggestion({ suggestion: { text, apply } }) {
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), AFTER);
    return () => clearTimeout(timer);
  }, []);

  if (!shown || done) return null;
  return (
    <div className="suggestion hud-card">
      <button
        className="suggestion-try"
        onClick={() => {
          apply();
          setDone(true);
        }}
      >
        <Sparkles size={16} aria-hidden /> <span>Try this:</span> {text}
      </button>
      <button className="suggestion-close" onClick={() => setDone(true)} aria-label="Hide this idea">
        <X size={16} />
      </button>
    </div>
  );
}
