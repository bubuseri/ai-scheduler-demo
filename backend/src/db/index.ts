import { DatabaseSync } from 'node:sqlite';
import * as fs from 'fs';
import * as path from 'path';

const DATA_DIR = path.resolve(__dirname, '../../../data');
const DB_PATH = path.join(DATA_DIR, 'app.db');

let _db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (_db) return _db;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  _db = new DatabaseSync(DB_PATH);
  _db.exec('PRAGMA journal_mode = WAL');
  _db.exec('PRAGMA busy_timeout = 5000');
  _initTables(_db);
  _seedData(_db);

  return _db;
}

function _initTables(db: DatabaseSync): void {
  // Users table (public ID only — real names stored separately in user_id_map)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      progress TEXT NOT NULL DEFAULT '0',
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // Separate table for PII — never sent to external APIs
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_id_map (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pseudo_id TEXT NOT NULL REFERENCES users(id),
      display_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      joined_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      input_tokens INTEGER,
      output_tokens INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      value_a REAL,
      value_b INTEGER,
      value_c INTEGER,
      value_d INTEGER,
      memo TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS task_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      task_id INTEGER NOT NULL,
      task_name TEXT NOT NULL,
      logged_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);
}

function _seedData(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (row.cnt > 0) return;

  const insertUser = db.prepare(
    'INSERT INTO users (id, age, gender, category, status, progress) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const insertMap = db.prepare(
    'INSERT INTO user_id_map (pseudo_id, display_name, date_of_birth, workspace_id, joined_date) VALUES (?, ?, ?, ?, ?)'
  );

  insertUser.run('USR-001', 34, 'M', 'Schedule Optimization', 'active', '45');
  insertMap.run('USR-001', 'Alice Johnson', '1990-03-15', 'WS-A', '2026-04-01');

  insertUser.run('USR-002', 28, 'F', 'Task Management', 'review', '30');
  insertMap.run('USR-002', 'Bob Smith', '1996-07-20', 'WS-B', '2026-04-10');

  insertUser.run('USR-003', 41, 'M', 'Productivity Analysis', 'active', '60');
  insertMap.run('USR-003', 'Carol White', '1985-11-05', 'WS-A', '2026-03-25');
}

export function getNextUserId(): string {
  const db = getDb();
  const row = db.prepare(
    'SELECT id FROM users ORDER BY id DESC LIMIT 1'
  ).get() as { id: string } | undefined;

  if (!row) return 'USR-001';
  const lastNum = parseInt(row.id.slice(4), 10);
  return `USR-${String(lastNum + 1).padStart(3, '0')}`;
}
