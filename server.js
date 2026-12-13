import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.js';
import { initDatabase } from './server/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const MONGO_DATA_DIR = process.env.MONGO_DATA_DIR?.trim() || path.join(__dirname, 'data', 'mongodb');

async function startServer() {
  const db = await initDatabase({
    uri: process.env.MONGODB_URI?.trim(),
    dbPath: MONGO_DATA_DIR,
    seed: true,
  });
  const app = createApp(db);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*splat', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Incubyte Booking Show (IBS) server listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    httpServer.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
