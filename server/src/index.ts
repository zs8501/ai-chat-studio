import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { app } from './app.js';
import { config, rootDir } from './config.js';
import { ensureSchema, hasDatabase } from './db.js';

// ?? / Docker???????????Vercel ?????? public/
const clientDist = path.join(rootDir, 'client', 'dist');
if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

if (!process.env.VERCEL) {
  const start = async () => {
    if (hasDatabase()) {
      await ensureSchema();
      console.log('Database schema ready');
    } else {
      console.log('DATABASE_URL missing: login/chat APIs will return 503');
    }
    app.listen(config.port, () => {
      console.log(`Server running at http://localhost:${config.port}`);
      console.log(config.mock ? 'LLM_API_KEY missing, using Mock mode' : `LLM connected: ${config.baseURL}`);
    });
  };

  start().catch((err) => {
    console.error('Failed to start server', err);
    process.exit(1);
  });
}
