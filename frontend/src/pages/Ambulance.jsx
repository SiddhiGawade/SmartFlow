import React, { useState } from 'react';
import './Stage1.css';
import AmbulanceTrafficScene from '../components/AmbulanceTrafficScene';
import logo from '../assets/LOGO.png';

export default function Ambulance() {
  const [view, setView] = useState("top");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Placeholders for traffic stats that will be updated by TrafficScene later
  const [trafficStats, setTrafficStats] = useState({
    timer: 0,
    phase: "North-South",  // or "East-West"
    densityNS: 0,
    densityEW: 0
  });

  return (
    <div className="stage1-container">
      {/* Sidebar / Navbar */}
      <nav className="sidebar">
          <div className="nav-brand">
              <img src={logo} alt="SmartFlow Logo" style={{ maxWidth: '180px', height: 'auto' }} />
          </div>
          <div className="nav-links">
              <a href="/" className="nav-link">Home</a>
              <a href="/problem" className="nav-link">Problem</a>
              <a href="/stage1" className="nav-link">Solution Stage 1</a>
              <a href="/stage2" className="nav-link">Solution Stage 2</a>
              <a href="/ambulance" className="nav-link active">Ambulance</a>
          </div>
      </nav>

      <div className="content-area">
          <div style={{ flex: 1, width: "100%", position: "relative" }}>
            <AmbulanceTrafficScene view={view} onStatsUpdate={setTrafficStats} />
          </div>
      </div>

      {/* Sidebar Toggle Button */}
      <button 
        className={`sidebar-toggle-btn ${sidebarOpen ? 'open' : 'closed'}`}
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        {sidebarOpen ? '▶' : '◀'} Controls
      </button>

      {/* Right Sidebar / Controls */}
      <aside className={`right-sidebar ${sidebarOpen ? '' : 'closed'}`}>
          <div className="controls-container">
              <h3 className="controls-title">Smart Control</h3>
              
              <div className="control-section smart-stats-panel">
                  <h4>Live Traffic Details</h4>
                  <div className="stat-box">
                      <span className="stat-label">Current Phase:</span>
                      <span className={`stat-value phase-${trafficStats.phase === 'North-South' ? 'ns' : 'ew'}`}>
                          {trafficStats.phase}
                      </span>
                  </div>
                  <div className="stat-box">
                      <span className="stat-label">Timer:</span>
                      <span className="stat-value timer-value">{trafficStats.timer}s</span>
                  </div>
                  <div className="stat-box density-box">
                      <span className="stat-label">Density (N-S):</span>
                      <span className="stat-value">{trafficStats.densityNS} cars</span>
                  </div>
                  <div className="stat-box density-box">
                      <span className="stat-label">Density (E-W):</span>
                      <span className="stat-value">{trafficStats.densityEW} cars</span>
                  </div>
              </div>

              <div className="control-section">
                  <h4>Simulation</h4>
                  <div className="btn-grid">
                      <button className="control-btn btn-start">Start</button>
                      <button className="control-btn btn-pause">Pause</button>
                      <button className="control-btn btn-stop">Stop</button>
                  </div>
              </div>

              <div className="control-section">
                  <h4>Camera View</h4>
                  <div className="btn-grid">
                      <button className={`control-btn btn-view ${view === "top" ? "active" : ""}`} onClick={() => setView("top")}>Top View</button>
                      <button className={`control-btn btn-view ${view === "side" ? "active" : ""}`} onClick={() => setView("side")}>Side View</button>
                  </div>
              </div>
          </div>
      </aside>
    </div>
  );
}
