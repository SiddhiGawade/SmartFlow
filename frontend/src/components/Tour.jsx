import { useEffect, useLayoutEffect, useState } from 'react';

import { rememberTour } from './tourSeen.js';

const AFTER_OPENING = 5000; // ms, when the opening shot is over

const STEPS = [
  {
    title: 'A small city',
    text: 'Every car is simulated. Drag to look around, or press a car to ride along.',
  },
  {
    target: '.signal-now',
    title: 'The signal',
    text: 'Which road has green now, and for how long.',
  },
  {
    target: '.result-card, .sheet-figures dl',
    title: 'The result',
    text: 'How long vehicles wait on average. Lower is better.',
  },
  {
    target: '.dock, .sheet-top',
    title: 'Your turn',
    text: 'Change the traffic, the speed, the camera or the time of day here.',
  },
];

/** Four short cards that point at the parts of the screen. */
export default function Tour({ wait, onDone }) {
  const [step, setStep] = useState(wait ? -1 : 0);
  const [box, setBox] = useState(null);

  useEffect(() => {
    if (step >= 0) return undefined;
    const timer = setTimeout(() => setStep(0), AFTER_OPENING);
    return () => clearTimeout(timer);
  }, [step]);

  const target = STEPS[step]?.target;
  useLayoutEffect(() => {
    const measure = () => setBox(target ? find(target)?.getBoundingClientRect() ?? null : null);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [target]);

  if (step < 0) return null;
  const finish = () => {
    rememberTour();
    onDone();
  };
  const isLast = step === STEPS.length - 1;
  const { title, text } = STEPS[step];

  return (
    <>
      {box && (
        <div
          className="tour-ring"
          style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12 }}
        />
      )}
      <div className="tour-card" style={placeBeside(box)} role="dialog" aria-label="Short tour">
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="tour-buttons">
          <span>{step + 1} of {STEPS.length}</span>
          {!isLast && <button className="tour-skip" onClick={finish}>Skip</button>}
          <button
            className="tour-next"
            onClick={() => (isLast ? finish() : setStep(step + 1))}
            autoFocus
          >
            {isLast ? 'Got it' : 'Next'}
          </button>
        </div>
      </div>
    </>
  );
}

const find = (selector) =>
  [...document.querySelectorAll(selector)].find((element) => element.offsetParent !== null);

const CARD = { width: 300, height: 170, gap: 18 };

/** Next to the box if there is room, else above or below it. In the middle without a box. */
function placeBeside(box) {
  const { innerWidth: width, innerHeight: height } = window;
  const across = (left) => Math.max(12, Math.min(left, width - CARD.width - 12));
  if (!box) return { left: across((width - CARD.width) / 2), top: height * 0.3 };
  if (box.width < width / 3) {
    const left = box.right + CARD.gap + CARD.width < width
      ? box.right + CARD.gap
      : box.left - CARD.gap - CARD.width;
    if (left > 0) return { left, top: Math.max(12, box.top) };
  }
  const left = across(box.left + box.width / 2 - CARD.width / 2);
  return box.top > height / 2
    ? { left, bottom: height - box.top + CARD.gap }
    : { left, top: box.bottom + CARD.gap };
}
