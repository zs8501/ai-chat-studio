import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { config } from './config.js';
import { ensureSchema, getSql } from './db.js';

export const SESSION_COOKIE = 'acs_session';

export interface AuthUser {
  id: string;
  email: string;
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function cookieSecure() {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

export function readCookie(req: Request, name: string) {
  const raw = req.headers.cookie;
  if (!raw) return '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

export function setSessionCookie(res: Response, token: string) {
  const maxAge = config.sessionDays * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (cookieSecure()) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response) {
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (cookieSecure()) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function createSession(userId: string) {
  await ensureSchema();
  const sql = getSql();
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + config.sessionDays * 24 * 60 * 60 * 1000);
  await sql`
    INSERT INTO sessions (user_id, token_hash, expires_at)
    VALUES (${userId}, ${hashToken(token)}, ${expiresAt.toISOString()})
  `;
  return token;
}

export async function deleteSessionByToken(token: string) {
  if (!token) return;
  await ensureSchema();
  const sql = getSql();
  await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
}

export async function deleteUserSessions(userId: string, exceptToken?: string) {
  await ensureSchema();
  const sql = getSql();
  if (exceptToken) {
    await sql`
      DELETE FROM sessions
      WHERE user_id = ${userId} AND token_hash <> ${hashToken(exceptToken)}
    `;
    return;
  }
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
}

export async function getUserBySession(token: string): Promise<AuthUser | null> {
  if (!token) return null;
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT u.id, u.email
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()
    LIMIT 1
  `;
  const row = rows[0] as { id: string; email: string } | undefined;
  return row ? { id: row.id, email: row.email } : null;
}

export async function getRequestUser(req: Request) {
  return getUserBySession(readCookie(req, SESSION_COOKIE));
}
