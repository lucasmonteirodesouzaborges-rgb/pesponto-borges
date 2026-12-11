#!/bin/sh
# Gera o site e atualiza a branch "publicado" (site pronto + server.js para a Hostinger)
set -e
npm test
npx vite build
DEST=${1:-../pub}
find "$DEST" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$DEST"/
cp scripts/publicado-server.js "$DEST"/server.js
cp scripts/publicado-package.json "$DEST"/package.json
printf 'node_modules/\n' > "$DEST"/.gitignore
(cd "$DEST" && npm install --no-audit --no-fund >/dev/null && git add -A && git commit -m "Site publicado" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/session_01AmASsZQNjUXN5mXPCKSQn4" && git push origin publicado)
