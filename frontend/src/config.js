// Set VITE_BACKEND_URL to use another backend (see frontend/.env.example).
const DEFAULT_BACKEND = import.meta.env.DEV
  ? 'http://127.0.0.1:8000'
  : 'https://smartflow-backend-tcw8.onrender.com';

export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || DEFAULT_BACKEND).replace(/\/+$/, '');
export const WEBSOCKET_URL = BACKEND_URL.replace(/^http/, 'ws');
