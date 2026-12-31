import { Pause, Play, RotateCcw } from 'lucide-react';

/** Plays or pauses, whichever makes sense now. */
export function RunButton({ simulation }) {
  const { status, starting, start, pause, resume } = simulation;
  const waiting = starting && status !== 'running';
  if (status === 'running') {
    return (
      <button className="round-btn main" onClick={pause} aria-label="Pause">
        <Pause size={22} fill="currentColor" aria-hidden />
      </button>
    );
  }
  return (
    <button
      className="round-btn main"
      onClick={status === 'paused' ? resume : () => start()}
      disabled={waiting}
      aria-label={waiting ? 'Starting' : 'Play'}
    >
      {waiting ? <span className="spinner" /> : <Play size={22} fill="currentColor" aria-hidden />}
    </button>
  );
}

export function RestartButton({ simulation }) {
  return (
    <button
      className="round-btn"
      onClick={() => simulation.start()}
      disabled={simulation.status === 'stopped'}
      aria-label="Start again"
      title="Start again"
    >
      <RotateCcw size={19} aria-hidden />
    </button>
  );
}
