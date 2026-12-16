const { Pool } = require("pg");

/**
 * Database configuration.
 *
 * Priority:
 *   1. DATABASE_URL (Neon / Render managed Postgres) - SSL enabled
 *   2. Individual DB_* variables (local Postgres)
 *
 * No credentials are hardcoded. If nothing is configured the pool falls back
 * to local defaults with an empty password, which will simply fail to connect
 * instead of silently using a committed secret.
 */
const useConnectionString = Boolean(process.env.DATABASE_URL);

const pool = new Pool(
  useConnectionString
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: Number(process.env.DB_POOL_MAX || 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
      }
    : {
        user: process.env.DB_USER || "postgres",
        host: process.env.DB_HOST || "localhost",
        database: process.env.DB_DATABASE || process.env.DB_NAME || "lease_your_car",
        password: process.env.DB_PASSWORD,
        port: Number(process.env.DB_PORT || 5432),
        max: Number(process.env.DB_POOL_MAX || 10),
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
      }
);

pool.on("error", (err) => {
  console.error("[db] unexpected pool error:", err.message);
});

/**
 * Non-fatal connectivity probe. The API still boots if the database is down,
 * so Render health checks can report the real error instead of crash-looping.
 */
async function checkConnection() {
  try {
    await pool.query("SELECT 1");
    console.log(
      `[db] connected (${useConnectionString ? "DATABASE_URL" : "DB_HOST"})`
    );
    return true;
  } catch (err) {
    console.error("[db] connection failed:", err.message);
    return false;
  }
}

module.exports = pool;
module.exports.checkConnection = checkConnection;
