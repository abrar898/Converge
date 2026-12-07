#!/usr/bin/env bash
# Render build: Python deps, React bundle, static files.
set -o errexit

pip install --upgrade pip
pip install -r requirements.txt

npm --prefix frontend ci
npm --prefix frontend run build

python manage.py collectstatic --noinput
