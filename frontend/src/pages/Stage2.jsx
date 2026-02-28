import React, { useEffect } from 'react';
import './Stage2.css';

export default function Stage2() {
  useEffect(() => {
    // Logic from script tag
    
        // ── Config ──────────────────────────────────────────────
        const API_BASE = 'http://localhost:8000';
        const WS_URL = 'ws://localhost:8000/ws/simulation/stage2';

        const CW = 1100;  // canvas width
        const CH = 500;   // canvas height

        const HIGHWAY_Y = CH / 2;
        const HIGHWAY_LANE_H = 26;  // height of each highway lane
        const HIGHWAY_TOTAL_H = HIGHWAY_LANE_H * 2; // 2 lanes

        const SERVICE_ROAD_W = 40;  // width of service road
        const SERVICE_LANE_W = SERVICE_ROAD_W / 2;

        const LANE_LENGTH = 200;  // simulation lane length (metres)

        // Crossing pixel positions (x)
        const NUM_CROSSINGS = 3;
        const CROSSING_MARGIN = 180;
        const CROSSING_SPACING = (CW - 2 * CROSSING_MARGIN) / (NUM_CROSSINGS - 1);
        const CROSSING_X = [];
        for (let i = 0; i < NUM_CROSSINGS; i++) {
            CROSSING_X.push(CROSSING_MARGIN + i * CROSSING_SPACING);
        }

        // Service road extends from top to highway and from highway to bottom
        const SERVICE_TOP = 30;
        const SERVICE_BOTTOM = CH - 30;

        const canvas = document.getElementById('sim-canvas');
        const ctx = canvas.getContext('2d');

        let ws = null;
        let latestState = null;

        // ── API Calls ───────────────────────────────────────────

        async function startSim() {
            try {
                const res = await fetch(`${API_BASE}/api/simulation/stage2/start`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        config: {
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
                const res = await fetch(`${API_BASE}/api/simulation/stage2/pause`, { method: 'POST' });
                const data = await res.json();
                log(`⏸ ${data.message}`);
            } catch (e) { log(`❌ ${e.message}`); }
        }

        async function stopSim() {
            try {
                const res = await fetch(`${API_BASE}/api/simulation/stage2/stop`, { method: 'POST' });
                const data = await res.json();
                log(`⏹ ${data.message}`);
                if (ws) { ws.close(); ws = null; }
                latestState = null;
                drawFrame(null);
            } catch (e) { log(`❌ ${e.message}`); }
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

            ws.onopen = () => log('🟢 Connected to highway simulation');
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

            document.getElementById('stat-tick').textContent = state.tick;
            document.getElementById('stat-active').textContent = state.stats.active_vehicles;
            document.getElementById('stat-spawned').textContent = state.stats.total_spawned;
            document.getElementById('stat-passed').textContent = state.stats.total_passed;
            document.getElementById('stat-wait').textContent = state.stats.avg_wait_time + 's';

            // Highway stats
            document.getElementById('stat-hwy-spawned').textContent = state.stats.highway_spawned || 0;
            document.getElementById('stat-hwy-passed').textContent = state.stats.highway_passed || 0;
            document.getElementById('stat-hwy-wait').textContent = (state.stats.highway_avg_wait || 0) + 's';

            // Service stats
            document.getElementById('stat-svc-spawned').textContent = state.stats.service_spawned || 0;
            document.getElementById('stat-svc-passed').textContent = state.stats.service_passed || 0;
            document.getElementById('stat-svc-wait').textContent = (state.stats.service_avg_wait || 0) + 's';

            // Update signal chips and queues
            updateSignals(state);
            updateQueues(state);
        }

        function updateSignals(state) {
            const container = document.getElementById('signals-container');
            let html = '';
            for (let i = 0; i < NUM_CROSSINGS; i++) {
                const cid = `crossing_${i}`;
                const inter = state.intersections?.[cid];
                if (!inter) continue;

                html += `<div class="crossing-label">Crossing ${i + 1}</div><div class="signals-row">`;
                const dirs = ['highway_east', 'highway_west', 'service_north', 'service_south'];
                const labels = ['HWY→', 'HWY←', 'SVC↓', 'SVC↑'];
                for (let j = 0; j < dirs.length; j++) {
                    const sig = inter.signals[dirs[j]];
                    const lightClass = sig ? sig.state : 'off';
                    const tmr = sig && sig.timer > 0 ? sig.timer + 's' : '';
                    html += `<div class="signal-chip"><div class="dir">${labels[j]}</div><div class="mini-light ${lightClass}"></div><div class="timer">${tmr}</div></div>`;
                }
                html += '</div>';
            }
            container.innerHTML = html;
        }

        function updateQueues(state) {
            const container = document.getElementById('queue-container');
            let html = '';
            for (let i = 0; i < NUM_CROSSINGS; i++) {
                const cid = `crossing_${i}`;
                const inter = state.intersections?.[cid];
                if (!inter) continue;

                const hE = inter.lanes?.highway_east?.queue_length || 0;
                const hW = inter.lanes?.highway_west?.queue_length || 0;
                const sN = inter.lanes?.service_north?.queue_length || 0;
                const sS = inter.lanes?.service_south?.queue_length || 0;

                html += `<div class="stat-row"><span class="stat-label">C${i + 1} Hwy</span><span class="stat-value highway">${hE + hW}</span></div>`;
                html += `<div class="stat-row"><span class="stat-label">C${i + 1} Svc</span><span class="stat-value service">${sN + sS}</span></div>`;
            }
            container.innerHTML = html;
        }

        // ── Canvas Rendering ────────────────────────────────────

        function drawFrame(state) {
            ctx.clearRect(0, 0, CW, CH);

            // Background — dark green (grass/terrain)
            ctx.fillStyle = '#2d5a27';
            ctx.fillRect(0, 0, CW, CH);

            drawRoads(state);
            drawIntersections(state);

            if (state) {
                drawSignalPoles(state);
                drawVehicles(state);
            }
        }

        function drawRoads(state) {
            // ── Highway (2 lanes, horizontal, full width) ──
            ctx.fillStyle = '#333842';
            ctx.fillRect(0, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2, CW, HIGHWAY_TOTAL_H);

            // Highway lane divider (dashed white)
            ctx.strokeStyle = '#ffffff66';
            ctx.lineWidth = 2;
            ctx.setLineDash([14, 10]);
            ctx.beginPath();
            ctx.moveTo(0, HIGHWAY_Y);
            ctx.lineTo(CW, HIGHWAY_Y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Highway edge lines (solid white)
            ctx.strokeStyle = '#ffffff44';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);
            ctx.lineTo(CW, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2);
            ctx.lineTo(CW, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2);
            ctx.stroke();

            // ── Service Roads (vertical, at each crossing) ──
            for (let i = 0; i < NUM_CROSSINGS; i++) {
                const cx = CROSSING_X[i];

                // Draw service road (above and below highway)
                ctx.fillStyle = '#333842';
                // Top segment
                ctx.fillRect(cx - SERVICE_ROAD_W / 2, SERVICE_TOP, SERVICE_ROAD_W, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - SERVICE_TOP);
                // Bottom segment
                ctx.fillRect(cx - SERVICE_ROAD_W / 2, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2, SERVICE_ROAD_W, SERVICE_BOTTOM - HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);

                // Service road lane divider (dashed)
                ctx.strokeStyle = '#ffffff44';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([8, 6]);
                // Top segment
                ctx.beginPath();
                ctx.moveTo(cx, SERVICE_TOP);
                ctx.lineTo(cx, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);
                ctx.stroke();
                // Bottom segment
                ctx.beginPath();
                ctx.moveTo(cx, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2);
                ctx.lineTo(cx, SERVICE_BOTTOM);
                ctx.stroke();
                ctx.setLineDash([]);

                // ── Road color overlay (signal-based) ──
                if (state) {
                    const cid = `crossing_${i}`;
                    const inter = state.intersections?.[cid];
                    if (inter) {
                        const hwyState = inter.signals?.highway_east?.state || 'red';
                        const svcState = inter.signals?.service_north?.state || 'red';

                        // Highway overlay at this crossing
                        const hwyOverlay = hwyState === 'green' ? 'rgba(34,197,94,0.15)' :
                            hwyState === 'yellow' ? 'rgba(234,179,8,0.15)' : 'rgba(239,68,68,0.15)';
                        ctx.fillStyle = hwyOverlay;
                        ctx.fillRect(cx - SERVICE_ROAD_W / 2 - 30, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2, SERVICE_ROAD_W + 60, HIGHWAY_TOTAL_H);

                        // Service road overlays
                        const svcOverlay = svcState === 'green' ? 'rgba(34,197,94,0.18)' :
                            svcState === 'yellow' ? 'rgba(234,179,8,0.18)' : 'rgba(239,68,68,0.18)';
                        // Top service
                        ctx.fillStyle = svcOverlay;
                        ctx.fillRect(cx - SERVICE_ROAD_W / 2, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - 60, SERVICE_ROAD_W, 60);
                        // Bottom service
                        ctx.fillRect(cx - SERVICE_ROAD_W / 2, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2, SERVICE_ROAD_W, 60);
                    }
                }

                // Stop lines for service roads
                ctx.strokeStyle = '#ffffffcc';
                ctx.lineWidth = 2.5;
                // Top service stop line (vehicles coming from top, stop before highway)
                const topStopY = HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - 4;
                ctx.beginPath();
                ctx.moveTo(cx - SERVICE_ROAD_W / 2, topStopY);
                ctx.lineTo(cx + SERVICE_ROAD_W / 2, topStopY);
                ctx.stroke();

                // Bottom service stop line
                const botStopY = HIGHWAY_Y + HIGHWAY_TOTAL_H / 2 + 4;
                ctx.beginPath();
                ctx.moveTo(cx - SERVICE_ROAD_W / 2, botStopY);
                ctx.lineTo(cx + SERVICE_ROAD_W / 2, botStopY);
                ctx.stroke();

                // Highway stop lines at this crossing (vehicles stop before service road)
                // East-bound stop line (left of crossing)
                ctx.beginPath();
                ctx.moveTo(cx - SERVICE_ROAD_W / 2 - 4, HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);
                ctx.lineTo(cx - SERVICE_ROAD_W / 2 - 4, HIGHWAY_Y);
                ctx.stroke();
                // West-bound stop line (right of crossing)
                ctx.beginPath();
                ctx.moveTo(cx + SERVICE_ROAD_W / 2 + 4, HIGHWAY_Y);
                ctx.lineTo(cx + SERVICE_ROAD_W / 2 + 4, HIGHWAY_Y + HIGHWAY_TOTAL_H / 2);
                ctx.stroke();
            }

            // Highway direction arrows
            ctx.fillStyle = '#ffffff44';
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('→ EAST', 60, HIGHWAY_Y - 6);
            ctx.fillText('← WEST', 60, HIGHWAY_Y + 16);
            ctx.fillText('→ EAST', CW - 60, HIGHWAY_Y - 6);
            ctx.fillText('← WEST', CW - 60, HIGHWAY_Y + 16);
        }

        function drawIntersections(state) {
            // Junction boxes where roads cross
            for (let i = 0; i < NUM_CROSSINGS; i++) {
                const cx = CROSSING_X[i];
                ctx.fillStyle = '#2a2e36';
                ctx.fillRect(
                    cx - SERVICE_ROAD_W / 2,
                    HIGHWAY_Y - HIGHWAY_TOTAL_H / 2,
                    SERVICE_ROAD_W,
                    HIGHWAY_TOTAL_H
                );

                // Crossing label
                ctx.fillStyle = '#ffffff33';
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText(`C${i + 1}`, cx, HIGHWAY_Y + 3);
            }
        }

        function drawSignalPoles(state) {
            for (let i = 0; i < NUM_CROSSINGS; i++) {
                const cx = CROSSING_X[i];
                const cid = `crossing_${i}`;
                const inter = state.intersections?.[cid];
                if (!inter) continue;

                const signalColors = {
                    green: '#22c55e',
                    yellow: '#eab308',
                    red: '#ef4444',
                };

                // 4 signal poles per crossing (at each corner)
                const polePositions = [
                    // Top-left: controls service_south (vehicles coming from top)
                    { x: cx - SERVICE_ROAD_W / 2 - 14, y: HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - 8, dir: 'service_south' },
                    // Top-right: controls highway_east
                    { x: cx + SERVICE_ROAD_W / 2 + 14, y: HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - 8, dir: 'highway_east' },
                    // Bottom-left: controls highway_west
                    { x: cx - SERVICE_ROAD_W / 2 - 14, y: HIGHWAY_Y + HIGHWAY_TOTAL_H / 2 + 8, dir: 'highway_west' },
                    // Bottom-right: controls service_north (vehicles coming from bottom)
                    { x: cx + SERVICE_ROAD_W / 2 + 14, y: HIGHWAY_Y + HIGHWAY_TOTAL_H / 2 + 8, dir: 'service_north' },
                ];

                for (const pole of polePositions) {
                    const sig = inter.signals[pole.dir];
                    if (!sig) continue;
                    const activeColor = signalColors[sig.state] || '#666';

                    // Draw pole
                    ctx.strokeStyle = '#555';
                    ctx.lineWidth = 2;
                    const poleH = 28;
                    const poleTop = pole.y < HIGHWAY_Y ? pole.y - poleH : pole.y;
                    const poleBot = pole.y < HIGHWAY_Y ? pole.y : pole.y + poleH;

                    ctx.beginPath();
                    ctx.moveTo(pole.x, poleBot);
                    ctx.lineTo(pole.x, poleTop);
                    ctx.stroke();

                    // Draw signal housing
                    const housingW = 10;
                    const housingH = 22;
                    const housingY = poleTop;
                    ctx.fillStyle = '#1a1a1a';
                    ctx.fillRect(pole.x - housingW / 2, housingY, housingW, housingH);
                    ctx.strokeStyle = '#333';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(pole.x - housingW / 2, housingY, housingW, housingH);

                    // 3 lights
                    const lightR = 3;
                    const lightSpacing = housingH / 4;
                    const lights = [
                        { color: sig.state === 'red' ? '#ef4444' : '#3a1515', y: housingY + lightSpacing },
                        { color: sig.state === 'yellow' ? '#eab308' : '#3a3515', y: housingY + lightSpacing * 2 },
                        { color: sig.state === 'green' ? '#22c55e' : '#153a15', y: housingY + lightSpacing * 3 },
                    ];

                    for (const light of lights) {
                        ctx.beginPath();
                        ctx.arc(pole.x, light.y, lightR, 0, Math.PI * 2);
                        ctx.fillStyle = light.color;
                        ctx.fill();

                        // Glow for active light
                        if (light.color === activeColor) {
                            ctx.beginPath();
                            ctx.arc(pole.x, light.y, lightR + 3, 0, Math.PI * 2);
                            ctx.fillStyle = activeColor + '33';
                            ctx.fill();
                        }
                    }

                    // Timer text
                    if (sig.timer > 0) {
                        ctx.fillStyle = '#fff';
                        ctx.font = 'bold 8px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        const timerY = pole.y < HIGHWAY_Y ? poleTop - 8 : poleBot + 8;
                        ctx.fillText(sig.timer, pole.x, timerY);
                    }
                }
            }
        }

        function drawVehicles(state) {
            if (!state.vehicles) return;

            for (const [vid, v] of Object.entries(state.vehicles)) {
                const dir = v.direction;
                const crossingIdx = parseInt(v.crossing_id.replace('crossing_', ''));
                const cx = CROSSING_X[crossingIdx] || CROSSING_X[0];

                let x, y;
                const pastIntersection = v.position > LANE_LENGTH;
                const progress = pastIntersection
                    ? (v.position - LANE_LENGTH) / LANE_LENGTH
                    : v.position / LANE_LENGTH;

                if (dir === 'highway_east') {
                    // Eastbound — top lane of highway
                    y = HIGHWAY_Y - HIGHWAY_LANE_H / 2;
                    if (!pastIntersection) {
                        // Approaching crossing from the left
                        x = cx - SERVICE_ROAD_W / 2 - (1 - progress) * (cx - SERVICE_ROAD_W / 2);
                    } else {
                        // Past crossing, moving right
                        const exitDist = cx + SERVICE_ROAD_W / 2;
                        x = exitDist + progress * (CW - exitDist);
                    }
                } else if (dir === 'highway_west') {
                    // Westbound — bottom lane of highway
                    y = HIGHWAY_Y + HIGHWAY_LANE_H / 2;
                    if (!pastIntersection) {
                        x = cx + SERVICE_ROAD_W / 2 + (1 - progress) * (CW - cx - SERVICE_ROAD_W / 2);
                    } else {
                        x = cx - SERVICE_ROAD_W / 2 - progress * (cx - SERVICE_ROAD_W / 2);
                    }
                } else if (dir === 'service_south') {
                    // Coming from top, moving down
                    x = cx + SERVICE_LANE_W / 2;
                    const topLaneLen = HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - SERVICE_TOP;
                    if (!pastIntersection) {
                        y = SERVICE_TOP + progress * topLaneLen;
                    } else {
                        y = HIGHWAY_Y + HIGHWAY_TOTAL_H / 2 + progress * (SERVICE_BOTTOM - HIGHWAY_Y - HIGHWAY_TOTAL_H / 2);
                    }
                } else if (dir === 'service_north') {
                    // Coming from bottom, moving up
                    x = cx - SERVICE_LANE_W / 2;
                    const botLaneLen = SERVICE_BOTTOM - HIGHWAY_Y - HIGHWAY_TOTAL_H / 2;
                    if (!pastIntersection) {
                        y = SERVICE_BOTTOM - progress * botLaneLen;
                    } else {
                        y = HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - progress * (HIGHWAY_Y - HIGHWAY_TOTAL_H / 2 - SERVICE_TOP);
                    }
                }

                // Skip off-screen
                if (x < -15 || x > CW + 15 || y < -15 || y > CH + 15) continue;

                // Vehicle color
                const isHighway = dir.startsWith('highway');
                let color = isHighway ? '#60a5fa' : '#f59e0b';  // blue=highway, orange=service
                if (v.is_waiting) {
                    if (v.wait_ticks > 20) {
                        color = '#ef4444';  // red = long wait
                    } else if (v.is_waiting) {
                        color = isHighway ? '#818cf8' : '#fb923c';  // lighter when waiting
                    }
                }

                // Draw vehicle
                ctx.fillStyle = color;
                if (isHighway) {
                    ctx.fillRect(x - 7, y - 4, 14, 8);  // horizontal rectangle
                } else {
                    ctx.fillRect(x - 4, y - 7, 8, 14);  // vertical rectangle
                }

                // Headlights for highway vehicles
                if (isHighway) {
                    ctx.fillStyle = '#ffffff88';
                    if (dir === 'highway_east') {
                        ctx.fillRect(x + 6, y - 2, 2, 4);
                    } else {
                        ctx.fillRect(x - 8, y - 2, 2, 4);
                    }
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
        log('Ready. Click Start to begin highway simulation.');
    
    
    // Auto-attach to window for inline handlers
    // You may need to manually fix this part later
  }, []);

  return (
    <div className="stage2-container">
      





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
            <a href="/problem" className="nav-link">Problem</a>
            <a href="/stage1" className="nav-link">Solution Stage 1</a>
            <a href="/stage2" className="nav-link active">Solution Stage 2</a>
            <a href="/ambulance" className="nav-link">Ambulance</a>
        </div>
    </nav>

    <p className="subtitle">Highway + Service Roads — Priority-Based Smart Signals</p>

    {/* Legend */}
    <div className="legend">
        <div className="legend-item">
            <div className="legend-color" style={{ background: '#22c55e55', border: '1px solid #22c55e' }}></div>
            <span>Green (Go)</span>
        </div>
        <div className="legend-item">
            <div className="legend-color" style={{ background: '#ef444455', border: '1px solid #ef4444' }}></div>
            <span>Red (Stop)</span>
        </div>
        <div className="legend-item">
            <div className="legend-color" style={{ background: '#60a5fa', borderRadius: '50%', width: '10px', height: '10px' }}></div>
            <span>Highway</span>
        </div>
        <div className="legend-item">
            <div className="legend-color" style={{ background: '#f59e0b', borderRadius: '50%', width: '10px', height: '10px' }}></div>
            <span>Service</span>
        </div>
    </div>

    <div className="main-layout">
        {/* Left Panel: Controls */}
        <div className="panel">
            <h3>Controls</h3>
            <div className="buttons-row">
                <button className="btn btn-start" onClick={() => { window.startSim(); if (typeof startSim() !== "undefined") startSim()(); else { try { eval("startSim()"); } catch(e){} } }}>▶ Start</button>
                <button className="btn btn-pause" onClick={() => { window.pauseSim(); if (typeof pauseSim() !== "undefined") pauseSim()(); else { try { eval("pauseSim()"); } catch(e){} } }}>⏸ Pause</button>
                <button className="btn btn-stop" onClick={() => { window.stopSim(); if (typeof stopSim() !== "undefined") stopSim()(); else { try { eval("stopSim()"); } catch(e){} } }}>⏹ Stop</button>
            </div>

            <div className="control-group">
                <label>Simulation Speed <span className="value" id="speed-val">1.0x</span></label>
                <input type="range" min="0.5" max="5" step="0.5" value="1" id="speed-slider"
                    onInput={(e) => { window.event = e; try { eval(`setSpeed(this.value)`.replace(/this\.value/g, e.target.value)); } catch(e){} }} />
            </div>

            <div className="control-group">
                <label>Spawn Rate <span className="value" id="spawn-val">0.40</span></label>
                <input type="range" min="0.05" max="1.0" step="0.05" value="0.4" id="spawn-slider"
                    onInput={(e) => { window.event = e; try { eval(`setSpawnRate(this.value)`.replace(/this\.value/g, e.target.value)); } catch(e){} }} />
            </div>

            <h3>Crossing Signals</h3>
            <div id="signals-container"></div>

            <div className="log-area" id="log"></div>
        </div>

        {/* Canvas */}
        <canvas id="sim-canvas" width="1100" height="500"></canvas>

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

            <h3 style={{ marginTop: '12px' }}>Highway Stats</h3>
            <div className="stat-row">
                <span className="stat-label">🛣️ Spawned</span>
                <span className="stat-value highway" id="stat-hwy-spawned">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">🛣️ Passed</span>
                <span className="stat-value highway" id="stat-hwy-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">🛣️ Avg Wait</span>
                <span className="stat-value highway" id="stat-hwy-wait">0.0s</span>
            </div>

            <h3 style={{ marginTop: '12px' }}>Service Road Stats</h3>
            <div className="stat-row">
                <span className="stat-label">🔀 Spawned</span>
                <span className="stat-value service" id="stat-svc-spawned">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">🔀 Passed</span>
                <span className="stat-value service" id="stat-svc-passed">0</span>
            </div>
            <div className="stat-row">
                <span className="stat-label">🔀 Avg Wait</span>
                <span className="stat-value service" id="stat-svc-wait">0.0s</span>
            </div>

            <h3 style={{ marginTop: '12px' }}>Queue Lengths</h3>
            <div id="queue-container"></div>
        </div>
    </div>

    



    </div>
  );
}
