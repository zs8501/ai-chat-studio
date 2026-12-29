import cors from 'cors';
import express from 'express';
import { authRouter } from './auth.js';
import { chatRouter } from './chat.js';
import { config } from './config.js';
import { hasDatabase } from './db.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  if (process.env.CORS_ORIGIN) {
    app.use(
      cors({
        origin: process.env.CORS_ORIGIN.split(',').map((s) => s.trim()),
        credentials: true,
      }),
    );
  }
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mock: config.mock,
      models: config.models,
      db: hasDatabase(),
      auth: true,
    });
  });
  app.use('/api', authRouter);
  app.use('/api', chatRouter);

  return app;
}

export const app = createApp();
