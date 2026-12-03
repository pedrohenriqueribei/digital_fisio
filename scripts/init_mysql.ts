import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';

const SAFE_DB_NAME_REGEX = /^[a-zA-Z0-9_]+$/;

async function initMysqlDatabase() {
  const host = process.env.MYSQL_HOST || '127.0.0.1';
  const parsedPort = Number.parseInt(process.env.MYSQL_PORT || '3306', 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3306;
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD ?? '';
  const database = process.env.MYSQL_DATABASE || 'digital_fisio';

  if (!SAFE_DB_NAME_REGEX.test(database)) {
    throw new Error('Invalid MYSQL_DATABASE identifier. Use only letters, numbers, and underscores.');
  }

  const schemaPath = path.resolve(process.cwd(), 'src', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const sslMode = (process.env.MYSQL_SSL || '').trim().toLowerCase();
  const useSsl = sslMode !== 'false' && sslMode !== '0' && sslMode !== 'disable';

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    charset: 'utf8mb4',
    ...(useSsl
      ? {
          ssl: {
            rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED === 'true',
          },
        }
      : {
          allowPublicKeyRetrieval: true,
        }),
    multipleStatements: true,
    connectTimeout: 10000,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.changeUser({ database });
    await connection.query(schemaSql);
    console.log(`MySQL database "${database}" on ${host}:${port} initialized successfully.`);
  } finally {
    await connection.end();
  }
}

initMysqlDatabase().catch((error) => {
  console.error('Failed to initialize MySQL database:', error instanceof Error ? error.message : String(error));
  process.exit(1);
});
