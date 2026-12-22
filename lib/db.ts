import mysql, { type Pool } from "mysql2/promise";

type PoolGlobal = typeof globalThis & { __f1AnalyticsPool?: Pool };
const poolGlobal = globalThis as PoolGlobal;

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required database configuration: ${name}`);
  }
  return value;
}

function getDatabaseConfig() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  let host: string;
  let port: number;
  let user: string;
  let password: string;
  let database: string;

  if (databaseUrl) {
    let parsed: URL;
    try {
      parsed = new URL(databaseUrl);
    } catch {
      throw new Error("DATABASE_URL must be a valid MySQL connection URL.");
    }

    if (parsed.protocol !== "mysql:" && parsed.protocol !== "mysql2:") {
      throw new Error("DATABASE_URL must use the mysql:// or mysql2:// protocol.");
    }

    host = parsed.hostname;
    port = parsed.port ? Number(parsed.port) : 3306;
    user = decodeURIComponent(parsed.username);
    password = decodeURIComponent(parsed.password);
    database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));

    if (!host || !user || !database) {
      throw new Error("DATABASE_URL must include a host, user, and database name.");
    }
  } else {
    host = requiredEnv("TIDB_HOST");
    const portValue = process.env.TIDB_PORT?.trim() || "4000";
    port = Number(portValue);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("TIDB_PORT must be an integer between 1 and 65535.");
    }
    user = requiredEnv("TIDB_USER");
    password = requiredEnv("TIDB_PASSWORD");
    database = requiredEnv("TIDB_DATABASE");
  }

  const poolSizeValue = process.env.TIDB_POOL_SIZE?.trim() || "5";
  const connectionLimit = Number(poolSizeValue);
  if (!Number.isInteger(connectionLimit) || connectionLimit < 1) {
    throw new Error("TIDB_POOL_SIZE must be a positive integer.");
  }

  return { host, port, user, password, database, connectionLimit };
}

export function getDbPool(): Pool {
  if (poolGlobal.__f1AnalyticsPool) {
    return poolGlobal.__f1AnalyticsPool;
  }

  const { host, port, user, password, database, connectionLimit } =
    getDatabaseConfig();
  const pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit,
    maxIdle: Math.min(connectionLimit, 2),
    idleTimeout: 60_000,
    queueLimit: 50,
    decimalNumbers: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    ssl: {
      minVersion: "TLSv1.2",
      rejectUnauthorized: true,
    },
  });

  poolGlobal.__f1AnalyticsPool = pool;
  return pool;
}

export async function closeDbPool(): Promise<void> {
  const pool = poolGlobal.__f1AnalyticsPool;
  if (!pool) return;
  await pool.end();
  delete poolGlobal.__f1AnalyticsPool;
}
