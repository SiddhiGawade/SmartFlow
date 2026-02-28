import React, { useState } from 'react';
import './Problem.css';
import ProblemTrafficScene from '../components/ProblemTrafficScene';
import logo from '../assets/LOGO.png';

export default function Problem() {
  const [view, setView] = useState("top");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false); // Closed by default

  const [trafficStats, setTrafficStats] = useState({
    timer: 0,
    phase: "North-South",  
    densityNS: 0,
    densityEW: 0
  });

  return (
    <div className="stage1-container">
      {/* Left Sidebar Toggle Button */}
      <button 
        className={`left-sidebar-toggle-btn ${leftSidebarOpen ? 'open' : 'closed'}`}
        onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
      >
        ☰
      </button>

      {/* Sidebar / Navbar */}
      <nav className={`sidebar ${leftSidebarOpen ? '' : 'closed'}`}>
          <div className="nav-brand">
              <img src={logo} alt="SmartFlow Logo" style={{ maxWidth: '180px', height: 'auto' }} />
          </div>
          <div className="nav-links">
              <a href="/" className="nav-link">Home</a>
              <a href="/problem" className="nav-link active">Problem</a>
              <a href="/stage1" className="nav-link">Solution Stage 1</a>
              <a href="/stage2" className="nav-link">Solution Stage 2</a>
              <a href="/ambulance" className="nav-link">Ambulance</a>
          </div>
      </nav>

      <div className="content-area">
          <div style={{ flex: 1, width: "100%", position: "relative" }}>
            {/* Wasted Time Dashboard Overlay */}
            {trafficStats.phase === 'East-West' && trafficStats.densityEW === 0 && trafficStats.timer < 12 && (
              <div className="wasted-time-toast">
                 ⚠️ WASTED GREEN TIME: {trafficStats.timer}s ⚠️<br/>
                 <span style={{ fontSize: "0.9rem", fontWeight: "normal"}}>No cars in East/West lane!</span>
              </div>
            )}

            <ProblemTrafficScene view={view} onStatsUpdate={setTrafficStats} />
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
              <h3 className="controls-title" style={{color: '#e63946', borderColor: '#e63946'}}>The Problem</h3>
              <p style={{ fontSize: '0.85rem', color: '#666', marginBottom: '10px' }}>
                Traditional traffic lights use fixed timers, leading to wasted green time when lanes are empty, while heavily congested lanes suffer long waits on red.
              </p>
              
              <div className="control-section smart-stats-panel" style={{borderColor: '#e63946'}}>
                  <h4 style={{color: '#e63946'}}>Inefficient Fixed Timing</h4>
                  <div className="stat-box">
                      <span className="stat-label">Current Phase:</span>
                      <span className={`stat-value phase-${trafficStats.phase === 'North-South' ? 'ns' : 'ew'}`}>
                          {trafficStats.phase}
                      </span>
                  </div>
                  <div className="stat-box">
                      <span className="stat-label">Fixed Timer:</span>
                      <span className="stat-value timer-value" style={{color: '#e63946'}}>{trafficStats.timer}s</span>
                  </div>
                  <div className="stat-box density-box">
                      <span className="stat-label">Queue (N-S):</span>
                      <span className="stat-value" style={{border: '1px solid #e63946'}}>{trafficStats.densityNS} cars waiting</span>
                  </div>
                  <div className="stat-box density-box">
                      <span className="stat-label">Queue (E-W):</span>
                      <span className="stat-value">{trafficStats.densityEW} cars waiting</span>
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
