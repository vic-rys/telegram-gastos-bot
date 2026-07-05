import { Telegraf } from "telegraf";
import { extraerGasto, extraerGastoDeImagen } from "./claudeExtractor.js";
import { crearGastoEnNotion, sumarGastosDelMes } from "./notionClient.js";

export const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

function resolverTitular(ctx) {
  const userId = String(ctx.from.id);
  if (userId === process.env.TELEGRAM_USER_ID_VICTOR) return "Victor";
  if (userId === process.env.TELEGRAM_USER_ID_NUBIA) return "Nubia";
  return null;
}

const formatoMoneda = (n) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

// Mensajes normales de texto -> intentar interpretarlos como gasto
bot.on("text", async (ctx) => {
  // Ignora comandos (empiezan con "/"), esos los maneja Telegraf aparte
  if (ctx.message.text.startsWith("/")) return;

  const titular = resolverTitular(ctx);
  if (!titular) {
    console.log(
      `Mensaje de un usuario no reconocido. user_id=${ctx.from.id}. ` +
        `Agrega este ID a TELEGRAM_USER_ID_VICTOR o TELEGRAM_USER_ID_NUBIA en tu .env`
    );
    return ctx.reply(
      "No reconozco tu usuario todavía. Pídele a quien administra el bot que agregue tu ID a la configuración."
    );
  }

  try {
    const gasto = await extraerGasto(ctx.message.text);

    if (!gasto) return; // No parecía un gasto, el bot se queda callado

    await crearGastoEnNotion(gasto, titular, bot);

    let confirmacion = `✅ Registrado: ${formatoMoneda(gasto.total)} — ${gasto.descripcion} (${gasto.categoria})`;
    if (gasto.tienda) confirmacion += `\n🏪 ${gasto.tienda}`;

    await ctx.reply(confirmacion);
  } catch (err) {
    console.error("Error al procesar el gasto:", err);
    await ctx.reply("⚠️ Algo falló al registrar ese gasto. Intenta de nuevo o revisa los logs.");
  }
});

// Fotos de tickets/recibos -> Claude las lee (visión) y se registran igual que un mensaje
bot.on("photo", async (ctx) => {
  const titular = resolverTitular(ctx);
  if (!titular) {
    console.log(`Foto de un usuario no reconocido. user_id=${ctx.from.id}`);
    return ctx.reply(
      "No reconozco tu usuario todavía. Pídele a quien administra el bot que agregue tu ID a la configuración."
    );
  }

  try {
    await ctx.sendChatAction("typing");

    // Telegram manda varias resoluciones de la misma foto; la última es la más grande
    const fotos = ctx.message.photo;
    const fileId = fotos[fotos.length - 1].file_id;
    const fileLink = await ctx.telegram.getFileLink(fileId);

    const respuestaImagen = await fetch(fileLink.href);
    const arrayBuffer = await respuestaImagen.arrayBuffer();
    const base64Image = Buffer.from(arrayBuffer).toString("base64");

    // Telegram siempre entrega las fotos como JPEG
    const gasto = await extraerGastoDeImagen(base64Image, "image/jpeg", ctx.message.caption);

    if (!gasto) {
      return ctx.reply("No logré identificar un gasto claro en esa foto. ¿Puedes mandarla de nuevo o más de cerca?");
    }

    await crearGastoEnNotion(gasto, titular, bot);

    let confirmacion = `✅ Registrado desde ticket: ${formatoMoneda(gasto.total)} — ${gasto.descripcion} (${gasto.categoria})`;
    if (gasto.tienda) confirmacion += `\n🏪 ${gasto.tienda}`;

    await ctx.reply(confirmacion);
  } catch (err) {
    console.error("Error al procesar el ticket:", err);
    await ctx.reply("⚠️ Algo falló al leer ese ticket. Intenta de nuevo o revisa los logs.");
  }
});

// /resumen -> total del mes y desglose por categoría
bot.command("resumen", async (ctx) => {
  try {
    const { total, porCategoria } = await sumarGastosDelMes();
    const limite = Number(process.env.MONTHLY_BUDGET_LIMIT);

    let mensaje = `📊 *Resumen del mes*\n\nTotal: ${formatoMoneda(total)}`;
    if (limite) {
      const porcentaje = ((total / limite) * 100).toFixed(0);
      mensaje += ` de ${formatoMoneda(limite)} (${porcentaje}%)`;
    }
    mensaje += "\n\n*Por categoría:*\n";
    mensaje += Object.entries(porCategoria)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, monto]) => `• ${cat}: ${formatoMoneda(monto)}`)
      .join("\n");

    await ctx.reply(mensaje, { parse_mode: "Markdown" });
  } catch (err) {
    console.error("Error al generar resumen:", err);
    await ctx.reply("⚠️ No pude generar el resumen ahorita.");
  }
});

bot.command("start", (ctx) =>
  ctx.reply(
    "¡Hola! Escríbeme tus gastos como si le contaras a alguien, ej. " +
      "\"pagué 350 del súper en Walmart con la Amex\" y yo lo registro en Notion.\n\n" +
      "Usa /resumen para ver el total del mes."
  )
);
