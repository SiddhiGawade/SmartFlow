import './ConnectionStatus.css';

const MESSAGES = {
  waking: 'Waking up the server. The first visit can take up to a minute.',
  lost: 'Connection lost. Reconnecting…',
  busy: 'The server is busy. Trying again in a few seconds…',
  unreachable: 'The server cannot be reached. Still trying…',
};

/** Tells the visitor when the simulation cannot run right now, and why. */
export default function ConnectionStatus({ simulation }) {
  const { connection, notice, starting } = simulation;
  const message =
    MESSAGES[connection] ??
    (connection === 'connecting' && starting ? 'Connecting to the server…' : notice);
  if (!message) return null;
  const working = connection !== 'connected' && connection !== 'idle';
  return (
    <div className="scene-message" role="status">
      {working && <span className="spinner" />}
      {message}
    </div>
  );
}
