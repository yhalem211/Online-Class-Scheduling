import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

// Function to create or retrieve the connection pool.
export const createPool = () => {
  if (!global._postgresPool) {
    const sqlHost = process.env.SQL_HOST || '';
    const isUnixSocket = sqlHost.startsWith('/');
    const isLocalHost = sqlHost === 'localhost' || sqlHost === '127.0.0.1';
    const parsedPort = Number(process.env.SQL_PORT);
    const port = isUnixSocket
      ? 5432
      : Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : 5432;
    const useSsl =
      !isUnixSocket &&
      (process.env.SQL_SSL === 'true' ||
        (!isLocalHost && process.env.SQL_SSL !== 'false' && Boolean(sqlHost)));

    global._postgresPool = new Pool({
      host: sqlHost,
      port,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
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
