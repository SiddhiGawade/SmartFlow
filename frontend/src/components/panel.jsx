// Small parts used by the cards and controls.

export function Stat({ label, value }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** A row of buttons where exactly one is chosen. */
export function Choice({ label, hideLabel = false, options, value, onChange }) {
  return (
    <div className="choice">
      {!hideLabel && <span className="choice-label">{label}</span>}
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
