#!/bin/sh
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

# The seed only upserts users and inserts sample expenses into an empty
# database, so it is safe to run on every start. Set SEED_ON_START=false to skip.
if [ "${SEED_ON_START:-true}" = "true" ]; then
  echo "Seeding database..."
  npx prisma db seed
fi

exec "$@"
