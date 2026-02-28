import React from 'react';
import './LeftSidebar.css';
import logo from '../assets/LOGO.png';

export default function LeftSidebar({ isOpen, toggleSidebar, activePage }) {
  return (
    <>
      {/* Left Sidebar Toggle Button */}
      <button 
        className={`left-sidebar-toggle-btn ${isOpen ? 'open' : 'closed'}`}
        onClick={toggleSidebar}
      >
        ☰
      </button>

      {/* Sidebar / Navbar */}
      <nav className={`sidebar left-sidebar ${isOpen ? '' : 'closed'}`}>
          <div className="nav-brand">
              <img src={logo} alt="SmartFlow Logo" style={{ maxWidth: '180px', height: 'auto', marginLeft : '30px', marginTop : '20px'  }} />
          </div>
          <div className="nav-links">
              <a href="/" className="nav-link">Home</a>
              <a href="/problem" className={`nav-link ${activePage === 'problem' ? 'active' : ''}`}>Problem</a>
              <a href="/stage1" className={`nav-link ${activePage === 'stage1' ? 'active' : ''}`}>Solution Stage 1</a>
              <a href="/stage2" className={`nav-link ${activePage === 'stage2' ? 'active' : ''}`}>Solution Stage 2</a>
              <a href="/ambulance" className={`nav-link ${activePage === 'ambulance' ? 'active' : ''}`}>Ambulance</a>
              <a href="/analytics" className={`nav-link ${activePage === 'analytics' ? 'active' : ''}`}>📊 Analytics</a>
          </div>
      </nav>
    </>
  );
}
