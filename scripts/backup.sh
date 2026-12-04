#!/bin/sh
# Nightly PostgreSQL backup to Cloudflare R2 (S3 API), keeping 30 days.
# Needs: S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY, BACKUP_BUCKET (default mermok-backups), PG* env vars.
set -eu
STAMP=$(date -u +%Y-%m-%dT%H%M%SZ)
FILE=/tmp/mermok-$STAMP.sql.gz
BUCKET=${BACKUP_BUCKET:-mermok-backups}
export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" AWS_DEFAULT_REGION=auto

pg_dump --no-owner --format=plain | gzip -9 > "$FILE"
aws s3 cp "$FILE" "s3://$BUCKET/db/$(basename "$FILE")" --endpoint-url "$S3_ENDPOINT"
rm -f "$FILE"

# prune backups older than 30 days
CUTOFF=$(date -u -d '30 days ago' +%Y-%m-%d 2>/dev/null || date -u -v-30d +%Y-%m-%d)
aws s3 ls "s3://$BUCKET/db/" --endpoint-url "$S3_ENDPOINT" | while read -r _ _ _ name; do
  day=$(echo "$name" | sed -E 's/^mermok-([0-9]{4}-[0-9]{2}-[0-9]{2}).*/\1/')
  if [ "$day" \< "$CUTOFF" ]; then
    aws s3 rm "s3://$BUCKET/db/$name" --endpoint-url "$S3_ENDPOINT"
  fi
done
echo "backup $STAMP done"
