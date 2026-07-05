# Bot de gastos: Telegram + Claude + Notion

Escribes un gasto en lenguaje natural en un chat de Telegram, Claude lo interpreta
y estructura, y se guarda automáticamente como una fila en tu base de datos de Notion.
También incluye `/resumen` y una alerta diaria si se acercan a su límite mensual.

## 1. Requisitos previos

- Node.js 18 o superior
- Una cuenta de Telegram
- Una API key de Anthropic (https://console.anthropic.com)
- Una integración de Notion con acceso a tu base de datos de gastos

## 2. Configurar el bot de Telegram

1. Habla con **@BotFather** en Telegram, usa `/newbot` y sigue los pasos.
2. Guarda el token que te da — es tu `TELEGRAM_BOT_TOKEN`.
3. Agrega el bot al grupo donde tú y tu pareja van a escribir sus gastos.
4. Para obtener el `TELEGRAM_CHAT_ID` del grupo: agrega temporalmente a
   **@userinfobot** al grupo, te va a mostrar el ID (empieza con `-`).
5. Para saber los `TELEGRAM_USER_ID` de cada quien: corran el bot una vez
   (`npm start`), escriban un mensaje cada uno, y verán su `user_id` impreso
   en la consola. Cópienlos al `.env`.

## 3. Configurar Notion

1. Ve a https://www.notion.so/my-integrations y crea una integración interna.
   Copia el **Internal Integration Token** — es tu `NOTION_API_KEY`.
2. Abre tu base de datos de gastos del mes actual en Notion, click en los
   `•••` de arriba a la derecha → **Conexiones** → agrega tu integración.
3. Copia el ID de la base de datos desde la URL:
   `https://notion.so/<workspace>/<NOTION_DATABASE_ID>?v=...`
4. **Ya no tienes que hacer esto cada mes.** El bot detecta automáticamente
   cuando empieza un mes nuevo, clona el esquema completo de la base anterior
   (categorías, cuentas, todos los selects) y crea la base nueva en Notion,
   dentro de tu página "Control de Gastos". Ver la sección **Rollover mensual automático**
   más abajo — solo necesitas un paso extra de configuración (`NOTION_PARENT_PAGE_ID`)
   y compartir esa página padre una sola vez, nunca más cada base individual.

## 4. Instalación

```bash
npm install
cp .env.example .env
# Llena todos los valores en .env
npm start
```

Si todo está bien configurado, verás `Bot corriendo. Ctrl+C para detener.`
en la consola, y el bot ya responde en tu grupo de Telegram.

## 5. Cómo se usa

- Escribe cualquier gasto en lenguaje natural:
  > pagué 350 del súper en Walmart con la Amex

  El bot responde confirmando y lo guarda en Notion.
- `/resumen` — muestra el total del mes y el desglose por categoría.
- `/start` — mensaje de bienvenida con instrucciones rápidas.
- **Fotos de tickets**: manda la foto de un recibo (con o sin texto de acompañamiento)
  y Claude lee el total, la tienda, el IVA y el número de ticket directo de la imagen.

## 6. Alertas de límite mensual

Configuradas en `.env`:
- `MONTHLY_BUDGET_LIMIT`: el límite mensual en pesos
- `BUDGET_WARNING_THRESHOLD`: a qué % del límite quieres el primer aviso (ej. 80)
- `DAILY_CHECK_HOUR`: a qué hora del día corre el chequeo (0-23)

El bot manda una alerta cuando cruzan el umbral, y otra distinta si llegan al 100%.
Solo una alerta de cada tipo por día, para no ser repetitivo.

## 6.5 Rollover mensual automático (sin pasos manuales)

El bot ya no depende de que actualices `NOTION_DATABASE_ID` a mano cada mes.

**Cómo funciona:**
- Guarda en `data/current-database.json` cuál es la base de datos vigente y de qué mes es
- Todos los días a las 00:10 revisa si el mes cambió
- Si cambió: toma el esquema de la base del mes anterior (categorías, cuentas, selects,
  todo tal cual), crea una base nueva llamada `💸 Gastos de <Mes> <Año>` dentro de tu
  página "Control de Gastos", y empieza a registrar ahí
- Les avisa por Telegram: *"📅 ¡Nuevo mes! Ya creé 'Gastos de Agosto 2026' en Notion..."*
- Si el servidor estuvo apagado justo el día 1, no pasa nada — lo detecta en cuanto
  vuelve a prender, porque revisa contra la fecha real, no un contador de días

**Configuración necesaria (una sola vez):**
1. Agrega `NOTION_PARENT_PAGE_ID` a tu `.env` — es el ID de tu página "Control de Gastos"
   (se ve en la URL: `notion.so/tuworkspace/<ESTE_ID>`)
2. Comparte **esa página padre** (no cada base individual) con tu integración de Notion,
   igual que hiciste con la base actual (`•••` → Conexiones)
3. Listo. Cualquier base que el bot cree dentro de esa página hereda el acceso
   automáticamente — nunca más tienes que compartir una base nueva a mano.

**Limitación a tener en cuenta:** si alguna columna de tu base usa fórmulas, rollups,
o relaciones con otra base, esas no se pueden clonar automáticamente (dependen de la
base específica). El bot te avisa en los logs cuáles se omitieron, para que las
agregues a mano en la base nueva si las llegas a necesitar.

## 7. Dónde correrlo (producción)

Este proyecto usa **polling** (Telegraf sin webhook configurado), lo que significa
que el proceso debe quedarse corriendo. Opciones sencillas:

- **Railway** o **Render**: conectas el repo de GitHub, configuras las variables
  de entorno desde su dashboard, y listo — quedan gratis o casi gratis para este volumen.
- **VPS propio** (ej. DigitalOcean, un droplet barato): ver la carpeta `deploy/`
  con scripts que automatizan todo el proceso.

### Desplegando en un VPS (ej. DigitalOcean)

En la carpeta `deploy/` hay tres scripts:

1. **`setup-server.sh`** — correr UNA VEZ en un servidor nuevo. Instala Node.js,
   git, pm2, crea un usuario sin privilegios de root, y configura un firewall básico.
   ```bash
   scp -r deploy root@TU_IP:~/
   ssh root@TU_IP
   chmod +x deploy/setup-server.sh
   ./deploy/setup-server.sh
   ```

2. **`start-bot.sh`** — correr UNA VEZ después de clonar el proyecto y configurar
   tu `.env`. Arranca el bot con pm2 y lo deja persistente tras reinicios.
   ```bash
   su - botuser
   git clone <URL_DE_TU_REPO> telegram-gastos-bot
   cd telegram-gastos-bot
   npm install
   cp .env.example .env && nano .env    # llena tus valores reales
   bash deploy/start-bot.sh
   ```

3. **`update-bot.sh`** — correr cada vez que subiste cambios de código
   (ej. tras un cambio de esquema en Notion). Hace `git pull`, reinstala
   dependencias si hace falta, y reinicia el bot con pm2.
   ```bash
   bash deploy/update-bot.sh
   ```

Si prefieres evitar mantener un servidor tú mismo, este mismo flujo (Telegram →
Claude → Notion) también se puede armar en **n8n** o **Make** usando nodos de
webhook + HTTP request a la API de Anthropic + nodo de Notion, sin este código.
Puedo ayudarte a armar esa versión si en algún momento prefieres ese camino.

## Estructura del proyecto

```
telegram-gastos-bot/
├── index.js                      # Punto de entrada
├── src/
│   ├── bot.js                     # Lógica del bot de Telegram (mensajes, fotos, /resumen)
│   ├── claudeExtractor.js          # Llamada a Claude para interpretar el gasto (texto e imagen)
│   ├── notionClient.js             # Crear y consultar registros en Notion
│   ├── monthlyDatabaseManager.js   # Detecta el cambio de mes y clona/crea la base nueva
│   ├── monthlyRollover.js          # Cron diario que dispara la revisión de mes
│   └── limiteChecker.js            # Job diario de alerta de límite
├── deploy/                        # Scripts para configurar y actualizar el VPS
├── data/                          # Estado local (qué base es la vigente) — no se sube a git
├── .env.example
└── package.json
```
