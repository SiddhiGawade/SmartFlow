import { Component, useCallback, useState } from 'react';

import SimulationScene from '../scene/SimulationScene.jsx';
import { describeMoment } from '../simulation/captions.js';
import BottomSheet from './BottomSheet.jsx';
import CaptionBar from './CaptionBar.jsx';
import ConnectionStatus from './ConnectionStatus.jsx';
import Dock, { NextLink } from './Dock.jsx';
import { useMediaQuery, useRemembered } from './hooks.js';
import { Choice, Stat } from './panel.jsx';
import { isPresenting, useKeys, usePointerActive } from './presenting.js';
import ResultCard from './ResultCard.jsx';
import { RestartButton, RunButton } from './RunButton.jsx';
import SignalCard, { Queues, SignalNow } from './SignalCard.jsx';
import StoryNav from './StoryNav.jsx';
import Suggestion from './Suggestion.jsx';
import Tour from './Tour.jsx';
import { wasTourSeen } from './tourSeen.js';
import './SimulationPage.css';

const VIEWS = [
  { value: 'city', label: 'City' },
  { value: 'ride', label: 'Ride' },
  { value: 'signal', label: 'Signal' },
  { value: 'map', label: 'Map' },
];
const TIMES = [
  { value: 'day', label: 'Day' },
  { value: 'evening', label: 'Evening' },
  { value: 'night', label: 'Night' },
];
const SPEEDS = [1, 2, 5].map((value) => ({ value, label: `${value}×` }));
const INTRO_TIME = 5; // simulated seconds

// How many pixels at the top and bottom are hidden behind the controls
const COVERED = { top: 70, bottom: 140 };
const COVERED_ON_PHONE = { top: 56, bottom: 220 };

const following = (options, value) =>
  options[(options.findIndex((option) => option.value === value) + 1) % options.length].value;
const labelOf = (options, value) => options.find((option) => option.value === value)?.label;

/** Keeps the controls and figures usable if the 3D view cannot be shown. */
class SceneErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p className="scene-failed">
        The 3D view could not be shown. Please reload the page, or try another browser.
      </p>
    );
  }
}

/**
 * A page with a 3D simulation and its controls.
 *
 * page        id of the step in data/story.js
 * intro       the first caption
 * simulation  from useSimulation
 * junctions   { id, name } of every junction; the visitor can choose one if there are more
 * roads       the two roads at each junction (simulation/junction.js)
 * amounts     choices for how much traffic there is, and `patterns` for which road is busier
 * figures     [label, value] pairs, the most important first
 * action      an extra control
 * suggest     gets { setView, setTime, configure } and returns { text, apply }, something to try
 */
export default function SimulationPage({
  page, title, intro, map, simulation, junctions = [{ id: 'main' }], roads, amounts, patterns,
  figures, action, suggest,
}) {
  const [view, setView] = useState({ name: 'city' });
  const [junction, setJunction] = useState(junctions.at(-1).id);
  const [time, setTime] = useRemembered('time of day', 'evening', TIMES);
  const ride = useCallback((vehicle) => setView({ name: 'ride', vehicle }), []);
  const phone = useMediaQuery('(max-width: 760px)');
  const { playback, settings, configure, state, status } = simulation;

  const presenting = isPresenting();
  const pointerActive = usePointerActive(presenting);
  const [tour, setTour] = useState(() => (presenting || wasTourSeen() ? null : 'first visit'));
  useKeys(presenting, {
    ' ': status === 'running' ? simulation.pause : simulation.resume,
    c: () => setView({ name: following(VIEWS, view.name) }),
    l: () => setTime(following(TIMES, time)),
  });

  const started = state && status !== 'stopped' && state.time > INTRO_TIME;
  const caption = started ? describeMoment(state, junction, roads) : { text: intro };

  const junctionChoice = junctions.length > 1 && (
    <Choice
      label="Crossing"
      options={junctions.map(({ id, name }) => ({ value: id, label: name }))}
      value={junction}
      onChange={setJunction}
    />
  );
  const amount = (
    <Choice
      label="Traffic"
      options={amounts}
      value={settings.spawn_rate}
      onChange={(spawn_rate) => configure({ spawn_rate })}
    />
  );
  const pattern = patterns && (
    <Choice
      label="Busier road"
      options={patterns}
      value={settings.traffic}
      onChange={(traffic) => configure({ traffic })}
    />
  );
  const speed = (
    <Choice
      label="Speed"
      hideLabel={!phone}
      options={SPEEDS}
      value={settings.speed_multiplier}
      onChange={(speed_multiplier) => configure({ speed_multiplier })}
    />
  );
  const camera = (
    <Choice
      label="Camera"
      options={VIEWS}
      value={view.name}
      onChange={(name) => setView({ name })}
    />
  );
  const light = <Choice label="Light" options={TIMES} value={time} onChange={setTime} />;

  return (
    <div
      className={`simulation-page ${presenting ? 'presenting' : ''} ${pointerActive ? 'pointer-active' : ''}`}
    >
      <main className="scene-area">
        <SceneErrorBoundary>
          <SimulationScene
            map={map}
            playback={playback}
            view={view}
            covered={phone ? COVERED_ON_PHONE : COVERED}
            phone={phone}
            junction={junction}
            time={time}
            cameras={settings.ai_mode !== 'fixed'}
            onSelect={setJunction}
            onRide={ride}
          />
        </SceneErrorBoundary>
      </main>

      <StoryNav page={page} onHelp={() => setTour('again')} />
      {tour && <Tour key={tour} wait={tour === 'first visit'} onDone={() => setTour(null)} />}

      <div className="scene-messages">
        <ConnectionStatus simulation={simulation} />
      </div>

      {!phone && (
        <>
          <SignalCard title={title} state={state} junction={junction} roads={roads}>
            {junctionChoice}
          </SignalCard>
          <ResultCard figures={figures} />
        </>
      )}

      <div className="hud-bottom">
        {suggest && !presenting && !tour && (
          <Suggestion suggestion={suggest({ setView, setTime, configure })} />
        )}
        <CaptionBar {...caption} />
        {phone ? (
          <BottomSheet
            summary={
              <>
                <h1 className="visually-hidden">{title}</h1>
                <div className="sheet-figures">
                  <SignalNow state={state} junction={junction} roads={roads} />
                  <dl><Stat label={figures[0][0]} value={figures[0][1]} /></dl>
                </div>
                <div className="sheet-controls">
                  <RunButton simulation={simulation} />
                  <RestartButton simulation={simulation} />
                  {action}
                  <NextLink page={page} />
                </div>
              </>
            }
          >
            {junctionChoice}
            {amount}
            {pattern}
            {speed}
            {camera}
            {light}
            <h2>Vehicles waiting</h2>
            <Queues junction={state?.intersections[junction]} roads={roads} />
            <h2>So far</h2>
            <dl>
              {figures.map(([label, value]) => <Stat key={label} label={label} value={value} />)}
            </dl>
          </BottomSheet>
        ) : (
          <Dock
            page={page}
            simulation={simulation}
            action={action}
            settings={[
              { name: 'Speed', control: speed },
              {
                name: 'Traffic',
                value: labelOf(amounts, settings.spawn_rate),
                control: <>{amount}{pattern}</>,
                menu: true,
              },
              {
                name: 'Camera',
                value: labelOf(VIEWS, view.name),
                control: <>{camera}{light}</>,
                menu: true,
              },
            ]}
          />
        )}
      </div>
    </div>
  );
}
