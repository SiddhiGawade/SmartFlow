import React, { useState } from 'react';
import './Stage1.css';
import TrafficScene from '../components/TrafficScene';
import logo from '../assets/LOGO.png';

export default function Stage1() {
  const [view, setView] = useState("top");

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
              <a href="/stage1" className="nav-link active">Solution Stage 1</a>
              <a href="/stage2" className="nav-link">Solution Stage 2</a>
          </div>
      </nav>

      <div className="content-area">
          <div style={{ flex: 1, width: "100%", position: "relative" }}>
            <TrafficScene view={view} />
          </div>
      </div>

      {/* Right Sidebar / Controls */}
      <aside className="right-sidebar">
          <div className="controls-container">
              <h3 className="controls-title">Controls</h3>
              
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
