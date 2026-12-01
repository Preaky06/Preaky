// @ts-check
/**
 * Point d'entrée du service (Render ou toute machine Node 22) :
 *   npm run build:web   # génère dist/ (version web)
 *   npm run serve       # sert dist/ et le relais temps réel /ws sur $PORT
 */
import { fileURLToPath } from 'node:url';
import { createLesInterditsServer } from './relay.mjs';

const port = Number(process.env.PORT ?? 10000);
const staticDir = process.env.STATIC_DIR ?? fileURLToPath(new URL('../dist', import.meta.url));

const app = createLesInterditsServer({ staticDir });
app.server.listen(port, '0.0.0.0', () => {
  console.info(`[les-interdits] web + relais temps réel sur le port ${port} (fichiers : ${staticDir})`);
});

const shutdown = () => {
  app.close().then(() => process.exit(0), () => process.exit(1));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
