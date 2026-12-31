import './RightSidebar.css';

/** The panel with the controls and live figures. Its contents are `children`. */
export default function RightSidebar({ isOpen, toggleSidebar, title, alert = false, children }) {
  return (
    <>
      <button
        className={`right-sidebar-toggle-btn ${isOpen ? 'open' : 'closed'}`}
        onClick={toggleSidebar}
        aria-expanded={isOpen}
      >
        {isOpen ? '▶' : '◀'} Controls
      </button>

      <aside
        className={`right-sidebar ${isOpen ? '' : 'closed'} ${alert ? 'alert' : ''}`}
        inert={!isOpen}
      >
        <div className="controls-container">
          <h1 className="controls-title">{title}</h1>
          {children}
        </div>
      </aside>
    </>
  );
}
