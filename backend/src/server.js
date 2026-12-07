/* Starts the backend: `npm start` (PORT and HOST from the environment or .env; default 127.0.0.1:8790). */
import { createApp } from './app.js';
import { ConfigError, loadEnvFile } from './config.js';

loadEnvFile();
let app;
try { app = createApp(process.env); }
catch (e) { if (e instanceof ConfigError) { console.error('configuration: ' + e.message); process.exit(2); } throw e; }
const { cfg } = app.locals;
const server = app.listen(cfg.port, cfg.host, () => {
  console.log(`Elenor backend on http://${cfg.host}:${cfg.port}/  (admin: /admin, tour: ${cfg.tourDir || 'not served'})`);
});
server.keepAliveTimeout = 65000;   // longer than the usual proxy idle timeout, so Caddy / nginx reuse connections
const stop = () => server.close(() => { app.locals.db.close(); process.exit(0); });
process.on('SIGTERM', stop); process.on('SIGINT', stop);
