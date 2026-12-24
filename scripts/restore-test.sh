#!/bin/sh
# Proves that the newest encrypted backup can really be restored – without touching the live data.
# It decrypts the newest db backup into a temporary database "mermok_restore_test", counts a few
# tables, compares them with the live database and drops the temporary database again.
#
#   cd ~/mermok && sh scripts/restore-test.sh
set -eu
KEY="${BACKUP_KEY_FILE:-$HOME/.mermok-backup-key}"
DIR="${BACKUP_DIR:-$HOME/mermok-backups}"
FILE=$(ls -1t "$DIR"/db-*.sql.gz.enc 2>/dev/null | head -1)
[ -n "$FILE" ] || { echo "no backup found in $DIR"; exit 1; }
echo "testing $FILE"

PSQL='psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER"'
docker compose exec -T postgres sh -c "$PSQL -d postgres -c 'DROP DATABASE IF EXISTS mermok_restore_test' -c 'CREATE DATABASE mermok_restore_test'"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$KEY" -in "$FILE" | gunzip \
  | docker compose exec -T postgres sh -c "$PSQL -d mermok_restore_test" > /dev/null

COUNT='SELECT (SELECT count(*) FROM "Product") || '"'"' products, '"'"' || (SELECT count(*) FROM "OrderRequest") || '"'"' orders, '"'"' || (SELECT count(*) FROM "Customer") || '"'"' customers'"'"';'
BACKUP=$(echo "$COUNT" | docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -tA -U "$POSTGRES_USER" -d mermok_restore_test')
LIVE=$(echo "$COUNT" | docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -tA -U "$POSTGRES_USER" -d "$POSTGRES_DB"')
echo "backup : $BACKUP"
echo "live   : $LIVE"
docker compose exec -T postgres sh -c "$PSQL -d postgres -c 'DROP DATABASE mermok_restore_test'"
echo "restore test OK"
