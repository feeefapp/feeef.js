#!/usr/bin/env bash
# Publish `feeef` to npm by hand (M-51).
#
# The normal path is CI: push a `v<version>` tag and .github/workflows/publish-npm.yml publishes
# with npm Trusted Publishing (OIDC) and provenance. This script is the manual fallback: it uses
# your own `npm login` session and npm asks for 2FA. It never reads a stored token.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -n "${NPM_TOKEN:-}${NODE_AUTH_TOKEN:-}" ]]; then
  echo "NPM_TOKEN / NODE_AUTH_TOKEN is set: unset it and publish with your own npm login (2FA)." >&2
  exit 1
fi

echo "→ Locked install…"
npm ci

echo "→ Building…"
npm run build

echo "→ Whoami…"
npm whoami

echo "→ Publishing feeef@$(node -p "require('./package.json').version")…"
npm publish --access public "$@"

echo "✓ Published"
