#!/usr/bin/env bash
# Render start: prepare the database, then serve HTTP + WebSockets with Daphne.
set -o errexit

python manage.py migrate --noinput
python manage.py seed_data
exec daphne -b 0.0.0.0 -p "${PORT:-8000}" config.asgi:application
