import React from 'react';
import './RightSidebar.css';

export default function RightSidebar({ 
    isOpen, 
    toggleSidebar, 
    trafficStats, 
    view, 
    setView,
    title = "Smart Control",
    simulationStatus,
    setSimulationStatus
}) {
    return (
        <>
            {/* Sidebar Toggle Button */}
            <button 
                className={`right-sidebar-toggle-btn ${isOpen ? 'open' : 'closed'}`}
                onClick={toggleSidebar}
            >
                {isOpen ? '▶' : '◀'} Controls
            </button>

            {/* Right Sidebar / Controls */}
            <aside className={`right-sidebar ${isOpen ? '' : 'closed'}`}>
                <div className="controls-container">
                    <h3 className="controls-title">{title}</h3>
                    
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
                            <button className={`control-btn btn-start ${simulationStatus === 'running' ? 'active' : ''}`} onClick={() => setSimulationStatus('running')}>Start</button>
                            <button className={`control-btn btn-pause ${simulationStatus === 'paused' ? 'active' : ''}`} onClick={() => setSimulationStatus('paused')}>Pause</button>
                            <button className={`control-btn btn-stop ${simulationStatus === 'stopped' ? 'active' : ''}`} onClick={() => setSimulationStatus('stopped')}>Stop</button>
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
        </>
    );
}
