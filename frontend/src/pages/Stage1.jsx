import React, { useEffect } from 'react';
import './Stage1.css';

export default function Stage1() {
  useEffect(() => {
    // Logic from script tag
    
        // ── Config ──────────────────────────────────────────────
        const API_BASE = 'http://localhost:8000';
        const WS_URL = 'ws://localhost:8000/ws/simulation';

        const CANVAS_SIZE = 600;
        const ROAD_WIDTH = 60;
        const LANE_WIDTH = ROAD_WIDTH / 2;
        const CENTER = CANVAS_SIZE / 2;
        const LANE_LENGTH = 200;  // simulation lane length (metres)

        const canvas = document.getElementById('sim-canvas');
        const ctx = canvas.getContext('2d');

        let ws = null;
        let latestState = null;
        let aiMode = 'rule_based';

        // ── API Calls ───────────────────────────────────────────

        async function startSim() {
            try {
                const res = await fetch(`${API_BASE}/api/simulation/start`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        config: {
                            ai_mode: aiMode,
                            spawn_rate: parseFloat(document.getElementById('spawn-slider').value),
                            speed_multiplier: parseFloat(document.getElementById('speed-slider').value),
                        }
                    }),
                });
                const data = await res.json();
                log(`✅ ${data.message}`);
                connectWS();
            } catch (e) {
                log(`❌ Failed to start: ${e.message}`);
            }
        }

        async function pauseSim() {
            try {
                const res = await fetch(`${API_BASE}/api/simulation/pause`, { method: 'POST' });
                const data = await res.json();
                log(`⏸ ${data.message}`);
            } catch (e) { log(`❌ ${e.message}`); }
        }

        async function stopSim() {
            try {
                const res = await fetch(`${API_BASE}/api/simulation/stop`, { method: 'POST' });
                const data = await res.json();
                log(`⏹ ${data.message}`);
                if (ws) { ws.close(); ws = null; }
                latestState = null;
                drawFrame(null);
            } catch (e) { log(`❌ ${e.message}`); }
        }

        function setMode(mode) {
            aiMode = mode;
            document.getElementById('btn-ai').classList.toggle('active', mode === 'rule_based');
            document.getElementById('btn-fixed').classList.toggle('active', mode === 'fixed');
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'ai_mode', value: mode }));
            }
            log(`🧠 Mode: ${mode === 'rule_based' ? 'Smart AI' : 'Fixed Timer'}`);
        }

        function setSpeed(val) {
            document.getElementById('speed-val').textContent = val + 'x';
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'speed', value: parseFloat(val) }));
            }
        }

        function setSpawnRate(val) {
            document.getElementById('spawn-val').textContent = parseFloat(val).toFixed(2);
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ action: 'spawn_rate', value: parseFloat(val) }));
            }
        }

        // ── WebSocket ───────────────────────────────────────────

        function connectWS() {
            if (ws) ws.close();
            ws = new WebSocket(WS_URL);

            ws.onopen = () => log('🟢 Connected to simulation');
            ws.onclose = () => log('🔴 Disconnected');
            ws.onerror = () => log('❌ WebSocket error');

            ws.onmessage = (event) => {
                const state = JSON.parse(event.data);
                latestState = state;
                updateUI(state);
                drawFrame(state);
            };
        }

        // ── UI Updates ──────────────────────────────────────────

        function updateUI(state) {
            if (!state) return;

            // Stats
            document.getElementById('stat-tick').textContent = state.tick;
            document.getElementById('stat-active').textContent = state.stats.active_vehicles;
            document.getElementById('stat-spawned').textContent = state.stats.total_spawned;
            document.getElementById('stat-passed').textContent = state.stats.total_passed;
            document.getElementById('stat-wait').textContent = state.stats.avg_wait_time + 's';

            // Per-direction stats
            const ppd = state.stats.passed_per_direction || {};
            const awpd = state.stats.avg_wait_per_direction || {};
            for (const dir of ['north', 'south', 'east', 'west']) {
                document.getElementById(`stat-${dir}-passed`).textContent = ppd[dir] || 0;
                document.getElementById(`stat-${dir}-wait`).textContent = (awpd[dir] || 0) + 's';
            }

            // Signals
            const inter = state.intersections?.main;
            if (inter) {
                for (const dir of ['north', 'south', 'east', 'west']) {
                    const sig = inter.signals[dir];
                    const light = document.getElementById(`light-${dir}`);
                    const timer = document.getElementById(`timer-${dir}`);

                    light.className = `light ${sig.state}`;
                    timer.textContent = sig.timer > 0 ? sig.timer + 's' : sig.state.toUpperCase();

                    // Queue lengths
                    const lane = inter.lanes[dir];
                    document.getElementById(`q-${dir}`).textContent = lane ? lane.queue_length : 0;
                }
            }
        }

        // ── Canvas Rendering ────────────────────────────────────

        function drawFrame(state) {
            ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

            // Green background
            ctx.fillStyle = '#2d5a27';
            ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

            drawRoads();
            drawIntersection();

            if (state) {
                drawSignals(state);
                drawVehicles(state);
            }
        }

        function drawRoads() {
            ctx.fillStyle = '#333842';

            // Vertical road (North-South)
            ctx.fillRect(CENTER - ROAD_WIDTH / 2, 0, ROAD_WIDTH, CANVAS_SIZE);

            // Horizontal road (East-West)
            ctx.fillRect(0, CENTER - ROAD_WIDTH / 2, CANVAS_SIZE, ROAD_WIDTH);

            // Lane dividers (dashed white lines)
            ctx.strokeStyle = '#ffffff88';
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 8]);

            // Vertical center line
            ctx.beginPath();
            ctx.moveTo(CENTER, 0);
            ctx.lineTo(CENTER, CENTER - ROAD_WIDTH / 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(CENTER, CENTER + ROAD_WIDTH / 2);
            ctx.lineTo(CENTER, CANVAS_SIZE);
            ctx.stroke();

            // Horizontal center line
            ctx.beginPath();
            ctx.moveTo(0, CENTER);
            ctx.lineTo(CENTER - ROAD_WIDTH / 2, CENTER);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(CENTER + ROAD_WIDTH / 2, CENTER);
            ctx.lineTo(CANVAS_SIZE, CENTER);
            ctx.stroke();

            ctx.setLineDash([]);

            // Stop lines (white solid lines near intersection)
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;

            // North stop line (vehicles coming from top)
            const stopOffset = 38; // visual offset for stop line
            ctx.beginPath();
            ctx.moveTo(CENTER, CENTER - stopOffset);
            ctx.lineTo(CENTER + LANE_WIDTH, CENTER - stopOffset);
            ctx.stroke();

            // South stop line
            ctx.beginPath();
            ctx.moveTo(CENTER - LANE_WIDTH, CENTER + stopOffset);
            ctx.lineTo(CENTER, CENTER + stopOffset);
            ctx.stroke();

            // East stop line
            ctx.beginPath();
            ctx.moveTo(CENTER + stopOffset, CENTER);
            ctx.lineTo(CENTER + stopOffset, CENTER + LANE_WIDTH);
            ctx.stroke();

            // West stop line
            ctx.beginPath();
            ctx.moveTo(CENTER - stopOffset, CENTER - LANE_WIDTH);
            ctx.lineTo(CENTER - stopOffset, CENTER);
            ctx.stroke();
        }

        function drawIntersection() {
            // Junction box (slightly darker)
            ctx.fillStyle = '#2a2e36';
            ctx.fillRect(CENTER - ROAD_WIDTH / 2, CENTER - ROAD_WIDTH / 2, ROAD_WIDTH, ROAD_WIDTH);
        }

        function drawSignals(state) {
            const inter = state.intersections?.main;
            if (!inter) return;

            const signalSize = 10;
            const signalOffset = ROAD_WIDTH / 2 + 8;

            const signalPositions = {
                north: { x: CENTER + LANE_WIDTH / 2, y: CENTER - signalOffset },
                south: { x: CENTER - LANE_WIDTH / 2, y: CENTER + signalOffset },
                east: { x: CENTER + signalOffset, y: CENTER + LANE_WIDTH / 2 },
                west: { x: CENTER - signalOffset, y: CENTER - LANE_WIDTH / 2 },
            };

            const signalColors = {
                green: '#22c55e',
                yellow: '#eab308',
                red: '#ef4444',
            };

            for (const [dir, pos] of Object.entries(signalPositions)) {
                const sig = inter.signals[dir];
                const color = signalColors[sig.state] || '#666';

                // Glow
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, signalSize + 4, 0, Math.PI * 2);
                ctx.fillStyle = color + '33';
                ctx.fill();

                // Signal circle
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, signalSize, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
                ctx.strokeStyle = '#000';
                ctx.lineWidth = 1.5;
                ctx.stroke();

                // Timer text
                if (sig.timer > 0) {
                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 9px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(sig.timer, pos.x, pos.y);
                }
            }
        }

        function drawVehicles(state) {
            if (!state.vehicles) return;

            const lanePixelLength = CENTER - ROAD_WIDTH / 2;  // pixels from edge to intersection

            for (const [vid, v] of Object.entries(state.vehicles)) {
                let x, y;

                const pastIntersection = v.position > LANE_LENGTH;

                if (!pastIntersection) {
                    // ── INCOMING: vehicle approaching the intersection ──
                    const progress = v.position / LANE_LENGTH;  // 0..1

                    switch (v.direction) {
                        case 'north':
                            x = CENTER + LANE_WIDTH / 2;
                            y = progress * lanePixelLength;
                            break;
                        case 'south':
                            x = CENTER - LANE_WIDTH / 2;
                            y = CANVAS_SIZE - progress * lanePixelLength;
                            break;
                        case 'east':
                            x = CANVAS_SIZE - progress * lanePixelLength;
                            y = CENTER + LANE_WIDTH / 2;
                            break;
                        case 'west':
                            x = progress * lanePixelLength;
                            y = CENTER - LANE_WIDTH / 2;
                            break;
                    }
                } else {
                    // ── OUTGOING: vehicle passed through, now on the exit road ──
                    const exitProgress = (v.position - LANE_LENGTH) / LANE_LENGTH;  // 0..1

                    switch (v.direction) {
                        case 'north':
                            // Came from top → exits out the bottom, on the left outgoing lane
                            x = CENTER - LANE_WIDTH / 2;
                            y = CENTER + ROAD_WIDTH / 2 + exitProgress * lanePixelLength;
                            break;
                        case 'south':
                            // Came from bottom → exits out the top, on the right outgoing lane
                            x = CENTER + LANE_WIDTH / 2;
                            y = CENTER - ROAD_WIDTH / 2 - exitProgress * lanePixelLength;
                            break;
                        case 'east':
                            // Came from right → exits out the left, on the top outgoing lane
                            x = CENTER - ROAD_WIDTH / 2 - exitProgress * lanePixelLength;
                            y = CENTER - LANE_WIDTH / 2;
                            break;
                        case 'west':
                            // Came from left → exits out the right, on the bottom outgoing lane
                            x = CENTER + ROAD_WIDTH / 2 + exitProgress * lanePixelLength;
                            y = CENTER + LANE_WIDTH / 2;
                            break;
                    }
                }

                // Skip if off-screen
                if (x < -10 || x > CANVAS_SIZE + 10 || y < -10 || y > CANVAS_SIZE + 10) continue;

                // Vehicle color based on waiting state
                let color = '#60a5fa';  // blue = moving
                if (v.is_waiting) {
                    if (v.wait_ticks > 20) {
                        color = '#ef4444';  // red = long wait
                    } else {
                        color = '#f59e0b';  // orange = waiting
                    }
                }

                // Draw vehicle (small rectangle)
                ctx.fillStyle = color;
                if (v.direction === 'north' || v.direction === 'south') {
                    ctx.fillRect(x - 4, y - 6, 8, 12);
                } else {
                    ctx.fillRect(x - 6, y - 4, 12, 8);
                }
            }
        }

        // ── Logging ─────────────────────────────────────────────

        function log(msg) {
            const logEl = document.getElementById('log');
            const time = new Date().toLocaleTimeString();
            logEl.innerHTML += `<div>[${time}] ${msg}</div>`;
            logEl.scrollTop = logEl.scrollHeight;
        }

        // ── Initial draw ────────────────────────────────────────
        drawFrame(null);
        log('Ready. Click Start to begin simulation.');
    
    
    // Auto-attach to window for inline handlers
    // You may need to manually fix this part later
  }, []);

  return (
    <>
      





    {/* Navbar */}
    <nav className="navbar">
        <div className="nav-brand">
            <div className="dot"
                style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '50%', background: '#D4AF37', boxShadow: '0 0 10px #D4AF37', marginRight: '8px' }}>
            </div>
            SmartFlow
        </div>
        <div className="nav-links" style={{ display: 'flex', gap: '32px' }}>
            <a href="/" className="nav-link">Home</a>
            <a href="/stage1" className="nav-link active">Solution Stage 1</a>
            <a href="/stage2" className="nav-link">Solution Stage 2</a>
        </div>
    </nav>

    <h1>🚦 SmartFlow</h1>
    <p className="subtitle">Smart Traffic Management Simulator — Stage 1</p>

    <div className="main-layout">
        {/* Left Panel: Controls */}
        <div className="panel">
            <h3>Controls</h3>
            <div className="buttons-row">
                <button className="btn btn-start" onClick={() => { window.startSim(); if (typeof startSim() !== "undefined") startSim()(); else { try { eval("startSim()"); } catch(e){} } }}>▶ Start</button>
                <button className="btn btn-pause" onClick={() => { window.pauseSim(); if (typeof pauseSim() !== "undefined") pauseSim()(); else { try { eval("pauseSim()"); } catch(e){} } }}>⏸ Pause</button>
                <button className="btn btn-stop" onClick={() => { window.stopSim(); if (typeof stopSim() !== "undefined") stopSim()(); else { try { eval("stopSim()"); } catch(e){} } }}>⏹ Stop</button>
            </div>

            <h3>AI Mode</h3>
            <div className="buttons-row">
                <button className="btn btn-mode active" id="btn-ai" onClick={() => { window.setMode('rule_based'); if (typeof setMode('rule_based') !== "undefined") setMode('rule_based')(); else { try { eval("setMode('rule_based')"); } catch(e){} } }}>🧠 Smart AI</button>
                <button className="btn btn-mode" id="btn-fixed" onClick={() => { window.setMode('fixed'); if (typeof setMode('fixed') !== "undefined") setMode('fixed')(); else { try { eval("setMode('fixed')"); } catch(e){} } }}>⏱ Fixed Timer</button>
            </div>

            <div className="control-group">
                <label>Simulation Speed <span className="value" id="speed-val">1.0x</span></label>
                <input type="range" min="0.5" max="5" step="0.5" value="1" id="speed-slider"
                    onInput={(e) => { window.event = e; try { eval(`setSpeed(this.value)`.replace(/this\.value/g, e.target.value)); } catch(e){} }} />
            </div>

            <div className="control-group">
                <label>Spawn Rate <span className="value" id="spawn-val">0.30</span></label>
                <input type="range" min="0.05" max="1.0" step="0.05" value="0.3" id="spawn-slider"
                    onInput={(e) => { window.event = e; try { eval(`setSpawnRate(this.value)`.replace(/this\.value/g, e.target.value)); } catch(e){} }} />
            </div>

            <h3>Signals</h3>
            <div className="signals-grid">
                <div className="signal-box" id="sig-north">
                    <div className="dir">North ↓</div>
                    <div className="light off" id="light-north"></div>
                    <div className="timer" id="timer-north">--</div>
                </div>
                <div className="signal-box" id="sig-south">
                    <div className="dir">South ↑</div>
                    <div className="light off" id="light-south"></div>
                    <div className="timer" id="timer-south">--</div>
                </div>
                <div className="signal-box" id="sig-east">
                    <div className="dir">East ←</div>
                    <div className="light off" id="light-east"></div>
                    <div className="timer" id="timer-east">--</div>
                </div>
                <div className="signal-box" id="sig-west">
                    <div className="dir">West →</div>
                    <div className="light off" id="light-west"></div>
                    <div className="timer" id="timer-west">--</div>
                </div>
            </div>

            <div className="log-area" id="log"></div>
        </div>

        {/* Canvas */}
        <canvas id="sim-canvas" width="600" height="600"></canvas>

        {/* Right Panel: Stats */}
        <div className="panel">
            <h3>Live Statistics</h3>
            <div className="stat-row">
                <span className="stat-label">Tick</span>
                <span className="stat-value" id="stat-tick">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">Active Vehicles</span>
                <span className="stat-value" id="stat-active">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">Total Spawned</span>
                <span className="stat-value" id="stat-spawned">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">Total Passed</span>
                <span className="stat-value" id="stat-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">Avg Wait Time</span>
                <span className="stat-value" id="stat-wait">0.0s</span>
            </div>

            <h3 style={{ marginTop: '14px' }}>Per Direction</h3>
            <div className="stat-row">
                <span className="stat-label">↓ North — passed</span>
                <span className="stat-value" id="stat-north-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">↓ North — avg wait</span>
                <span className="stat-value" id="stat-north-wait">0.0s</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">↑ South — passed</span>
                <span className="stat-value" id="stat-south-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">↑ South — avg wait</span>
                <span className="stat-value" id="stat-south-wait">0.0s</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">← East — passed</span>
                <span className="stat-value" id="stat-east-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">← East — avg wait</span>
                <span className="stat-value" id="stat-east-wait">0.0s</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">→ West — passed</span>
                <span className="stat-value" id="stat-west-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">→ West — avg wait</span>
                <span className="stat-value" id="stat-west-wait">0.0s</span>
            </div>

            <h3 style={{ marginTop: '14px' }}>Queue Lengths</h3>
            <div className="stat-row">
                <span className="stat-label">North</span>
                <span className="stat-value" id="q-north">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">South</span>
                <span className="stat-value" id="q-south">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">East</span>
                <span className="stat-value" id="q-east">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">West</span>
                <span className="stat-value" id="q-west">0</span>
            </div>
        </div>
    </div>

    



    </>
  );
}
