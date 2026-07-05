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
4. **Importante**: como creas una base de datos nueva cada mes, cuando
   empiece un nuevo ciclo tendrás que:
   - Compartir la integración con la nueva base (paso 2)
   - Actualizar `NOTION_DATABASE_ID` en tu `.env` con el ID nuevo
   - Reiniciar el bot

   Si esto se siente tedioso, la alternativa a futuro es migrar a una sola
   base de datos permanente con una columna "Mes", así nunca hay que tocar
   la configuración. Puedo ayudarte con esa migración cuando quieras.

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

## 6. Alertas de límite mensual

Configuradas en `.env`:
- `MONTHLY_BUDGET_LIMIT`: el límite mensual en pesos
- `BUDGET_WARNING_THRESHOLD`: a qué % del límite quieres el primer aviso (ej. 80)
- `DAILY_CHECK_HOUR`: a qué hora del día corre el chequeo (0-23)

El bot manda una alerta cuando cruzan el umbral, y otra distinta si llegan al 100%.
Solo una alerta de cada tipo por día, para no ser repetitivo.

## 7. Dónde correrlo (producción)

Este proyecto usa **polling** (Telegraf sin webhook configurado), lo que significa
que el proceso debe quedarse corriendo. Opciones sencillas:

- **Railway** o **Render**: conectas el repo de GitHub, configuras las variables
  de entorno desde su dashboard, y listo — quedan gratis o casi gratis para este volumen.
- **VPS propio** (ej. DigitalOcean, un droplet barato): usa `pm2` para mantenerlo
  vivo (`npm i -g pm2 && pm2 start index.js --name gastos-bot`).

Si prefieres evitar mantener un servidor tú mismo, este mismo flujo (Telegram →
Claude → Notion) también se puede armar en **n8n** o **Make** usando nodos de
webhook + HTTP request a la API de Anthropic + nodo de Notion, sin este código.
Puedo ayudarte a armar esa versión si en algún momento prefieres ese camino.

## Estructura del proyecto

```
telegram-gastos-bot/
├── index.js                 # Punto de entrada
├── src/
│   ├── bot.js                # Lógica del bot de Telegram (mensajes, /resumen)
│   ├── claudeExtractor.js     # Llamada a Claude para interpretar el gasto
│   ├── notionClient.js        # Crear y consultar registros en Notion
│   └── limiteChecker.js       # Job diario de alerta de límite
├── .env.example
└── package.json
```
