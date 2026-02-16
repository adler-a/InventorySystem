import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'inventory.db');
const db = new Database(dbPath);

const hashPassword = (plain) => bcrypt.hashSync(plain, 12);

// Default password for seeded users: SecurePass123!
const defaultPassword = hashPassword('SecurePass123!');

// Create 41 sample branches
const branchNames = [
  'Central HQ', 'North District', 'South District', 'East District', 'West District',
  'Branch 06', 'Branch 07', 'Branch 08', 'Branch 09', 'Branch 10',
  'Branch 11', 'Branch 12', 'Branch 13', 'Branch 14', 'Branch 15',
  'Branch 16', 'Branch 17', 'Branch 18', 'Branch 19', 'Branch 20',
  'Branch 21', 'Branch 22', 'Branch 23', 'Branch 24', 'Branch 25',
  'Branch 26', 'Branch 27', 'Branch 28', 'Branch 29', 'Branch 30',
  'Branch 31', 'Branch 32', 'Branch 33', 'Branch 34', 'Branch 35',
  'Branch 36', 'Branch 37', 'Branch 38', 'Branch 39', 'Branch 40', 'Branch 41'
];

const insertBranch = db.prepare(`
  INSERT OR IGNORE INTO branches (id, code, name, region) VALUES (?, ?, ?, ?)
`);

branchNames.forEach((name, i) => {
  const id = i + 1;
  const code = `BR${String(id).padStart(3, '0')}`;
  const region = ['North', 'South', 'East', 'West', 'Central'][i % 5];
  insertBranch.run(id, code, name, region);
});

// Super Admin
db.prepare(`
  INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, role_id, branch_id, is_active)
  VALUES (1, 'superadmin', 'superadmin@system.local', ?, 'Super Administrator', 1, NULL, 1)
`).run(defaultPassword);

// Main Office User
db.prepare(`
  INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, role_id, branch_id, is_active)
  VALUES (2, 'mainoffice', 'mainoffice@system.local', ?, 'Main Office User', 2, 1, 1)
`).run(defaultPassword);

// Branch users (one per branch for first 5 branches as example)
for (let i = 1; i <= 5; i++) {
  db.prepare(`
    INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name, role_id, branch_id, is_active)
    VALUES (?, ?, ?, ?, ?, 3, ?, 1)
  `).run(2 + i, `branch${i}`, `branch${i}@branch.local`, defaultPassword, `Branch User ${i}`, i);
}

console.log('Seed completed.');
console.log('Default password for all seeded users: SecurePass123!');
console.log('Logins: superadmin, mainoffice, branch1..branch5');
db.close();
