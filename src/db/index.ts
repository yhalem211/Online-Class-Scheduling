import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function cleanEnv(val: string | undefined): string {
  if (!val) return '';
  return val.trim().replace(/^['"]|['"]$/g, '').trim();
}

function resolvePoolSettings() {
  let host = cleanEnv(process.env.SQL_HOST);
  let user = cleanEnv(process.env.SQL_USER);
  let password = cleanEnv(process.env.SQL_PASSWORD);
  let database = cleanEnv(process.env.SQL_DB_NAME);
  let portStr = cleanEnv(process.env.SQL_PORT);

  // If a full postgres:// connection URI was pasted into SQL_HOST or provided by Vercel integration
  const uriCandidate =
    host.startsWith('postgres://') || host.startsWith('postgresql://')
      ? host
      : !host && process.env.VERCEL
      ? cleanEnv(process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL)
      : '';

  if (uriCandidate) {
    try {
      const parsed = new URL(uriCandidate);
      host = decodeURIComponent(parsed.hostname);
      if (!portStr && parsed.port) portStr = parsed.port;
      if (!user && parsed.username) user = decodeURIComponent(parsed.username);
      if (!password && parsed.password) password = decodeURIComponent(parsed.password);
      if (!database && parsed.pathname && parsed.pathname !== '/') {
        database = decodeURIComponent(parsed.pathname.slice(1));
      }
    } catch {
      // Keep original values if URI parsing fails
    }
  } else if (!host && process.env.VERCEL) {
    host = cleanEnv(process.env.POSTGRES_HOST);
    if (!user) user = cleanEnv(process.env.POSTGRES_USER);
    if (!password) password = cleanEnv(process.env.POSTGRES_PASSWORD);
    if (!database) database = cleanEnv(process.env.POSTGRES_DATABASE);
  }

  const isUnixSocket = host.startsWith('/');
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  const parsedPort = Number(portStr);
  const port = isUnixSocket
    ? 5432
    : Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
    ? parsedPort
    : 5432;
  const useSsl =
    !isUnixSocket &&
    (cleanEnv(process.env.SQL_SSL) === 'true' ||
      (!isLocalHost && cleanEnv(process.env.SQL_SSL) !== 'false' && Boolean(host)));

  return { host, port, user, password, database, useSsl, hasHost: Boolean(host) };
}

export function describeDbError(error: unknown, fallback: string): string {
  const settings = resolvePoolSettings();
  if (!settings.hasHost) {
    return 'Database not configured: SQL_HOST environment variable is missing.';
  }
  const errObj = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = errObj?.cause?.code || errObj?.code || '';
  const msg = (errObj?.cause?.message || errObj?.message || '').toLowerCase();

  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return 'Database host not found (ENOTFOUND). Check SQL_HOST in your environment variables.';
  }
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || msg.includes('timeout')) {
    return 'Could not reach the database server. Check SQL_HOST, SQL_PORT, and SQL_SSL.';
  }
  if (code === '28P01' || code === '28000' || msg.includes('password authentication') || msg.includes('tenant or user not found')) {
    return 'Database login failed. Check SQL_USER and SQL_PASSWORD in your environment variables.';
  }
  if (code === '3D000') {
    return 'Database name not found. Check SQL_DB_NAME in your environment variables.';
  }
  if (code === '42P01') {
    return 'Database tables are missing. Run db/init-postgres.sql in your SQL Editor.';
  }
  return fallback;
}

// Function to create or retrieve the connection pool.
export const createPool = () => {
  if (!global._postgresPool) {
    const { host, port, user, password, database, useSsl } = resolvePoolSettings();

    global._postgresPool = new Pool({
      host: host || undefined,
      port,
      user: user || undefined,
      password: password || undefined,
      database: database || undefined,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: process.env.VERCEL ? 5 : 10,
      connectionTimeoutMillis: process.env.VERCEL ? 8000 : 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
