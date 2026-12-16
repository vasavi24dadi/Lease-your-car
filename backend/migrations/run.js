/**
 * Minimal migration runner.
 *
 * Usage:  npm run migrate        (from /backend)
 *
 * Applies every .sql file in this folder in filename order, exactly once,
 * and records it in schema_migrations. No external dependency required.
 */
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const pool = require("../config/db");

async function run() {
  const dir = __dirname;
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("No migration files found.");
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename   VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const applied = await pool.query("SELECT filename FROM schema_migrations");
  const done = new Set(applied.rows.map((r) => r.filename));

  for (const file of files) {
    if (done.has(file)) {
      console.log(`skip  ${file}`);
      continue;
    }

    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [file]
      );
      console.log(`apply ${file}`);
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      console.error(`FAIL  ${file}: ${err.message}`);
      throw err;
    } finally {
      client.release();
    }
  }

  console.log("Migrations complete.");
}

run()
  .then(() => pool.end())
  .catch((err) => {
    console.error(err.message);
    pool.end();
    process.exit(1);
  });
