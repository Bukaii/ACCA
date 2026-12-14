#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SITE_DIR="$ROOT_DIR/_site"

cd "$ROOT_DIR"

for required in web data/web data/web-test; do
  if [[ ! -d "$required" ]]; then
    echo "::error::Falta el directorio requerido: $required"
    exit 1
  fi
done

rm -rf "$SITE_DIR"
mkdir -p "$SITE_DIR/data"
cp -R web/. "$SITE_DIR/"
cp -R data/web "$SITE_DIR/data/web"
cp -R data/web-test "$SITE_DIR/data/web-test"

echo "Dashboard preparado en _site/ para Cloudflare Pages."
