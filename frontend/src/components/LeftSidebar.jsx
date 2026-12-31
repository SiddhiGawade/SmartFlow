import { Link } from 'react-router-dom';

import logo from '../assets/LOGO.png';
import './LeftSidebar.css';

const PAGES = [
  { id: 'home', path: '/', name: 'Home' },
  { id: 'problem', path: '/problem', name: 'Problem' },
  { id: 'stage1', path: '/stage1', name: 'Solution Stage 1' },
  { id: 'stage2', path: '/stage2', name: 'Solution Stage 2' },
  { id: 'ambulance', path: '/ambulance', name: 'Ambulance' },
  { id: 'analytics', path: '/analytics', name: '📊 Analytics' },
];

export default function LeftSidebar({ isOpen, toggleSidebar, activePage }) {
  return (
    <>
      <button
        className={`left-sidebar-toggle-btn ${isOpen ? 'open' : 'closed'}`}
        onClick={toggleSidebar}
        aria-label="Menu"
        aria-expanded={isOpen}
      >
        ☰
      </button>

      <nav className={`sidebar left-sidebar ${isOpen ? '' : 'closed'}`} inert={!isOpen}>
        <div className="nav-brand">
          <img src={logo} alt="SmartFlow" />
        </div>
        <div className="nav-links">
          {PAGES.map(({ id, path, name }) => (
            <Link key={id} to={path} className={`nav-link ${id === activePage ? 'active' : ''}`}>
              {name}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
