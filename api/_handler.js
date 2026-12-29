import { createApp } from '../server/dist/app.js';

let app;

function getApp() {
  if (!app) app = createApp();
  return app;
}

/** 把 Vercel Serverless 请求交给同一套 Express 应用，保证本地与线上接口一致 */
export default function handler(req, res) {
  if (typeof req.url === 'string' && !req.url.startsWith('/api')) {
    req.url = `/api${req.url.startsWith('/') ? req.url : `/${req.url}`}`;
  }
  return getApp()(req, res);
}
