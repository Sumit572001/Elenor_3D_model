import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/tour.css';

/* Service addresses. config.js (served by the backend, or edited on a static host) sets them without a rebuild;
   the build-time variables are the fallback for hosts that cannot serve that file. */
if (!window.ELENOR_CONFIG) {
  window.ELENOR_CONFIG = { booking: import.meta.env.VITE_BOOKING_ENDPOINT || '', inventory: import.meta.env.VITE_INVENTORY_ENDPOINT || '' };
}

// No <StrictMode>: it runs effects twice in development, and the tour's engine (one WebGL context, one frame loop) must start once.
createRoot(document.getElementById('root')).render(<App />);
