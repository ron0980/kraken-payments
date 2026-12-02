import { Database, RunResult } from 'sqlite3';
import { join } from 'path';

type DbParam = string | number | null;

const DEFAULT_DB_PATH = join(__dirname, '..', 'deposits.db');

export function connect(): Promise<Database> {
  return new Promise((resolve, reject) => {
    const db = new Database(process.env.DB_PATH || DEFAULT_DB_PATH, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(db);
    });
  });
}

export function run(db: Database, sql: string, params: DbParam[] = []): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (this: RunResult, err: Error | null) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

export function get<T>(db: Database, sql: string, params: DbParam[] = []): Promise<T | null> {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err: Error | null, row: T) => {
      if (err) reject(err);
      else resolve(row ?? null);
    });
  });
}

export function all<T>(db: Database, sql: string, params: DbParam[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err: Error | null, rows: T[]) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

export async function initDb(db: Database): Promise<void> {
  await run(db, `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE
    )
  `);

  await run(db, `
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      routing_number TEXT,
      account_number TEXT,
      UNIQUE(routing_number, account_number),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await run(db, `
    CREATE TABLE IF NOT EXISTS deposits (
      id TEXT PRIMARY KEY,
      account_id INTEGER,
      amount INTEGER,
      currency TEXT,
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    )
  `);
}

export async function seedData(db: Database): Promise<void> {
  const users = [
    { name: 'Jadzia Dax', accounts: [{ routing: '011000015', account: '6622085487' }] },
    { name: 'James T. Kirk', accounts: [{ routing: '021001208', account: '0018423486' }] },
    { name: 'Jean-Luc Picard', accounts: [{ routing: '021001208', account: '1691452698' }] },
    { name: 'Jonathan Archer', accounts: [{ routing: '011000015', account: '3572176408' }] },
    { name: 'Leonard McCoy', accounts: [{ routing: '011000015', account: '8149516692' }] },
    { name: 'Montgomery Scott', accounts: [{ routing: '011000015', account: '7438979785' }] },
    { name: 'Spock', accounts: [
        { routing: '011000015', account: '1690537988' },
        { routing: '021001208', account: '1690537989' }
      ] 
    },
    { name: 'Wesley Crusher', accounts: [{ routing: '011000015', account: '6018423486' }] }
  ];

  for (const user of users) {
    await run(db, 'INSERT OR IGNORE INTO users (name) VALUES (?)', [user.name]);
    const row = await get<{ id: number }>(db, 'SELECT id FROM users WHERE name = ?', [user.name]);
    const userId = row!.id;

    for (const acc of user.accounts) {
      await run(db, 'INSERT OR IGNORE INTO accounts (user_id, routing_number, account_number) VALUES (?, ?, ?)', [userId, acc.routing, acc.account]);
    }
  }
}
