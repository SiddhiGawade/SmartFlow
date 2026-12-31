import { Component, useState } from 'react';

import SimulationScene from '../scene/SimulationScene.jsx';
import { clock } from '../simulation/describe.js';
import ConnectionStatus from './ConnectionStatus.jsx';
import LeftSidebar from './LeftSidebar.jsx';
import { Choice, RunControls, Section } from './panel.jsx';
import RightSidebar from './RightSidebar.jsx';
import './SimulationPage.css';

const PANEL_WIDTH = 340;
const VIEWS = [
  { value: 'top', label: 'Top view' },
  { value: 'side', label: 'Side view' },
];
const SPEEDS = [1, 2, 5].map((value) => ({ value, label: `${value}×` }));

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
 * `simulation` comes from useSimulation. `amounts` are the choices for how much traffic
 * there is. `children` are extra panel sections and `overlay` is shown over the scene.
 */
export default function SimulationPage({
  page, title, alert, map, simulation, amounts, overlay, intro, children,
}) {
  const [view, setView] = useState({ name: 'top' });
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > 800);
  const [menuOpen, setMenuOpen] = useState(false);
  const { playback, settings, configure, state } = simulation;
  const panelBeside = panelOpen && window.innerWidth > 800;

  return (
    <div className="simulation-page">
      <LeftSidebar
        isOpen={menuOpen}
        toggleSidebar={() => setMenuOpen(!menuOpen)}
        activePage={page}
      />

      <main className="scene-area">
        <SceneErrorBoundary>
          <SimulationScene
            map={map}
            playback={playback}
            view={view}
            coveredRight={panelBeside ? PANEL_WIDTH : 0}
          />
        </SceneErrorBoundary>
        <div className="scene-messages" style={{ right: panelBeside ? PANEL_WIDTH : 0 }}>
          <ConnectionStatus simulation={simulation} />
          {overlay}
        </div>
      </main>

      <RightSidebar
        isOpen={panelOpen}
        toggleSidebar={() => setPanelOpen(!panelOpen)}
        title={title}
        alert={alert}
      >
        {intro && <p className="panel-intro">{intro}</p>}
        <Section title={`Simulation ${clock(state?.time ?? 0)}`}>
          <RunControls simulation={simulation} />
        </Section>
        {children}
        <Section title="Settings">
          <Choice
            label="Traffic"
            options={amounts}
            value={settings.spawn_rate}
            onChange={(spawn_rate) => configure({ spawn_rate })}
          />
          <Choice
            label="Speed"
            options={SPEEDS}
            value={settings.speed_multiplier}
            onChange={(speed_multiplier) => configure({ speed_multiplier })}
          />
          <Choice
            label="Camera"
            options={VIEWS}
            value={view.name}
            onChange={(name) => setView({ name })}
          />
        </Section>
      </RightSidebar>
    </div>
  );
}
