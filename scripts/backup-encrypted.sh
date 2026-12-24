#!/bin/sh
# Encrypted daily backup on the server: database + uploaded media, kept for 14 days.
#
# One-time setup (on the server, in ~/mermok):
#   openssl rand -base64 48 > ~/.mermok-backup-key && chmod 600 ~/.mermok-backup-key
#   (keep a copy of this key somewhere safe OFF the server – without it the backups cannot be opened)
#   crontab -e   →   15 3 * * * cd ~/mermok && sh scripts/backup-encrypted.sh >> ~/mermok-backups/backup.log 2>&1
#
# Needs: docker compose with the services "postgres" and "api" (uploads under /app/apps/api/uploads).
set -eu
KEY="${BACKUP_KEY_FILE:-$HOME/.mermok-backup-key}"
DIR="${BACKUP_DIR:-$HOME/mermok-backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
STAMP=$(date -u +%Y-%m-%dT%H%M%SZ)

[ -r "$KEY" ] || { echo "backup key $KEY missing – see setup at the top of this script"; exit 1; }
mkdir -p "$DIR"
chmod 700 "$DIR"
umask 077

# database (plain SQL, compressed, AES-256 encrypted)
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" --no-owner "$POSTGRES_DB"' \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$KEY" -out "$DIR/db-$STAMP.sql.gz.enc"

# uploaded media (images, workshop film)
docker compose exec -T api sh -c 'cd /app/apps/api && tar -cf - uploads 2>/dev/null || true' \
  | gzip -6 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$KEY" -out "$DIR/media-$STAMP.tar.gz.enc"

# an (encrypted, compressed) dump under 300 bytes means pg_dump failed
SIZE=$(wc -c < "$DIR/db-$STAMP.sql.gz.enc")
[ "$SIZE" -gt 300 ] || { echo "backup $STAMP looks empty ($SIZE bytes)"; exit 1; }

find "$DIR" -name '*.enc' -mtime +"$KEEP_DAYS" -delete
echo "backup $STAMP done: db $(du -h "$DIR/db-$STAMP.sql.gz.enc" | cut -f1), media $(du -h "$DIR/media-$STAMP.tar.gz.enc" | cut -f1)"
