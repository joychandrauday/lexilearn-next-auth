import fs from 'fs';
import path from 'path';

// Guard for scripts that can write to the production database.
//
// Dev and production used to share one database. Local dev now points at a
// separate database, so any script whose URI resolves to the production
// database must opt in explicitly AND have a fresh backup on disk:
//
//   CONFIRM_PROD=1 node scripts/<script>.mjs
//
// Backups live outside /tmp in OWLPREP_BACKUP_ROOT (default below).

export const PROD_DB_NAME = process.env.PROD_DB_NAME || 'test_db_l2';
export const BACKUP_ROOT = process.env.OWLPREP_BACKUP_ROOT || '/home/joy/backups/owlprep';
const MAX_BACKUP_AGE_MS = 24 * 60 * 60 * 1000;

export function dbNameFromUri(uri) {
  const m = String(uri || '').match(/\/\/([^/]+)\/([^?]+)/);
  return m ? decodeURIComponent(m[2]) : '';
}

function newestBackup() {
  if (!fs.existsSync(BACKUP_ROOT)) return null;
  const entries = fs
    .readdirSync(BACKUP_ROOT)
    .map((name) => ({ name, full: path.join(BACKUP_ROOT, name) }))
    .filter((e) => fs.statSync(e.full).isDirectory())
    .sort((a, b) => (a.name < b.name ? 1 : -1));
  return entries[0]?.full || null;
}

/**
 * Throws unless writing to production is explicitly confirmed and a fresh
 * backup covering every collection the script may touch exists.
 */
export function assertProdAccess({ scriptName, mongoUri, collections = [], backupPath }) {
  const db = dbNameFromUri(mongoUri);
  const isProd = db === PROD_DB_NAME;
  if (!isProd) return { db, isProd: false };

  if (process.env.CONFIRM_PROD !== '1') {
    throw new Error(
      `${scriptName}: refusing to write to the production database (${db}). ` +
        `Take a backup, then re-run with CONFIRM_PROD=1.`
    );
  }

  const backup = backupPath || newestBackup();
  if (!backup || !fs.existsSync(backup)) {
    throw new Error(
      `${scriptName}: no backup found under ${BACKUP_ROOT}. Create one before writing to production.`
    );
  }

  const age = Date.now() - fs.statSync(backup).mtimeMs;
  if (age > MAX_BACKUP_AGE_MS) {
    throw new Error(`${scriptName}: the newest backup (${backup}) is older than 24h.`);
  }

  for (const collection of collections) {
    const file = path.join(backup, `${collection}.json`);
    if (!fs.existsSync(file)) {
      throw new Error(`${scriptName}: backup ${backup} does not cover collection "${collection}".`);
    }
  }

  return { db, isProd: true, backup };
}
