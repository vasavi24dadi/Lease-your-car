
const { Pool } = require("pg");
console.log(
  "Database configuration:",
  process.env.DATABASE_URL
    ? "Neon DATABASE_URL detected"
    : "DATABASE_URL missing - using old DB_HOST"
);

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: {
          rejectUnauthorized: false,
        },
      }
    : {
        user: process.env.DB_USER || "postgres",
        host: process.env.DB_HOST || "localhost",
        database:
          process.env.DB_DATABASE ||
          process.env.DB_NAME ||
          "lease_your_car",
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT || 5432,
      }
);

pool.on("error", (err) => {
  console.error("Unexpected database connection error:", err.message);
});
pool.query("SELECT NOW()")
  .then((result) => {
    console.log("NEON DATABASE CONNECTED:", result.rows[0]);
  })
  .catch((err) => {
    console.error("NEON DATABASE CONNECTION FAILED:", err.message);
  });

module.exports = pool;
