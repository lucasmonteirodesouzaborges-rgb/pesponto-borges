#!/bin/sh
# Gera o site e atualiza a branch "publicado" (site pronto + server.js para a Hostinger).
# Uso: scripts/publicar.sh [pasta-da-branch-publicado]   (padrão: ../pub, um clone da branch "publicado")
# A versão vem de um lugar só: VERSAO_APP em src/store.js.
set -e
VERSAO=$(sed -n "s/^export const VERSAO_APP = '\(v[0-9]*\)'.*/\1/p" src/store.js)
[ -n "$VERSAO" ] || { echo "Não achei VERSAO_APP em src/store.js"; exit 1; }
NUM=$(echo "$VERSAO" | tr -d v)
npm test
npx vite build
DEST=${1:-../pub}
[ -d "$DEST/.git" ] || { echo "A pasta $DEST não é um clone da branch publicado."; exit 1; }
find "$DEST" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$DEST"/
sed "s/versao: 'v[0-9]*'/versao: '$VERSAO'/" scripts/publicado-server.js > "$DEST"/server.js
sed "s/\"version\": \"[^\"]*\"/\"version\": \"$NUM.0.0\"/" scripts/publicado-package.json > "$DEST"/package.json
printf 'node_modules/\n' > "$DEST"/.gitignore
cd "$DEST"
npm install --no-audit --no-fund >/dev/null
git add -A
echo "---- Vai para o ar ($VERSAO): ----"
git status --short
printf 'Publicar agora? (s/N) '
read R
[ "$R" = "s" ] || [ "$R" = "S" ] || { echo "Cancelado. Nada foi enviado."; exit 0; }
git commit -m "Site publicado $VERSAO"
git push origin publicado
