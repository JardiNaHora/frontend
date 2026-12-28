#!/bin/sh
# Gera em build/ a demonstração sem servidor, com uma política que só libera o fundo do mapa.
set -e
REACT_APP_DEMO=true PUBLIC_URL="${PUBLIC_URL:-/frontend}" npm run build
politica="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; manifest-src 'self'; base-uri 'none'; form-action 'none'"
sed -i "s|<head>|<head><meta http-equiv=\"Content-Security-Policy\" content=\"$politica\">|" build/index.html
grep -q "Content-Security-Policy" build/index.html
touch build/.nojekyll
