import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  }
  all(sql: string, ...params: SQLInputValue[]): any[] {
    return this.db.prepare(sql).all(...params);
  }
  get(sql: string, ...params: SQLInputValue[]): any {
    return this.db.prepare(sql).get(...params);
  }
  run(sql: string, ...params: SQLInputValue[]) {
    return this.db.prepare(sql).run(...params);
  }
  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  migrate() {
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)',
    );
    for (const name of readdirSync(resolve('db/migrations'))
      .filter((n) => n.endsWith('.sql'))
      .sort()) {
      if (!this.get('SELECT name FROM schema_migrations WHERE name=?', name)) {
        this.transaction(() => {
          this.db.exec(readFileSync(resolve('db/migrations', name), 'utf8'));
          this.run('INSERT INTO schema_migrations VALUES (?,?)', name, new Date().toISOString());
        });
      }
    }
  }
  close() {
    this.db.close();
  }
}
