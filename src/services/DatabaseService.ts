import sqlite3 from 'sqlite3';
import { ErrorRecord, Solution, ErrorPattern } from '../models/ErrorRecord.js';

export class DatabaseService {
  private db: sqlite3.Database;

  constructor(dbPath: string = './error_learning.db') {
    this.db = new sqlite3.Database(dbPath);
    this.initializeDatabase();
  }

  private initializeDatabase(): void {
    this.db.serialize(() => {
      this.db.run(`
        CREATE TABLE IF NOT EXISTS error_records (
          id TEXT PRIMARY KEY,
          error_signature TEXT NOT NULL,
          raw_error TEXT NOT NULL,
          language TEXT,
          framework TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      this.db.run(`
        CREATE TABLE IF NOT EXISTS solutions (
          id TEXT PRIMARY KEY,
          error_record_id TEXT NOT NULL,
          solution_text TEXT NOT NULL,
          code TEXT,
          confidence REAL NOT NULL DEFAULT 0.5,
          is_verified BOOLEAN DEFAULT FALSE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (error_record_id) REFERENCES error_records (id)
        )
      `);

      this.db.run(`
        CREATE TABLE IF NOT EXISTS error_patterns (
          id TEXT PRIMARY KEY,
          pattern TEXT NOT NULL UNIQUE,
          common_solutions TEXT NOT NULL,
          frequency INTEGER DEFAULT 1,
          last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);
    });
  }

  async saveError(errorRecord: ErrorRecord): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO error_records (id, error_signature, raw_error, language, framework, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          errorRecord.id,
          errorRecord.errorSignature,
          errorRecord.rawError,
          errorRecord.language,
          errorRecord.framework,
          errorRecord.createdAt.toISOString(),
        ],
        function (err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  async saveSolution(solution: Solution): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.run(
        `INSERT INTO solutions (id, error_record_id, solution_text, code, confidence, is_verified, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          solution.id,
          solution.errorRecordId,
          solution.solutionText,
          solution.code,
          solution.confidence,
          solution.isVerified,
          solution.createdAt.toISOString(),
        ],
        function (err) {
          if (err) reject(err);
          else resolve();
        }
      );
    });
  }

  async getErrorsByPattern(pattern: string): Promise<ErrorRecord[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM error_records WHERE error_signature LIKE ?`,
        [`%${pattern}%`],
        (err, rows: any[]) => {
          if (err) {
            reject(err);
          } else {
            const results = rows.map(row => ({
              id: row.id,
              errorSignature: row.error_signature,
              rawError: row.raw_error,
              language: row.language,
              framework: row.framework,
              createdAt: new Date(row.created_at),
            }));
            resolve(results);
          }
        }
      );
    });
  }

  async getSolutionsForError(errorRecordId: string): Promise<Solution[]> {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT * FROM solutions WHERE error_record_id = ? ORDER BY confidence DESC`,
        [errorRecordId],
        (err, rows: any[]) => {
          if (err) {
            reject(err);
          } else {
            const results = rows.map(row => ({
              id: row.id,
              errorRecordId: row.error_record_id,
              solutionText: row.solution_text,
              code: row.code,
              confidence: row.confidence,
              isVerified: row.is_verified,
              createdAt: new Date(row.created_at),
            }));
            resolve(results);
          }
        }
      );
    });
  }

  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}