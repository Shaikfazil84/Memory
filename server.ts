import http from 'node:http';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { CoupleStore, createDatabase } from './server/db';
import { RealtimeHub } from './server/ws';
import { createApiRouter } from './server/routes';

dotenv.config();

async function main() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const dbPath = path.resolve(process.cwd(), 'data', 'forever_home.db');
  const db = createDatabase(dbPath);
  const store = new CoupleStore(db);

  const server = http.createServer(app);
  const hub = new RealtimeHub(server, store);

  app.use('/api', createApiRouter(store, hub));

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Our Forever Home server listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
