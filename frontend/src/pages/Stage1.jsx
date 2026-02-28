import React from 'react';
import './Stage1.css';
import TrafficScene from '../components/TrafficScene';

export default function Stage1() {
  return (
    <div className="stage1-container">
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
      <p className="subtitle">Smart Traffic Management Simulator — 3D Stage 1</p>

      <div style={{ height: "80vh", width: "100%", position: "relative" }}>
        <TrafficScene />
      </div>
    </div>
  );
}
