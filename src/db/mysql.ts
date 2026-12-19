import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import type { Connection, Pool, PoolConnection, PoolOptions, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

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

function parseDatabaseUrl(rawUrl?: string): {
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  sslParam?: string;
} {
  if (!rawUrl || !rawUrl.trim()) return {};
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'mysql:' && parsed.protocol !== 'mysql2:') return {};
    const dbName = parsed.pathname.replace(/^\/+/, '');
    return {
      host: parsed.hostname || undefined,
      port: parsed.port ? Number.parseInt(parsed.port, 10) : undefined,
      user: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      database: dbName ? decodeURIComponent(dbName) : undefined,
      sslParam: parsed.searchParams.get('ssl-mode') || parsed.searchParams.get('ssl') || undefined,
    };
  } catch {
    return {};
  }
}

function resolveMysqlOptions(): PoolOptions {
  const fromUrl = parseDatabaseUrl(process.env.DATABASE_URL);
  const host = process.env.MYSQL_HOST || fromUrl.host || '127.0.0.1';
  const parsedPort = Number.parseInt(process.env.MYSQL_PORT || '', 10);
  const port =
    Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : fromUrl.port && Number.isFinite(fromUrl.port) && fromUrl.port > 0 && fromUrl.port <= 65535
      ? fromUrl.port
      : 3306;
  const user = process.env.MYSQL_USER || fromUrl.user || 'root';
  const password =
    process.env.MYSQL_PASSWORD !== undefined
      ? process.env.MYSQL_PASSWORD
      : (fromUrl.password ?? '');
  const database = process.env.MYSQL_DATABASE || fromUrl.database || 'digital_fisio';

  const sslMode = (process.env.MYSQL_SSL || fromUrl.sslParam || '').trim().toLowerCase();
  const isLocalHost = host === '127.0.0.1' || host === 'localhost' || host === '::1';
  const useSsl = sslMode
    ? sslMode !== 'false' && sslMode !== '0' && sslMode !== 'disable' && sslMode !== 'disabled'
    : !isLocalHost;

  return {
    host,
    port,
    user,
    password,
    database,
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
    passwordConfigured: Boolean(options.password),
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
 * Runs multiple MySQL operations inside an atomic transaction with automatic rollback on failure.
 */
export async function withMysqlTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const pool = getMysqlPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch (rollbackErr) {
      console.error('MySQL rollback failed:', rollbackErr instanceof Error ? rollbackErr.message : String(rollbackErr));
    }
    throw error;
  } finally {
    conn.release();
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

async function columnExists(connection: Connection, database: string, table: string, column: string): Promise<boolean> {
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [database, table, column]
  );
  return rows.length > 0;
}

async function indexExists(connection: Connection, database: string, table: string, indexName: string): Promise<boolean> {
  const [rows] = await connection.execute<RowDataPacket[]>(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [database, table, indexName]
  );
  return rows.length > 0;
}

async function ensureColumn(
  connection: Connection,
  database: string,
  table: string,
  column: string,
  alterSql: string
): Promise<void> {
  try {
    const exists = await columnExists(connection, database, table, column);
    if (!exists) {
      await connection.query(alterSql);
    }
  } catch (err) {
    console.warn(`Migration warning (${table}.${column}):`, err instanceof Error ? err.message : String(err));
  }
}

async function safeAlterQuery(connection: Connection, label: string, sql: string): Promise<void> {
  try {
    await connection.query(sql);
  } catch (err) {
    console.warn(`Migration query warning (${label}):`, err instanceof Error ? err.message : String(err));
  }
}

async function applyIncrementalMysqlMigrations(connection: Connection, database: string): Promise<void> {
  // users
  await ensureColumn(connection, database, 'users', 'password_hash', 'ALTER TABLE users ADD COLUMN password_hash VARCHAR(255) NULL');
  await ensureColumn(connection, database, 'users', 'requested_role', 'ALTER TABLE users ADD COLUMN requested_role VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'users', 'is_admin', 'ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'users', 'email_verified', 'ALTER TABLE users ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'users', 'crp', 'ALTER TABLE users ADD COLUMN crp VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'users', 'ministry_or_church', 'ALTER TABLE users ADD COLUMN ministry_or_church VARCHAR(120) NULL');
  await ensureColumn(connection, database, 'users', 'approaches_json', 'ALTER TABLE users ADD COLUMN approaches_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'formations_json', 'ALTER TABLE users ADD COLUMN formations_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'specializations_json', 'ALTER TABLE users ADD COLUMN specializations_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'clinical_tags_json', 'ALTER TABLE users ADD COLUMN clinical_tags_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'default_meeting_type', "ALTER TABLE users ADD COLUMN default_meeting_type ENUM('native', 'external') NULL");
  await ensureColumn(connection, database, 'users', 'external_meeting_url', 'ALTER TABLE users ADD COLUMN external_meeting_url VARCHAR(500) NULL');
  await ensureColumn(connection, database, 'users', 'patient_profile_json', 'ALTER TABLE users ADD COLUMN patient_profile_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'professional_profile_json', 'ALTER TABLE users ADD COLUMN professional_profile_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'gallery_photos_json', 'ALTER TABLE users ADD COLUMN gallery_photos_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'professional_references_json', 'ALTER TABLE users ADD COLUMN professional_references_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'online_tools_json', 'ALTER TABLE users ADD COLUMN online_tools_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'custom_online_tools_json', 'ALTER TABLE users ADD COLUMN custom_online_tools_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'in_person_location_json', 'ALTER TABLE users ADD COLUMN in_person_location_json JSON NULL');
  await ensureColumn(connection, database, 'users', 'offers_home_care', 'ALTER TABLE users ADD COLUMN offers_home_care TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'users', 'min_advance_hours', 'ALTER TABLE users ADD COLUMN min_advance_hours INT NOT NULL DEFAULT 24');
  await ensureColumn(connection, database, 'users', 'verified_at', 'ALTER TABLE users ADD COLUMN verified_at VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'users', 'verified_by', 'ALTER TABLE users ADD COLUMN verified_by VARCHAR(128) NULL');
  await ensureColumn(connection, database, 'users', 'verification_rejection_reason', 'ALTER TABLE users ADD COLUMN verification_rejection_reason VARCHAR(500) NULL');
  await ensureColumn(connection, database, 'users', 'avatar', 'ALTER TABLE users ADD COLUMN avatar LONGTEXT NULL');
  await ensureColumn(connection, database, 'users', 'account_status', "ALTER TABLE users ADD COLUMN account_status ENUM('active', 'suspended') NOT NULL DEFAULT 'active'");
  await ensureColumn(connection, database, 'users', 'subscription_plan_id', 'ALTER TABLE users ADD COLUMN subscription_plan_id VARCHAR(128) NULL');
  await ensureColumn(connection, database, 'users', 'subscription_status', "ALTER TABLE users ADD COLUMN subscription_status ENUM('trial', 'active', 'past_due', 'cancelled') NOT NULL DEFAULT 'active'");
  await ensureColumn(connection, database, 'users', 'subscription_billing_cycle', "ALTER TABLE users ADD COLUMN subscription_billing_cycle ENUM('monthly', 'annual') NOT NULL DEFAULT 'monthly'");
  await ensureColumn(connection, database, 'users', 'subscription_started_at', 'ALTER TABLE users ADD COLUMN subscription_started_at DATETIME NULL');
  await safeAlterQuery(connection, 'users.avatar', 'ALTER TABLE users MODIFY COLUMN avatar LONGTEXT NULL');

  // public_professionals
  await ensureColumn(connection, database, 'public_professionals', 'crp', 'ALTER TABLE public_professionals ADD COLUMN crp VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'public_professionals', 'ministry_or_church', 'ALTER TABLE public_professionals ADD COLUMN ministry_or_church VARCHAR(120) NULL');
  await ensureColumn(connection, database, 'public_professionals', 'avatar', 'ALTER TABLE public_professionals ADD COLUMN avatar LONGTEXT NULL');
  await ensureColumn(connection, database, 'public_professionals', 'default_meeting_type', "ALTER TABLE public_professionals ADD COLUMN default_meeting_type ENUM('native', 'external') NULL");
  await ensureColumn(connection, database, 'public_professionals', 'external_meeting_url', 'ALTER TABLE public_professionals ADD COLUMN external_meeting_url VARCHAR(500) NULL');
  await ensureColumn(connection, database, 'public_professionals', 'professional_profile_json', 'ALTER TABLE public_professionals ADD COLUMN professional_profile_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'gallery_photos_json', 'ALTER TABLE public_professionals ADD COLUMN gallery_photos_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'professional_references_json', 'ALTER TABLE public_professionals ADD COLUMN professional_references_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'online_tools_json', 'ALTER TABLE public_professionals ADD COLUMN online_tools_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'custom_online_tools_json', 'ALTER TABLE public_professionals ADD COLUMN custom_online_tools_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'in_person_location_json', 'ALTER TABLE public_professionals ADD COLUMN in_person_location_json JSON NULL');
  await ensureColumn(connection, database, 'public_professionals', 'offers_home_care', 'ALTER TABLE public_professionals ADD COLUMN offers_home_care TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'public_professionals', 'min_advance_hours', 'ALTER TABLE public_professionals ADD COLUMN min_advance_hours INT NOT NULL DEFAULT 24');
  await ensureColumn(connection, database, 'public_professionals', 'verified_at', 'ALTER TABLE public_professionals ADD COLUMN verified_at VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'public_professionals', 'joined_at', 'ALTER TABLE public_professionals ADD COLUMN joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP');
  await safeAlterQuery(connection, 'public_professionals.avatar', 'ALTER TABLE public_professionals MODIFY COLUMN avatar LONGTEXT NULL');
  await safeAlterQuery(connection, 'public_professionals.default_meeting_type', "ALTER TABLE public_professionals MODIFY COLUMN default_meeting_type ENUM('native', 'external') NULL");

  // clinic_units
  await ensureColumn(connection, database, 'clinic_units', 'legal_name', 'ALTER TABLE clinic_units ADD COLUMN legal_name VARCHAR(200) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'cnes_number', 'ALTER TABLE clinic_units ADD COLUMN cnes_number VARCHAR(32) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'technical_lead_name', 'ALTER TABLE clinic_units ADD COLUMN technical_lead_name VARCHAR(160) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'technical_lead_crp', 'ALTER TABLE clinic_units ADD COLUMN technical_lead_crp VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'landline_phone', 'ALTER TABLE clinic_units ADD COLUMN landline_phone VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'reception_whatsapp', 'ALTER TABLE clinic_units ADD COLUMN reception_whatsapp VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'institutional_email', 'ALTER TABLE clinic_units ADD COLUMN institutional_email VARCHAR(255) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'photos_json', 'ALTER TABLE clinic_units ADD COLUMN photos_json JSON NULL');
  await ensureColumn(connection, database, 'clinic_units', 'street', 'ALTER TABLE clinic_units ADD COLUMN street VARCHAR(160) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'number', 'ALTER TABLE clinic_units ADD COLUMN number VARCHAR(32) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'complement', 'ALTER TABLE clinic_units ADD COLUMN complement VARCHAR(120) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'neighborhood', 'ALTER TABLE clinic_units ADD COLUMN neighborhood VARCHAR(120) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'operating_hours', 'ALTER TABLE clinic_units ADD COLUMN operating_hours VARCHAR(200) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'accessibility_items_json', 'ALTER TABLE clinic_units ADD COLUMN accessibility_items_json JSON NULL');
  await ensureColumn(connection, database, 'clinic_units', 'service_types_json', 'ALTER TABLE clinic_units ADD COLUMN service_types_json JSON NULL');
  await ensureColumn(connection, database, 'clinic_units', 'guest_wifi_name', 'ALTER TABLE clinic_units ADD COLUMN guest_wifi_name VARCHAR(80) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'guest_wifi_note', 'ALTER TABLE clinic_units ADD COLUMN guest_wifi_note VARCHAR(300) NULL');
  await ensureColumn(connection, database, 'clinic_units', 'updated_at', 'ALTER TABLE clinic_units ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  // availability_slots
  await ensureColumn(connection, database, 'availability_slots', 'start_date', 'ALTER TABLE availability_slots ADD COLUMN start_date VARCHAR(10) NULL');
  await ensureColumn(connection, database, 'availability_slots', 'end_date', 'ALTER TABLE availability_slots ADD COLUMN end_date VARCHAR(10) NULL');
  await ensureColumn(connection, database, 'availability_slots', 'is_social', 'ALTER TABLE availability_slots ADD COLUMN is_social TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'availability_slots', 'social_rate', 'ALTER TABLE availability_slots ADD COLUMN social_rate DECIMAL(10, 2) NULL');

  // appointments
  await ensureColumn(connection, database, 'appointments', 'patient_email', "ALTER TABLE appointments ADD COLUMN patient_email VARCHAR(255) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'appointments', 'patient_phone', 'ALTER TABLE appointments ADD COLUMN patient_phone VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'appointments', 'psychologist_avatar', 'ALTER TABLE appointments ADD COLUMN psychologist_avatar LONGTEXT NULL');
  await ensureColumn(connection, database, 'appointments', 'psychologist_crp', 'ALTER TABLE appointments ADD COLUMN psychologist_crp VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'appointments', 'professional_type', 'ALTER TABLE appointments ADD COLUMN professional_type VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'appointments', 'care_category', "ALTER TABLE appointments ADD COLUMN care_category ENUM('rehabilitation', 'wellness') NULL");
  await ensureColumn(connection, database, 'appointments', 'status', "ALTER TABLE appointments ADD COLUMN status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'scheduled'");
  await ensureColumn(connection, database, 'appointments', 'meeting_type', "ALTER TABLE appointments ADD COLUMN meeting_type ENUM('native', 'external') NOT NULL DEFAULT 'native'");
  await ensureColumn(connection, database, 'appointments', 'meeting_url', 'ALTER TABLE appointments ADD COLUMN meeting_url VARCHAR(500) NULL');
  await ensureColumn(connection, database, 'appointments', 'is_social', 'ALTER TABLE appointments ADD COLUMN is_social TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'appointments', 'social_rate', 'ALTER TABLE appointments ADD COLUMN social_rate DECIMAL(10, 2) NULL');
  await ensureColumn(connection, database, 'appointments', 'is_home_care', 'ALTER TABLE appointments ADD COLUMN is_home_care TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'appointments', 'home_care_address', 'ALTER TABLE appointments ADD COLUMN home_care_address TEXT NULL');
  await safeAlterQuery(connection, 'appointments.status', "ALTER TABLE appointments MODIFY COLUMN status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'scheduled'");
  await safeAlterQuery(connection, 'appointments.meeting_type', "ALTER TABLE appointments MODIFY COLUMN meeting_type ENUM('native', 'external') NOT NULL DEFAULT 'native'");
  if (!(await indexExists(connection, database, 'appointments', 'idx_apt_prof'))) {
    await safeAlterQuery(connection, 'appointments.idx_apt_prof', 'ALTER TABLE appointments ADD INDEX idx_apt_prof (professional_id)');
  }
  if (await indexExists(connection, database, 'appointments', 'uq_prof_date_time')) {
    await safeAlterQuery(connection, 'appointments.drop_uq_prof_date_time', 'ALTER TABLE appointments DROP INDEX uq_prof_date_time');
  }
  await ensureColumn(
    connection,
    database,
    'appointments',
    'active_slot_key',
    "ALTER TABLE appointments ADD COLUMN active_slot_key VARCHAR(200) GENERATED ALWAYS AS (CASE WHEN status <> 'cancelled' THEN CONCAT(professional_id, '_', date_str, '_', start_time) ELSE NULL END) STORED"
  );
  if (!(await indexExists(connection, database, 'appointments', 'uq_active_slot_key'))) {
    await safeAlterQuery(connection, 'appointments.uq_active_slot_key', 'ALTER TABLE appointments ADD UNIQUE KEY uq_active_slot_key (active_slot_key)');
  }

  // medical_records
  await ensureColumn(connection, database, 'medical_records', 'patient_name', "ALTER TABLE medical_records ADD COLUMN patient_name VARCHAR(160) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'medical_records', 'professional_type', 'ALTER TABLE medical_records ADD COLUMN professional_type VARCHAR(64) NULL');
  await ensureColumn(connection, database, 'medical_records', 'care_category', "ALTER TABLE medical_records ADD COLUMN care_category ENUM('rehabilitation', 'wellness') NULL");
  await ensureColumn(connection, database, 'medical_records', 'session_date', "ALTER TABLE medical_records ADD COLUMN session_date VARCHAR(20) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'medical_records', 'chief_complaint', 'ALTER TABLE medical_records ADD COLUMN chief_complaint TEXT NULL');
  await ensureColumn(connection, database, 'medical_records', 'clinical_evolution', 'ALTER TABLE medical_records ADD COLUMN clinical_evolution LONGTEXT NULL');
  await ensureColumn(connection, database, 'medical_records', 'private_notes', 'ALTER TABLE medical_records ADD COLUMN private_notes LONGTEXT NULL');
  await ensureColumn(connection, database, 'medical_records', 'recommendations', 'ALTER TABLE medical_records ADD COLUMN recommendations TEXT NULL');
  await ensureColumn(connection, database, 'medical_records', 'encrypted_payload', 'ALTER TABLE medical_records ADD COLUMN encrypted_payload LONGTEXT NULL');
  await safeAlterQuery(connection, 'medical_records.encrypted_payload', 'ALTER TABLE medical_records MODIFY COLUMN encrypted_payload LONGTEXT NULL');

  // clinical_forms
  await ensureColumn(connection, database, 'clinical_forms', 'professional_name', "ALTER TABLE clinical_forms ADD COLUMN professional_name VARCHAR(160) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'clinical_forms', 'status', "ALTER TABLE clinical_forms ADD COLUMN status ENUM('draft', 'published') NOT NULL DEFAULT 'draft'");
  await ensureColumn(connection, database, 'clinical_forms', 'is_anonymous', 'ALTER TABLE clinical_forms ADD COLUMN is_anonymous TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'clinical_forms', 'allow_multiple_submissions', 'ALTER TABLE clinical_forms ADD COLUMN allow_multiple_submissions TINYINT(1) NOT NULL DEFAULT 1');
  await ensureColumn(connection, database, 'clinical_forms', 'periodicity', "ALTER TABLE clinical_forms ADD COLUMN periodicity ENUM('weekly', 'biweekly', 'monthly', 'on_demand') NOT NULL DEFAULT 'on_demand'");
  await ensureColumn(connection, database, 'clinical_forms', 'updated_at', 'ALTER TABLE clinical_forms ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  // form_submissions
  await ensureColumn(connection, database, 'form_submissions', 'form_title', "ALTER TABLE form_submissions ADD COLUMN form_title VARCHAR(200) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'form_submissions', 'dispatch_id', 'ALTER TABLE form_submissions ADD COLUMN dispatch_id VARCHAR(128) NULL');
  await ensureColumn(connection, database, 'form_submissions', 'professional_id', "ALTER TABLE form_submissions ADD COLUMN professional_id VARCHAR(128) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'form_submissions', 'patient_id', "ALTER TABLE form_submissions ADD COLUMN patient_id VARCHAR(128) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'form_submissions', 'submitted_by_uid', "ALTER TABLE form_submissions ADD COLUMN submitted_by_uid VARCHAR(128) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'form_submissions', 'patient_name', "ALTER TABLE form_submissions ADD COLUMN patient_name VARCHAR(160) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'form_submissions', 'patient_email', 'ALTER TABLE form_submissions ADD COLUMN patient_email VARCHAR(255) NULL');
  await ensureColumn(connection, database, 'form_submissions', 'read_at', 'ALTER TABLE form_submissions ADD COLUMN read_at DATETIME NULL');
  await ensureColumn(connection, database, 'form_submissions', 'notes_from_professional', 'ALTER TABLE form_submissions ADD COLUMN notes_from_professional VARCHAR(1000) NULL');

  // mood_entries
  await ensureColumn(connection, database, 'mood_entries', 'entry_timestamp', "ALTER TABLE mood_entries ADD COLUMN entry_timestamp VARCHAR(40) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'mood_entries', 'energy_level_text', "ALTER TABLE mood_entries ADD COLUMN energy_level_text ENUM('low', 'moderate', 'high') NULL");
  await ensureColumn(connection, database, 'mood_entries', 'feelings_json', 'ALTER TABLE mood_entries ADD COLUMN feelings_json JSON NULL');
  await ensureColumn(connection, database, 'mood_entries', 'factors_json', 'ALTER TABLE mood_entries ADD COLUMN factors_json JSON NULL');
  await ensureColumn(connection, database, 'mood_entries', 'updated_at', 'ALTER TABLE mood_entries ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');
  if (!(await indexExists(connection, database, 'mood_entries', 'uq_mood_patient_date'))) {
    await safeAlterQuery(connection, 'mood_entries.uq_mood_patient_date', 'ALTER TABLE mood_entries ADD UNIQUE KEY uq_mood_patient_date (patient_id, entry_date)');
  }

  // chat_messages
  await ensureColumn(connection, database, 'chat_messages', 'sender_role', "ALTER TABLE chat_messages ADD COLUMN sender_role VARCHAR(64) NOT NULL DEFAULT 'patient'");

  // testimonials
  await ensureColumn(connection, database, 'testimonials', 'is_anonymous_initials', 'ALTER TABLE testimonials ADD COLUMN is_anonymous_initials TINYINT(1) NOT NULL DEFAULT 0');
  await ensureColumn(connection, database, 'testimonials', 'care_type', 'ALTER TABLE testimonials ADD COLUMN care_type VARCHAR(100) NULL');

  // contact_inquiries
  await ensureColumn(connection, database, 'contact_inquiries', 'phone', 'ALTER TABLE contact_inquiries ADD COLUMN phone VARCHAR(40) NULL');
  await ensureColumn(connection, database, 'contact_inquiries', 'protocol', "ALTER TABLE contact_inquiries ADD COLUMN protocol VARCHAR(40) NOT NULL DEFAULT ''");
  await ensureColumn(connection, database, 'contact_inquiries', 'status', "ALTER TABLE contact_inquiries ADD COLUMN status ENUM('pending', 'in_progress', 'resolved') NOT NULL DEFAULT 'pending'");
  await ensureColumn(connection, database, 'contact_inquiries', 'admin_notes', 'ALTER TABLE contact_inquiries ADD COLUMN admin_notes TEXT NULL');
  await ensureColumn(connection, database, 'contact_inquiries', 'updated_at', 'ALTER TABLE contact_inquiries ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

  // Seed default platform_settings row if missing
  await connection.execute(
    `INSERT IGNORE INTO platform_settings (
      id, platform_name, platform_tagline, dpo_email, contact_email, contact_whatsapp,
      contact_phone, support_hours_weekday, support_hours_saturday, headquarters_city,
      response_sla_text, emergency_notice, allow_patient_registration, allow_professional_registration,
      require_professional_approval, require_email_verification, maintenance_mode,
      default_session_duration, platform_fee_percent, terms_version, privacy_version
    ) VALUES (
      'default',
      'Digital Fisio',
      'Fisioterapia, Reabilitação Física & Saúde Integrada',
      'privacidade@digitalfisio.com.br',
      'suporte@digitalfisio.com.br',
      '(11) 98765-4321',
      '(11) 4002-8922',
      'Segunda a Sexta: 08h às 20h',
      'Sábados: 08h às 14h',
      'São Paulo - SP',
      'Resposta média em até 24h úteis',
      'Em caso de trauma grave, perda súbita de força ou emergência clínica, procure atendimento imediato (SAMU 192 / CVV 188).',
      1, 1, 0, 0, 0, 50, 0.00, '2026.1', '2026.1'
    )`
  );

  // Seed initial SaaS plans only if table is completely empty
  const [planCountRows] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM saas_plans');
  if (Number(planCountRows?.[0]?.cnt || 0) === 0) {
    const defaultPlans = [
      {
        id: 'plan_essencial',
        slug: 'essencial-autonomo',
        name: 'Essencial Autônomo',
        tagline: 'Para profissionais independentes em início de operação digital',
        targetAudience: 'Fisioterapeutas e especialistas individuais',
        monthlyPrice: 89.9,
        annualPrice: 899.0,
        maxPatients: 40,
        maxClinicUnits: 1,
        maxForms: 10,
        isFeatured: 0,
        sortOrder: 1,
        features: [
          'Perfil público homologado no catálogo',
          'Agenda semanal e bloqueios por período',
          'Sala virtual WebRTC criptografada',
          'Até 40 prontuários ativos com LGPD',
        ],
      },
      {
        id: 'plan_clinica',
        slug: 'clinica-integrada',
        name: 'Clínica Integrada',
        tagline: 'Operação completa com formulários clínicos, matching e recepção QR',
        targetAudience: 'Profissionais consolidados e consultórios',
        monthlyPrice: 179.9,
        annualPrice: 1790.0,
        maxPatients: 250,
        maxClinicUnits: 3,
        maxForms: 50,
        isFeatured: 1,
        sortOrder: 2,
        features: [
          'Pacientes ilimitados no matching inteligente',
          'Até 3 unidades clínicas com check-in via QR Code',
          'Formulários clínicos e escalas de dor personalizadas',
          'Prontuário eletrônico AES-256-GCM e auditoria COFFITO',
        ],
      },
      {
        id: 'plan_rede',
        slug: 'rede-multidisciplinar',
        name: 'Rede Multidisciplinar',
        tagline: 'Infraestrutura corporativa para redes de reabilitação e estúdios',
        targetAudience: 'Clínicas de grande porte e redes multiunidade',
        monthlyPrice: 349.9,
        annualPrice: 3490.0,
        maxPatients: 2000,
        maxClinicUnits: 20,
        maxForms: 300,
        isFeatured: 0,
        sortOrder: 3,
        features: [
          'Até 20 unidades clínicas integradas',
          'Repasse e gestão multidisciplinar centralizada',
          'Prioridade máxima de suporte técnico e SLA dedicado',
          'Relatórios operacionais e governança de equipe',
        ],
      },
    ];

    for (const p of defaultPlans) {
      await connection.execute(
        `INSERT IGNORE INTO saas_plans (
          id, slug, name, tagline, target_audience, monthly_price, annual_price,
          currency, billing_cycle_default, max_patients, max_clinic_units, max_forms,
          features_json, is_featured, is_active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'BRL', 'monthly', ?, ?, ?, ?, ?, 1, ?)`,
        [
          p.id,
          p.slug,
          p.name,
          p.tagline,
          p.targetAudience,
          p.monthlyPrice,
          p.annualPrice,
          p.maxPatients,
          p.maxClinicUnits,
          p.maxForms,
          JSON.stringify(p.features),
          p.isFeatured,
          p.sortOrder,
        ]
      );
    }
  }
}

/**
 * Applies src/db/schema.sql idempotently and migrates legacy columns/indexes.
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
    await applyIncrementalMysqlMigrations(connection, database);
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
