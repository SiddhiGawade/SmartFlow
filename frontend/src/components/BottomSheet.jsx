import { useRef, useState } from 'react';

const SWIPE = 24; // pixels

/** Phone controls: `summary` is always visible, and `children` open on a tap or a swipe up. */
export default function BottomSheet({ summary, children }) {
  const [open, setOpen] = useState(false);
  const start = useRef(null);

  const onPointerUp = (event) => {
    if (start.current === null) return;
    const moved = event.clientY - start.current;
    start.current = null;
    if (moved < -SWIPE) setOpen(true);
    else if (moved > SWIPE) setOpen(false);
  };

  return (
    <section className={`sheet ${open ? 'open' : ''}`} aria-label="Controls">
      <div
        className="sheet-top"
        onPointerDown={(event) => {
          start.current = event.clientY;
        }}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <button
          className="sheet-handle"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? 'Hide settings' : 'Show settings'}
        >
          <span />
        </button>
        {summary}
      </div>
      <div className="sheet-body" inert={!open}>{children}</div>
    </section>
  );
}
