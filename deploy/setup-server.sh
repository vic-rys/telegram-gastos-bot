#!/usr/bin/env bash
#
# setup-server.sh
#
# Configuración inicial de un Droplet de DigitalOcean (Ubuntu 22.04/24.04)
# para correr el bot de gastos de Telegram + Claude + Notion.
#
# CÓMO USARLO:
#   1. Conéctate a tu Droplet: ssh root@TU_IP
#   2. Sube este script (scp desde tu compu, o copia/pega su contenido con nano)
#   3. Dale permisos y córrelo:
#        chmod +x setup-server.sh
#        ./setup-server.sh
#
# Este script instala Node.js, git, pm2, crea un usuario sin privilegios de
# root para correr el bot, configura un firewall básico, y deja todo listo
# para clonar el repo y arrancar el bot.

set -euo pipefail

echo "=================================================="
echo " Configurando el servidor para el bot de gastos"
echo "=================================================="

# --- 1. Actualizar el sistema ---
echo ""
echo "--> Actualizando paquetes del sistema..."
apt update -y
apt upgrade -y

# --- 2. Instalar Node.js (versión LTS) ---
echo ""
echo "--> Instalando Node.js 20 LTS..."
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt install -y nodejs
else
  echo "Node.js ya está instalado: $(node -v)"
fi

# --- 3. Instalar git ---
echo ""
echo "--> Instalando git..."
apt install -y git

# --- 4. Instalar pm2 globalmente ---
echo ""
echo "--> Instalando pm2 (mantiene el bot corriendo 24/7)..."
npm install -g pm2

# --- 5. Crear un usuario sin privilegios para correr el bot ---
# Correr aplicaciones como root no es buena práctica de seguridad.
echo ""
echo "--> Creando usuario 'botuser' para correr la aplicación..."
if id "botuser" &>/dev/null; then
  echo "El usuario 'botuser' ya existe."
else
  adduser --disabled-password --gecos "" botuser
  usermod -aG sudo botuser
  echo "Usuario 'botuser' creado."
fi

# --- 6. Firewall básico ---
# Como el bot usa polling (no recibe webhooks), no necesitamos abrir
# ningún puerto entrante más que SSH.
echo ""
echo "--> Configurando firewall (ufw)..."
apt install -y ufw
ufw allow OpenSSH
ufw --force enable
ufw status

echo ""
echo "=================================================="
echo " ¡Listo! El servidor está preparado."
echo "=================================================="
echo ""
echo "Siguientes pasos:"
echo "  1. Cambia al usuario nuevo:        su - botuser"
echo "  2. Clona tu repo:                  git clone <URL_DE_TU_REPO> telegram-gastos-bot"
echo "     (o sube la carpeta con scp/rsync si no usas git)"
echo "  3. Entra a la carpeta e instala:   cd telegram-gastos-bot && npm install"
echo "  4. Crea tu .env:                   cp .env.example .env && nano .env"
echo "  5. Corre el script de arranque:    bash deploy/start-bot.sh"
echo ""
