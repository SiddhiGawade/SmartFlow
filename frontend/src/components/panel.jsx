// The parts that make up the control panel.

export function Section({ title, boxed = false, children }) {
  return (
    <section className={`control-section ${boxed ? 'smart-stats-panel' : ''}`}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, colour, large = false }) {
  return (
    <div className="stat-box">
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${large ? 'large' : ''}`}>
        {colour && <span className={`signal-dot ${colour}`} />}
        {value}
      </span>
    </div>
  );
}

/** A row of buttons where exactly one is chosen. */
export function Choice({ label, options, value, onChange }) {
  return (
    <div className="choice">
      {label && <span className="stat-label">{label}</span>}
      <div className="choice-buttons" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            className={`choice-btn ${option.value === value ? 'active' : ''}`}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function RunControls({ simulation }) {
  const { status, starting, start, pause, resume, stop } = simulation;
  const waiting = starting && status !== 'running';
  return (
    <div className="btn-grid three">
      {status === 'paused' ? (
        <button className="control-btn btn-start" onClick={resume}>Resume</button>
      ) : (
        <button
          className="control-btn btn-start"
          onClick={() => start()}
          disabled={status === 'running' || waiting}
        >
          {waiting ? 'Starting…' : 'Start'}
        </button>
      )}
      <button className="control-btn btn-pause" onClick={pause} disabled={status !== 'running'}>
        Pause
      </button>
      <button
        className="control-btn btn-stop"
        onClick={stop}
        disabled={status === 'stopped' && !waiting}
      >
        Stop
      </button>
    </div>
  );
}
