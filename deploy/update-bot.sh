#!/usr/bin/env bash
#
# update-bot.sh
#
# Corre esto en el SERVIDOR cada vez que subiste cambios de código
# (ej. después de modificar claudeExtractor.js o notionClient.js
# por un cambio en tu base de Notion).
#
# Requiere que el proyecto esté clonado con git en esta carpeta.

set -euo pipefail

echo "--> Descargando los últimos cambios..."
git pull

echo "--> Instalando dependencias (por si cambiaron)..."
npm install

echo "--> Reiniciando el bot..."
pm2 restart gastos-bot

echo ""
echo "Listo. Revisa los logs para confirmar que arrancó bien:"
echo "  pm2 logs gastos-bot --lines 30"
