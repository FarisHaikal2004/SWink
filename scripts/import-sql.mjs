// One-off helper: runs .sql files against the database named by the DB_* environment variables.
// Handy for setting up the Railway database from a PC whose MySQL client is too old to log in.
//
// Command Prompt example (run from the project folder):
//   set "DB_HOST=your-host" & set "DB_PORT=your-port" & set "DB_USER=root"
//   set "DB_NAME=railway" & set "DB_PASSWORD=your-password"
//   node scripts/import-sql.mjs server/database/schema.sql server/database/dashboard.sql
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

const files = process.argv.slice(2);
const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

if (files.length === 0 || !DB_HOST || !DB_USER || !DB_PASSWORD || !DB_NAME) {
  console.error("Set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME, then list the .sql files to run.");
  process.exit(1);
}

const connection = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT) || 3306,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  multipleStatements: true,
});

try {
  console.log(`Connected to ${DB_HOST} (database ${DB_NAME})`);
  for (const file of files) {
    await connection.query(await readFile(file, "utf8"));
    console.log(`Imported ${file}`);
  }
  const [rows] = await connection.query("SHOW TABLES");
  console.log(`Tables in ${DB_NAME}:`, rows.map((row) => Object.values(row)[0]).join(", "));
} finally {
  await connection.end();
}
