import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Problem from './pages/Problem';
import Stage1 from './pages/Stage1';
import Stage2 from './pages/Stage2';
import Ambulance from './pages/Ambulance';
import Analytics from './pages/Analytics';
import AboutUs from './pages/AboutUs';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/problem" element={<Problem />} />
        <Route path="/stage1" element={<Stage1 />} />
        <Route path="/stage2" element={<Stage2 />} />
        <Route path="/ambulance" element={<Ambulance />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/about" element={<AboutUs />} />
      </Routes>
    </Router>
  );
}

export default App;
