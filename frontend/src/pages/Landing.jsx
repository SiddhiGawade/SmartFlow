import React, { useState, useEffect } from 'react';
import './Landing.css';
import logo from '../assets/LOGO2.png';

export default function Landing() {
  const [light, setLight] = useState('red');
  const [carMoved, setCarMoved] = useState(false);

  useEffect(() => {
    // Red to Yellow after 2 seconds
    const timer1 = setTimeout(() => {
      setLight('yellow');
    }, 2000);

    // Yellow to Green after 1 more second (total 3s)
    const timer2 = setTimeout(() => {
      setLight('green');
      setCarMoved(true);
    }, 3000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, []);

  return (
    <div className="landing-container">
      {/* Standalone Logo Top Left */}
      <img src={logo} alt="SmartFlow Logo" className="standalone-logo" />

      {/* Centered Pill Navigation Header */}
      <nav className="landing-navbar">
        <div className="landing-navbar-links">
          <a href="/">HOME</a>
          <a href="#about">ABOUT US</a>
        </div>
      </nav>

      {/* Gamified Background/Sky */}
      <div className="sky">
        <h1 className="pixel-title">SmartFlow</h1>
        <p className="pixel-subtitle">Traffic Optimizer</p>
        <button 
          className="start-btn" 
          onClick={() => { window.location.href = '/problem'; }}
        >
          START SIMULATION
        </button>
      </div>

      <div className="cityscape"></div>

      {/* Road Segment */}
      <div className="road-container">
        
        {/* Traffic Light on far side of road */}
        <div className="traffic-light-pole">
          <div className="traffic-light-box">
            <div className={`light red ${light === 'red' ? 'on' : ''}`}></div>
            <div className={`light yellow ${light === 'yellow' ? 'on' : ''}`}></div>
            <div className={`light green ${light === 'green' ? 'on' : ''}`}></div>
          </div>
        </div>

        <div className="road">
          <div className="lines"></div>
        </div>

        {/* Car */}
        <div className={`car ${carMoved ? 'drive' : ''}`}>
          <div className="car-roof"></div>
          <div className="car-body"></div>
          <div className="car-wheel wheel-left"></div>
          <div className="car-wheel wheel-right"></div>
        </div>
      </div>
    </div>
  );
}
