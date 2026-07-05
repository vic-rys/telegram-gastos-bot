import cron from "node-cron";
import { sumarGastosDelMes } from "./notionClient.js";

// Evita mandar la misma alerta varias veces el mismo día
let ultimaAlertaEnviada = null;

export function iniciarChequeoDeLimite(bot) {
  const hora = Number(process.env.DAILY_CHECK_HOUR ?? 9);
  const limite = Number(process.env.MONTHLY_BUDGET_LIMIT);
  const umbral = Number(process.env.BUDGET_WARNING_THRESHOLD ?? 80);

  if (!limite) {
    console.warn("MONTHLY_BUDGET_LIMIT no está definido, el chequeo de límite no se activará.");
    return;
  }

  // Corre todos los días a la hora configurada
  cron.schedule(`0 ${hora} * * *`, async () => {
    await revisarLimite(bot, limite, umbral);
  });

  console.log(`Chequeo de límite programado todos los días a las ${hora}:00`);
}

async function revisarLimite(bot, limite, umbral) {
  try {
    const { total } = await sumarGastosDelMes();
    const porcentaje = (total / limite) * 100;
    const hoy = new Date().toISOString().split("T")[0];

    if (porcentaje >= 100 && ultimaAlertaEnviada !== `excedido-${hoy}`) {
      await bot.telegram.sendMessage(
        process.env.TELEGRAM_CHAT_ID,
        `🚨 Ya superaron su límite mensual: llevan $${total.toFixed(2)} de $${limite.toFixed(2)} (${porcentaje.toFixed(0)}%)`
      );
      ultimaAlertaEnviada = `excedido-${hoy}`;
    } else if (porcentaje >= umbral && ultimaAlertaEnviada !== `umbral-${hoy}`) {
      await bot.telegram.sendMessage(
        process.env.TELEGRAM_CHAT_ID,
        `⚠️ Van en $${total.toFixed(2)} de $${limite.toFixed(2)} (${porcentaje.toFixed(0)}%) este mes.`
      );
      ultimaAlertaEnviada = `umbral-${hoy}`;
    }
  } catch (err) {
    console.error("Error al revisar el límite de gasto:", err);
  }
}
