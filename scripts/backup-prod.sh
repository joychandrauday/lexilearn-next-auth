#!/usr/bin/env bash
set -euo pipefail

# Production backup script for OwlPrep (lexilearn-next-auth) on VPS.
# Usage: bash scripts/backup-prod.sh [app_dir]

APP_DIR="${1:-$(pwd)}"
STAMP="$(date +%F-%H%M)"
BACKUP_DIR="/root/backups/owlprep-${STAMP}"

mkdir -p "${BACKUP_DIR}"
echo "-> Saving backup to ${BACKUP_DIR}"

if [ -f "${APP_DIR}/.env.production" ]; then
  cp "${APP_DIR}/.env.production" "${BACKUP_DIR}/.env.production.bak"
  # Extract MONGODB_URI safely without printing it
  MONGODB_URI="$(grep -E '^MONGODB_URI=' "${APP_DIR}/.env.production" | head -n1 | cut -d'=' -f2- | sed 's/^"//;s/"$//')"
elif [ -f "${APP_DIR}/.env" ]; then
  cp "${APP_DIR}/.env" "${BACKUP_DIR}/.env.bak"
  MONGODB_URI="$(grep -E '^MONGODB_URI=' "${APP_DIR}/.env" | head -n1 | cut -d'=' -f2- | sed 's/^"//;s/"$//')"
else
  MONGODB_URI="${MONGODB_URI:-}"
fi

if [ -d "${APP_DIR}/.git" ]; then
  git -C "${APP_DIR}" rev-parse HEAD > "${BACKUP_DIR}/git-head.txt" || true
  git -C "${APP_DIR}" status -s > "${BACKUP_DIR}/git-status.txt" || true
fi

if command -v mongodump >/dev/null 2>&1 && [ -n "${MONGODB_URI:-}" ]; then
  mongodump --uri="${MONGODB_URI}" --out="${BACKUP_DIR}/mongodump"
  echo "-> mongodump completed"
else
  echo "WARN: mongodump or MONGODB_URI missing; skipped DB dump"
fi

if command -v pm2 >/dev/null 2>&1; then
  pm2 save || true
  pm2 jlist > "${BACKUP_DIR}/pm2-list.json" || true
fi

echo "Backup complete: ${BACKUP_DIR}"
