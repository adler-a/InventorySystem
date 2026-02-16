/**
 * Run from server folder: node scripts/check-login.js [username] [password]
 * Default: superadmin / SecurePass123!
 * Use this to verify the DB has users and the password works.
 */
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'inventory.db');

let username = process.argv[2] || 'superadmin';
let password = process.argv[3] || 'SecurePass123!';

try {
  const db = new Database(dbPath);
  const user = db.prepare(`
    SELECT u.id, u.username, u.password_hash, u.full_name, u.is_active, r.name as role_name
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.username = ? COLLATE NOCASE
  `).get(username);

  if (!user) {
    console.log('Result: user not found. Usernames in DB:');
    const all = db.prepare('SELECT username FROM users').all();
    console.log(all.length ? all.map((r) => r.username).join(', ') : '(no users - run npm run db:init and npm run db:seed from project root)');
    process.exit(1);
  }
  if (!user.is_active) {
    console.log('Result: user is inactive.');
    process.exit(1);
  }

  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) {
    console.log('Result: wrong password. (Default for seeded users: SecurePass123!)');
    process.exit(1);
  }

  console.log('Result: OK. Login would succeed for', user.username, '(' + user.role_name + ')');
  db.close();
} catch (e) {
  if (e.code === 'SQLITE_CANTOPEN' || e.message?.includes('no such file')) {
    console.log('Database not found at', dbPath);
    console.log('Run from project root: npm run db:init && npm run db:seed');
  } else {
    console.error(e);
  }
  process.exit(1);
}
