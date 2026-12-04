#!/bin/bash
# Forced command for the CI deploy key (see deploy/DEPLOY.md). Reads a gzipped
# tarball of dist/ on stdin, unpacks it as a new release and switches to it.
# The key can do nothing else.
set -euo pipefail
root=/var/www/bitbybit
rel="$root/releases/$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$rel"
if ! tar -xz -C "$rel" --no-same-owner --no-same-permissions || [ ! -f "$rel/index.html" ]; then
  rm -rf "$rel"
  echo "deploy rejected: bad upload" >&2
  exit 1
fi
chmod -R a+rX "$rel"
ln -sfn "$rel" "$root/current.tmp"
mv -T "$root/current.tmp" "$root/current"
# Keep the five newest releases for quick rollback.
find "$root/releases" -mindepth 1 -maxdepth 1 -type d | sort | head -n -5 | xargs -r rm -rf
echo "deployed $(basename "$rel")"
