import { Link } from 'react-router-dom';

import '../components/PageMessage.css';

export default function NotFound() {
  return (
    <main className="page-message">
      <img className="page-message-signal" src="/icon.svg" alt="" />
      <h1>This road does not go anywhere</h1>
      <p>The page you are looking for does not exist, or it has moved.</p>
      <Link className="page-message-action" to="/">Back to SmartFlow</Link>
    </main>
  );
}
