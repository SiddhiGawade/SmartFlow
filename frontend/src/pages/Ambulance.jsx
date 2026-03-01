import React, { useState } from 'react';
import './Stage1.css';
import AmbulanceTrafficScene from '../components/AmbulanceTrafficScene';
import LeftSidebar from '../components/LeftSidebar';
import RightSidebar from '../components/RightSidebar';

export default function Ambulance() {
  const [view, setView] = useState("top");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false);
  const [simulationStatus, setSimulationStatus] = useState("stopped");

  // Placeholders for traffic stats that will be updated by TrafficScene later
  const [trafficStats, setTrafficStats] = useState({
    timer: 0,
    phase: "North-South",  // or "East-West"
    densityNS: 0,
    densityEW: 0
  });

  return (
    <div className="stage1-container">
      <LeftSidebar 
        isOpen={leftSidebarOpen} 
        toggleSidebar={() => setLeftSidebarOpen(!leftSidebarOpen)} 
        activePage="ambulance" 
      />

      <div className="content-area">
          <div style={{ flex: 1, width: "100%", position: "relative" }}>
            <AmbulanceTrafficScene 
                view={view} 
                onStatsUpdate={setTrafficStats} 
                simulationStatus={simulationStatus}
            />
          </div>
      </div>

      <RightSidebar 
        isOpen={sidebarOpen}
        toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        trafficStats={trafficStats}
        view={view}
        setView={setView}
        title="Ambulance Routing"
        simulationStatus={simulationStatus}
        setSimulationStatus={setSimulationStatus}
      />
    </div>
  );
}
