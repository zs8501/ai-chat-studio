import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { config } from './config.js';

let sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

export function hasDatabase() {
  return Boolean(config.databaseUrl);
}

export function getSql() {
  if (!config.databaseUrl) {
    throw new Error('未配置 DATABASE_URL');
  }
  if (!sql) sql = neon(config.databaseUrl);
  return sql;
}

async function migrate() {
  const db = getSql();
  await db`
    CREATE TABLE IF NOT EXISTS users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email text UNIQUE NOT NULL,
      password_hash text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await db`
    CREATE TABLE IF NOT EXISTS sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash text UNIQUE NOT NULL,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  await db`CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id)`;
  await db`CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at)`;
}

export function ensureSchema() {
  if (!hasDatabase()) return Promise.resolve();
  if (!schemaReady) {
    schemaReady = migrate().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
