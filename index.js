import "dotenv/config";
import { bot } from "./src/bot.js";
import { iniciarChequeoDeLimite } from "./src/limiteChecker.js";
import { iniciarRolloverMensual } from "./src/monthlyRollover.js";
import { obtenerDatabaseIdVigente } from "./src/monthlyDatabaseManager.js";

const REQUIRED_ENV = [
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_CHAT_ID",
  "ANTHROPIC_API_KEY",
  "NOTION_API_KEY",
  "NOTION_DATABASE_ID",
];

const faltantes = REQUIRED_ENV.filter((key) => !process.env[key]);
if (faltantes.length > 0) {
  console.error(`Faltan variables de entorno: ${faltantes.join(", ")}`);
  console.error("Copia .env.example a .env y llena los valores antes de correr el bot.");
  process.exit(1);
}

if (!process.env.NOTION_PARENT_PAGE_ID) {
  console.warn(
    "NOTION_PARENT_PAGE_ID no está definido: el bot seguirá funcionando con la base actual, " +
      "pero no podrá crear automáticamente la base del siguiente mes."
  );
}

// Deja lista la configuración de la base del mes vigente (o la adopta si es la primera vez)
await obtenerDatabaseIdVigente();

iniciarChequeoDeLimite(bot);
iniciarRolloverMensual(bot);

bot.launch();
console.log("Bot corriendo. Ctrl+C para detener.");

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
