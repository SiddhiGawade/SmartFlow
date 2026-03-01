import React, { useState, useEffect } from 'react';
import LeftSidebar from '../components/LeftSidebar';
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import './Analytics.css';

const flowData = [
  { time: '08:00', ewDensity: 65, nsDensity: 28 },
  { time: '08:15', ewDensity: 78, nsDensity: 32 },
  { time: '08:30', ewDensity: 85, nsDensity: 40 },
  { time: '08:45', ewDensity: 92, nsDensity: 45 },
  { time: '09:00', ewDensity: 110, nsDensity: 55 },
  { time: '09:15', ewDensity: 95, nsDensity: 48 },
  { time: '09:30', ewDensity: 82, nsDensity: 35 },
];

const efficiencyData = [
  { subject: 'Wait Times', A: 120, B: 60, fullMark: 150 },
  { subject: 'Throughput', A: 98, B: 130, fullMark: 150 },
  { subject: 'Fuel Gained', A: 86, B: 130, fullMark: 150 },
  { subject: 'CO2 Saved', A: 99, B: 140, fullMark: 150 },
  { subject: 'Safety', A: 85, B: 145, fullMark: 150 },
  { subject: 'Idle Time', A: 140, B: 50, fullMark: 150 },
];

// Easing function for smooth counting
const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

const AnimatedCounter = ({ endValue, duration = 2000, suffix = "", prefix = "", decimals = 0 }) => {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let startTimestamp = null;
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easedProgress = easeOutQuart(progress);
      setValue(easedProgress * endValue);
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };
    window.requestAnimationFrame(step);
  }, [endValue, duration]);

  return (
    <span>
      {prefix}{value.toFixed(decimals)}{suffix}
    </span>
  );
};

export default function Analytics() {
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false);

  return (
    <div className="analytics-container">
      <LeftSidebar 
        isOpen={leftSidebarOpen} 
        toggleSidebar={() => setLeftSidebarOpen(!leftSidebarOpen)} 
        activePage="analytics" 
      />

      <div className={`analytics-content ${leftSidebarOpen ? 'sidebar-open' : ''}`}>
        <header className="analytics-header">
          <h1>AI Command Center</h1>
          <p className="subtitle">Real-time system analytics and traffic optimization impact</p>
        </header>

        <main className="analytics-dashboard">
          
          {/* Top KPI Cards */}
          <section className="kpi-section">
            <div className="kpi-card glass">
              <div className="kpi-icon">⏱️</div>
              <div className="kpi-details">
                <h3>Avg. Wait Time Reduced</h3>
                <div className="kpi-value positive">
                  <AnimatedCounter endValue={42.8} decimals={1} suffix="%" />
                </div>
                <p>vs. traditional fixed unoptimized timers</p>
              </div>
            </div>

            <div className="kpi-card glass">
              <div className="kpi-icon">🌱</div>
              <div className="kpi-details">
                <h3>CO₂ Emissions Saved</h3>
                <div className="kpi-value positive">
                  <AnimatedCounter endValue={2.4} decimals={1} suffix=" Tons" />
                </div>
                <p>Derived from reduced engine idle time</p>
              </div>
            </div>

            <div className="kpi-card glass">
              <div className="kpi-icon">🚗</div>
              <div className="kpi-details">
                <h3>Traffic Throughput</h3>
                <div className="kpi-value positive">
                  <AnimatedCounter prefix="+" endValue={35} suffix="%" />
                </div>
                <p>Vehicles cleared per cycle on average</p>
              </div>
            </div>
          </section>

          {/* Charts Section */}
          <section className="charts-section">
            
            {/* Heatmap / Area Chart */}
            <div className="chart-card glass span-2">
              <div className="chart-header">
                <h3>🚦 Congestion Heatmap (EW vs NS)</h3>
                <span className="live-badge">Live Updates</span>
              </div>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={flowData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorEw" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f4a261" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#f4a261" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorNs" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dda15e" opacity={0.3} />
                    <XAxis dataKey="time" stroke="#432818" />
                    <YAxis stroke="#432818" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#ffffff', border: '2px solid #dda15e', borderRadius: '12px', color: '#283618' }}
                      itemStyle={{ color: '#283618', fontWeight: 600 }}
                    />
                    <Area type="monotone" dataKey="ewDensity" name="East-West (v/h)" stroke="#f4a261" fillOpacity={1} fill="url(#colorEw)" />
                    <Area type="monotone" dataKey="nsDensity" name="North-South (v/h)" stroke="#52b788" fillOpacity={1} fill="url(#colorNs)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Radar Chart */}
            <div className="chart-card glass">
              <div className="chart-header">
                <h3>⚡ AI Efficiency Matrix</h3>
              </div>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={efficiencyData}>
                    <PolarGrid stroke="#dda15e" opacity={0.4} />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#432818', fontSize: 12, fontWeight: 600 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 150]} tick={false} axisLine={false} />
                    <Radar name="Traditional" dataKey="A" stroke="#e63946" fill="#e63946" fillOpacity={0.3} />
                    <Radar name="SmartFlow AI" dataKey="B" stroke="#52b788" fill="#52b788" fillOpacity={0.6} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#ffffff', border: '2px solid #dda15e', borderRadius: '12px', color: '#283618' }}
                      itemStyle={{ color: '#283618', fontWeight: 600 }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="radar-legend">
                <span className="legend-item"><span className="dot traditional"></span> Traditional</span>
                <span className="legend-item"><span className="dot ai"></span> SmartFlow AI</span>
              </div>
            </div>
            
          </section>

        </main>
      </div>
    </div>
  );
}
