import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';

import PageErrorBoundary from './components/PageErrorBoundary.jsx';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

// Each of these is downloaded only when it is opened, so the first page stays light
const Problem = lazy(() => import('./pages/Problem.jsx'));
const Stage1 = lazy(() => import('./pages/Stage1.jsx'));
const Stage2 = lazy(() => import('./pages/Stage2.jsx'));
const Ambulance = lazy(() => import('./pages/Ambulance.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));

const HOME_TITLE = 'SmartFlow: traffic lights that look before they change';
const TITLES = {
  '/': HOME_TITLE,
  '/problem': 'The problem | SmartFlow',
  '/stage1': 'One smart junction | SmartFlow',
  '/stage2': 'Highway | SmartFlow',
  '/ambulance': 'Ambulance priority | SmartFlow',
  '/analytics': 'Results | SmartFlow',
};

/** Sets the tab title and starts every page at the top, or at the part named in the address. */
function PageChange() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname.replace(/(.)\/+$/, '$1')] ?? 'Page not found | SmartFlow';
    const part = hash && document.getElementById(hash.slice(1));
    if (part) part.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <PageChange />
      <PageErrorBoundary>
        <Suspense fallback={<p className="page-message" role="status">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/problem" element={<Problem />} />
            <Route path="/stage1" element={<Stage1 />} />
            <Route path="/stage2" element={<Stage2 />} />
            <Route path="/ambulance" element={<Ambulance />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/about" element={<Navigate to="/#team" replace />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </PageErrorBoundary>
    </BrowserRouter>
  );
}
