import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const dbPath = path.isAbsolute(config.dbPath) ? config.dbPath : path.join(__dirname, '..', config.dbPath);
const dataDir = path.dirname(dbPath);

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
