import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import type { Pool, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

export interface MysqlConnectionConfigSummary {
  host: string;
  port: number;
  database: string;
  userConfigured: boolean;
  passwordConfigured: boolean;
}

export interface MysqlHealthResult {
  connected: boolean;
  host: string;
  port: number;
  database: string;
  version?: string;
  tablesCount?: number;
  sslEnabled?: boolean;
  errorCode?: string;
}

declare global {
  var __digitalFisioMysqlPool: Pool | undefined;
}

function resolveMysqlOptions(): PoolOptions {
  const parsedPort = Number.parseInt(process.env.MYSQL_PORT || '3306', 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3306;
  const sslMode = (process.env.MYSQL_SSL || '').trim().toLowerCase();
  const useSsl = sslMode !== 'false' && sslMode !== '0' && sslMode !== 'disable';

  return {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD ?? '',
    database: process.env.MYSQL_DATABASE || 'digital_fisio',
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
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 10,
    idleTimeout: 60000,
    queueLimit: 0,
    connectTimeout: 10000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  };
}

/**
 * Returns a lazily initialized singleton MySQL connection pool.
 * Never opens eager connections at module import time.
 */
export function getMysqlPool(): Pool {
  if (!globalThis.__digitalFisioMysqlPool) {
    globalThis.__digitalFisioMysqlPool = mysql.createPool(resolveMysqlOptions());
  }
  return globalThis.__digitalFisioMysqlPool;
}

export function getMysqlConfigSummary(): MysqlConnectionConfigSummary {
  const options = resolveMysqlOptions();
  return {
    host: String(options.host || '127.0.0.1'),
    port: Number(options.port || 3306),
    database: String(options.database || 'digital_fisio'),
    userConfigured: Boolean(options.user),
    passwordConfigured: Boolean(process.env.MYSQL_PASSWORD),
  };
}

export type MysqlParam = string | number | boolean | Date | Buffer | null;

/**
 * Executes a parameterized SELECT query against MySQL.
 */
export async function queryMysql<T extends RowDataPacket[]>(
  sql: string,
  params: ReadonlyArray<MysqlParam> = []
): Promise<T> {
  try {
    const pool = getMysqlPool();
    const [rows] = await pool.execute<T>(sql, [...params]);
    return rows;
  } catch (error) {
    console.error('MySQL query failed:', error instanceof Error ? error.message : String(error));
    throw new Error('Falha ao consultar o banco de dados MySQL.', { cause: error });
  }
}

/**
 * Executes a parameterized INSERT / UPDATE / DELETE statement against MySQL.
 */
export async function executeMysql(
  sql: string,
  params: ReadonlyArray<MysqlParam> = []
): Promise<ResultSetHeader> {
  try {
    const pool = getMysqlPool();
    const [result] = await pool.execute<ResultSetHeader>(sql, [...params]);
    return result;
  } catch (error) {
    console.error('MySQL mutation failed:', error instanceof Error ? error.message : String(error));
    throw new Error('Falha ao gravar no banco de dados MySQL.', { cause: error });
  }
}

/**
 * On-demand MySQL connectivity probe (never returns secrets or raw stack traces).
 */
export async function checkMysqlHealth(): Promise<MysqlHealthResult> {
  const summary = getMysqlConfigSummary();
  const options = resolveMysqlOptions();
  try {
    const pool = getMysqlPool();
    const [versionRows] = await pool.query<RowDataPacket[]>('SELECT VERSION() AS version');
    const [tableRows] = await pool.query<RowDataPacket[]>('SHOW TABLES');
    return {
      connected: true,
      host: summary.host,
      port: summary.port,
      database: summary.database,
      version: typeof versionRows?.[0]?.version === 'string' ? versionRows[0].version : undefined,
      tablesCount: Array.isArray(tableRows) ? tableRows.length : 0,
      sslEnabled: Boolean(options.ssl),
    };
  } catch (error: unknown) {
    const errObj = error as { code?: string };
    return {
      connected: false,
      host: summary.host,
      port: summary.port,
      database: summary.database,
      sslEnabled: Boolean(options.ssl),
      errorCode: typeof errObj?.code === 'string' ? errObj.code : 'CONNECTION_FAILED',
    };
  }
}

export interface MysqlSchemaInitResult {
  database: string;
  tablesCount: number;
}

/**
 * Applies src/db/schema.sql idempotently (CREATE TABLE IF NOT EXISTS).
 */
export async function initializeMysqlSchema(): Promise<MysqlSchemaInitResult> {
  const options = resolveMysqlOptions();
  const database = String(options.database || 'digital_fisio');
  const schemaPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: options.host,
    port: options.port,
    user: options.user,
    password: options.password,
    database,
    charset: options.charset,
    ...(options.ssl ? { ssl: options.ssl } : {}),
    ...(options.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {}),
    connectTimeout: options.connectTimeout,
    multipleStatements: true,
  });

  try {
    await connection.query(schemaSql);
    const [tableRows] = await connection.query<RowDataPacket[]>('SHOW TABLES');
    return {
      database,
      tablesCount: Array.isArray(tableRows) ? tableRows.length : 0,
    };
  } finally {
    await connection.end();
  }
}

export async function closeMysqlPool(): Promise<void> {
  if (globalThis.__digitalFisioMysqlPool) {
    await globalThis.__digitalFisioMysqlPool.end();
    globalThis.__digitalFisioMysqlPool = undefined;
  }
}
