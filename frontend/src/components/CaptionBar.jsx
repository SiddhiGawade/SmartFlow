import { useSteady } from './hooks.js';

const READING_TIME = 2500; // ms

export default function CaptionBar({ text, tone = 'normal' }) {
  const [shownTone, shownText] = useSteady(`${tone}|${text}`, READING_TIME).split('|');
  return (
    <p className={`caption ${shownTone}`} key={shownText}>
      {shownText}
    </p>
  );
}
