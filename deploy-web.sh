#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
name="${WEB_FUNCTION_NAME:-builder-personality}"
region="${AWS_REGION:-${AWS_DEFAULT_REGION:-us-west-2}}"
stage="$(mktemp -d "${TMPDIR:-/tmp}/builder-web.XXXXXXXX")"
trap 'rm -rf "$stage"' EXIT

# Copy an allowlist, never the repository or the credential files.
mkdir -p "$stage/public/icons" "$stage/public/how-it-works" "$stage/data"
cp package.json package-lock.json server.js "$stage/"
cp public/index.html public/app.js public/style.css "$stage/public/"
cp public/how-it-works/index.html "$stage/public/how-it-works/"
cp public/icons/*.svg "$stage/public/icons/"
cp data/questions.json "$stage/data/"

# deploy packages node_modules as-is; it does not install dependencies.
(cd "$stage" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)

aws lambda-web deploy \
  --name "$name" --region "$region" --code "$stage" \
  --runtime nodejs24.x --entry-point server.js --create
