#!/usr/bin/env bash
#
# start-bot.sh
#
# Arranca el bot con pm2 y lo deja configurado para sobrevivir reinicios
# del servidor. Correr esto UNA VEZ después de la primera instalación.
#
# Requiere que ya hayas hecho: npm install  y  configurado tu .env

set -euo pipefail

if [ ! -f ".env" ]; then
  echo "ERROR: no encuentro un archivo .env en esta carpeta."
  echo "Copia .env.example a .env y llena tus valores antes de continuar."
  exit 1
fi

echo "--> Arrancando el bot con pm2..."
pm2 start index.js --name gastos-bot

echo ""
echo "--> Configurando pm2 para que arranque solo tras un reinicio del servidor..."
pm2 startup systemd -u "$(whoami)" --hp "$HOME" | tail -n 1 > /tmp/pm2_startup_cmd.sh
echo "Ejecuta la siguiente línea (pm2 la generó para tu usuario):"
cat /tmp/pm2_startup_cmd.sh
echo ""
echo "Cópiala y pégala en la terminal (puede pedir sudo)."
read -p "Presiona Enter después de haberla ejecutado para continuar..."

pm2 save

echo ""
echo "=================================================="
echo " El bot está corriendo y configurado para persistir."
echo "=================================================="
echo ""
echo "Comandos útiles:"
echo "  pm2 status              -> ver si está corriendo"
echo "  pm2 logs gastos-bot     -> ver logs en vivo"
echo "  pm2 restart gastos-bot  -> reiniciar (usar después de actualizar código)"
echo "  pm2 stop gastos-bot     -> detenerlo"
