import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { WEBSOCKET_URL } from '../config.js';
import { Connection } from './connection.js';
import { Playback } from './playback.js';
import { Roads } from './roads.js';

/**
 * Runs a private simulation on the backend.
 *
 * `path` is the WebSocket path. `initialSettings` are sent with "start". `map` (from
 * roads.js) is needed only when the simulation is drawn, and makes it start by itself.
 * `onState` is called with every update, and must be a stable function.
 *
 * Give `playback` to the 3D scene; it holds vehicle movement, which changes far too often
 * for React state. Everything else is in `state`, which is the backend's latest update.
 */
export function useSimulation(
  path,
  { map = null, initialSettings = {}, autoStart = map !== null, onState = null } = {},
) {
  const [playback] = useState(() => new Playback());
  const [connection, setConnection] = useState('connecting');
  const [state, setState] = useState(null);
  const [settings, setSettings] = useState(initialSettings);
  const [starting, setStarting] = useState(autoStart);
  const [notice, setNotice] = useState(null);

  const link = useRef(null);
  const firstStart = useRef(autoStart ? { action: 'start', settings: initialSettings } : null);

  useEffect(() => {
    let status = 'stopped';

    const opened = new Connection(WEBSOCKET_URL + path, {
      onStatus(next) {
        setConnection(next);
        if (next === 'lost') {
          if (status !== 'stopped') {
            setNotice('The connection was lost, so the simulation was reset. Press play to run it again.');
          }
          status = 'stopped';
          setState((last) => last && { ...last, status });
        }
      },
      onMessage(message) {
        if (message.type === 'layout') {
          if (!map) return;
          playback.reset();
          playback.roads = new Roads(map, message);
          if (!playback.roads.matches()) {
            playback.roads = null;
            setNotice('The website and the server have different versions. Please reload the page in a few minutes.');
          }
        } else if (message.type === 'state') {
          status = message.status;
          if (map) playback.push(message);
          setState(message);
          onState?.(message);
          if (status === 'running') setStarting(false);
        } else if (message.type === 'error') {
          setNotice(message.message);
          setStarting(false);
        }
      },
    });
    link.current = opened;
    opened.open();
    if (firstStart.current) opened.send(firstStart.current);
    return () => opened.close();
  }, [path, map, playback, onState]);

  const send = useCallback((command) => link.current?.send(command), []);

  const actions = useMemo(
    () => ({
      start(withSettings) {
        setNotice(null);
        setStarting(true);
        send({ action: 'start', settings: withSettings });
      },
      pause: () => send({ action: 'pause' }),
      resume: () => send({ action: 'resume' }),
      stop() {
        firstStart.current = null;
        setNotice(null);
        setStarting(false);
        send({ action: 'stop' });
      },
      sendAmbulance: () => send({ action: 'ambulance' }),
      configure(changes) {
        setSettings((current) => ({ ...current, ...changes }));
        send({ action: 'configure', settings: changes });
      },
    }),
    [send],
  );

  return {
    ...actions,
    start: (changes) => actions.start({ ...settings, ...changes }),
    playback,
    connection,
    state,
    status: state?.status ?? 'stopped',
    settings,
    starting,
    notice,
  };
}
