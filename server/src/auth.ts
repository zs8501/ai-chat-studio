import { Router, type Request, type Response } from 'express';
import { ensureSchema, getSql, hasDatabase } from './db.js';
import { hashPassword, verifyPassword } from './password.js';
import { rateLimit } from './rateLimit.js';
import {
  clearSessionCookie,
  createSession,
  deleteSessionByToken,
  deleteUserSessions,
  getRequestUser,
  readCookie,
  SESSION_COOKIE,
  setSessionCookie,
} from './session.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

function normalizeEmail(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function readPassword(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function validateCredentials(email: string, password: string) {
  if (!EMAIL_RE.test(email)) return '请输入有效邮箱';
  if (password.length < MIN_PASSWORD) return `密码至少 ${MIN_PASSWORD} 位`;
  if (password.length > MAX_PASSWORD) return `密码最多 ${MAX_PASSWORD} 位`;
  return '';
}

function requireDatabase(res: Response) {
  if (hasDatabase()) return true;
  res.status(503).json({ error: '未配置 DATABASE_URL，请先接入 Neon 数据库' });
  return false;
}

export const authRouter = Router();

authRouter.post('/auth/register', rateLimit({ windowMs: 60_000, limit: 8 }), async (req, res) => {
  if (!requireDatabase(res)) return;

  const email = normalizeEmail(req.body?.email);
  const password = readPassword(req.body?.password);
  const invalid = validateCredentials(email, password);
  if (invalid) {
    res.status(400).json({ error: invalid });
    return;
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const passwordHash = await hashPassword(password);
    const rows = await sql`
      INSERT INTO users (email, password_hash)
      VALUES (${email}, ${passwordHash})
      RETURNING id, email
    `;
    const user = rows[0] as { id: string; email: string };
    const token = await createSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: { id: user.id, email: user.email } });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/unique|duplicate/i.test(message)) {
      res.status(409).json({ error: '该邮箱已注册' });
      return;
    }
    console.error('[auth/register]', err);
    res.status(500).json({ error: '注册失败，请稍后重试' });
  }
});

authRouter.post('/auth/login', rateLimit({ windowMs: 60_000, limit: 10 }), async (req, res) => {
  if (!requireDatabase(res)) return;

  const email = normalizeEmail(req.body?.email);
  const password = readPassword(req.body?.password);
  if (!email || !password) {
    res.status(400).json({ error: '请输入邮箱和密码' });
    return;
  }

  try {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT id, email, password_hash FROM users WHERE email = ${email} LIMIT 1
    `;
    const user = rows[0] as { id: string; email: string; password_hash: string } | undefined;
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      res.status(401).json({ error: '邮箱或密码错误' });
      return;
    }

    const token = await createSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: { id: user.id, email: user.email } });
  } catch (err) {
    console.error('[auth/login]', err);
    res.status(500).json({ error: '登录失败，请稍后重试' });
  }
});

authRouter.post('/auth/logout', async (req, res) => {
  if (!hasDatabase()) {
    clearSessionCookie(res);
    res.json({ ok: true });
    return;
  }

  try {
    await deleteSessionByToken(readCookie(req, SESSION_COOKIE));
  } catch (err) {
    console.error('[auth/logout]', err);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/auth/me', async (req, res) => {
  if (!hasDatabase()) {
    res.status(503).json({ error: '未配置 DATABASE_URL，请先接入 Neon 数据库' });
    return;
  }

  try {
    const user = await getRequestUser(req);
    if (!user) {
      res.status(401).json({ error: '未登录' });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error('[auth/me]', err);
    res.status(500).json({ error: '获取登录状态失败' });
  }
});

authRouter.post('/auth/password', rateLimit({ windowMs: 60_000, limit: 8 }), async (req: Request, res: Response) => {
  if (!requireDatabase(res)) return;

  const currentPassword = readPassword(req.body?.currentPassword);
  const newPassword = readPassword(req.body?.newPassword);
  if (newPassword.length < MIN_PASSWORD) {
    res.status(400).json({ error: `新密码至少 ${MIN_PASSWORD} 位` });
    return;
  }
  if (newPassword.length > MAX_PASSWORD) {
    res.status(400).json({ error: `新密码最多 ${MAX_PASSWORD} 位` });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: '新密码不能与当前密码相同' });
    return;
  }

  try {
    const sessionUser = await getRequestUser(req);
    if (!sessionUser) {
      res.status(401).json({ error: '请先登录' });
      return;
    }

    const sql = getSql();
    const rows = await sql`
      SELECT id, password_hash FROM users WHERE id = ${sessionUser.id} LIMIT 1
    `;
    const user = rows[0] as { id: string; password_hash: string } | undefined;
    if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
      res.status(401).json({ error: '当前密码不正确' });
      return;
    }

    const passwordHash = await hashPassword(newPassword);
    await sql`
      UPDATE users SET password_hash = ${passwordHash}, updated_at = now() WHERE id = ${user.id}
    `;

    const oldToken = readCookie(req, SESSION_COOKIE);
    await deleteUserSessions(user.id);
    const token = await createSession(user.id);
    if (oldToken) await deleteSessionByToken(oldToken);
    setSessionCookie(res, token);
    res.json({ ok: true });
  } catch (err) {
    console.error('[auth/password]', err);
    res.status(500).json({ error: '修改密码失败，请稍后重试' });
  }
});
