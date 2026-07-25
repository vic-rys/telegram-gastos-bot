import { Client } from "@notionhq/client";
import fs from "fs";
import path from "path";

const notion = new Client({ auth: process.env.NOTION_API_KEY, notionVersion: "2022-06-28" });

const CONFIG_PATH = path.resolve("data/current-database.json");

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function claveDelMes(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth()}`; // ej. "2026-6" para julio
}

// Convierte una clave "AAAA-M" (o una fecha) en un número comparable
// cronológicamente, para poder distinguir "es un mes distinto" de
// "ya quedó atrás" vs. "todavía no llega" (ej. si se adelantó a propósito).
function numeroDeMes(claveOFecha) {
  if (claveOFecha instanceof Date) {
    return claveOFecha.getFullYear() * 12 + claveOFecha.getMonth();
  }
  const [anio, mes] = claveOFecha.split("-").map(Number);
  return anio * 12 + mes;
}

export function nombreDelMes(date = new Date()) {
  return `${MESES[date.getMonth()]} ${date.getFullYear()}`;
}

function leerConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, "utf-8");
    return JSON.parse(raw);
  } catch {
    return null; // no existe todavía, es la primera vez que corre el bot
  }
}

function guardarConfig(config) {
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

/**
 * Convierte el esquema de propiedades de una base existente en algo que
 * la API de Notion acepte para CREAR una base nueva. Los tipos que dependen
 * de otra base (formula, rollup, relation) no se pueden clonar tal cual,
 * así que se omiten — si los usas, hay que volver a agregarlos a mano
 * en la base nueva una sola vez.
 */
function limpiarPropiedadesParaClonar(propiedadesOriginales) {
  const limpio = {};

  for (const [nombre, prop] of Object.entries(propiedadesOriginales)) {
    if (prop.type === "title") {
      limpio[nombre] = { title: {} };
      continue;
    }

    switch (prop.type) {
      case "select":
        limpio[nombre] = {
          select: { options: (prop.select?.options ?? []).map(({ name, color }) => ({ name, color })) },
        };
        break;
      case "multi_select":
        limpio[nombre] = {
          multi_select: { options: (prop.multi_select?.options ?? []).map(({ name, color }) => ({ name, color })) },
        };
        break;
      case "number":
        limpio[nombre] = { number: { format: prop.number?.format ?? "number" } };
        break;
      case "date":
        limpio[nombre] = { date: {} };
        break;
      case "checkbox":
        limpio[nombre] = { checkbox: {} };
        break;
      case "rich_text":
        limpio[nombre] = { rich_text: {} };
        break;
      case "formula":
      case "rollup":
      case "relation":
        console.warn(`Propiedad "${nombre}" (${prop.type}) no se pudo clonar automáticamente, revísala a mano.`);
        break;
      default:
        console.warn(`Propiedad "${nombre}" (${prop.type}) tiene un tipo no contemplado, se omitió.`);
        break;
    }
  }

  return limpio;
}

/**
 * Devuelve el database_id que hay que usar HOY. Si el mes cambió desde la
 * última vez, crea automáticamente la base nueva clonando el esquema de la
 * anterior, actualiza la configuración guardada, y devuelve el ID nuevo.
 *
 * @param {import("telegraf").Telegraf} [bot] - si se pasa, avisa por Telegram cuando crea una base nueva
 */
export async function obtenerDatabaseIdVigente(bot) {
  const config = leerConfig();
  const mesActual = claveDelMes();

  if (!config) {
    // Primera vez que corre el bot: adopta el ID que ya está en .env como punto de partida.
    // No crea nada nuevo todavía, solo empieza a llevar el control desde aquí.
    guardarConfig({ databaseId: process.env.NOTION_DATABASE_ID, mesClave: mesActual });
    return process.env.NOTION_DATABASE_ID;
  }

  // Si el mes guardado es igual o va ADELANTE del real (ej. cambiaron de base
  // a propósito antes de que empezara el mes en el calendario), se respeta tal
  // cual y no se crea nada. Solo se dispara la creación cuando el mes real ya
  // AVANZÓ más allá de lo que tenemos guardado.
  if (numeroDeMes(config.mesClave) >= numeroDeMes(mesActual)) {
    return config.databaseId;
  }

  // El mes cambió: clonar el esquema de la base anterior y crear la nueva
  if (!process.env.NOTION_PARENT_PAGE_ID) {
    console.error(
      "Cambió el mes pero falta NOTION_PARENT_PAGE_ID en tu .env, no puedo crear la base nueva automáticamente. " +
        "Sigo usando la base del mes anterior mientras tanto."
    );
    return config.databaseId;
  }

  const baseAnterior = await notion.databases.retrieve({ database_id: config.databaseId });
  const propiedadesLimpias = limpiarPropiedadesParaClonar(baseAnterior.properties);
  const titulo = `💸 Gastos de ${nombreDelMes()}`;

  const nuevaBase = await notion.databases.create({
    parent: { type: "page_id", page_id: process.env.NOTION_PARENT_PAGE_ID },
    title: [{ type: "text", text: { content: titulo } }],
    properties: propiedadesLimpias,
  });

  guardarConfig({ databaseId: nuevaBase.id, mesClave: mesActual });

  console.log(`Nueva base de Notion creada para ${nombreDelMes()}: ${nuevaBase.id}`);

  if (bot && process.env.TELEGRAM_CHAT_ID) {
    await bot.telegram.sendMessage(
      process.env.TELEGRAM_CHAT_ID,
      `📅 ¡Nuevo mes! Ya creé "${titulo}" en Notion y voy a registrar los gastos ahí de ahora en adelante.`
    );
  }

  return nuevaBase.id;
}
