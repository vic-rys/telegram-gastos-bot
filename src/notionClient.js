import { Client } from "@notionhq/client";

const notion = new Client({ auth: process.env.NOTION_API_KEY });

/**
 * Crea una fila de gasto en la base de datos de Notion del mes actual.
 * @param {object} gasto - Datos ya extraídos por Claude
 * @param {string} titular - "Victor" | "Nubia", resuelto a partir de quién escribió en Telegram
 */
export async function crearGastoEnNotion(gasto, titular) {
  const properties = {
    Descripción: {
      title: [{ text: { content: gasto.descripcion } }],
    },
    Total: { number: gasto.total },
    Categoría: { select: { name: gasto.categoria } },
    Titular: { select: { name: titular } },
    Fecha: { date: { start: new Date().toISOString().split("T")[0] } },
  };

  if (gasto.tienda) {
    properties["Tienda"] = { rich_text: [{ text: { content: gasto.tienda } }] };
  }
  if (gasto.cuenta) {
    properties["Cuenta"] = { select: { name: gasto.cuenta } };
  }
  if (gasto.forma_de_pago) {
    properties["Forma de Pago"] = { select: { name: gasto.forma_de_pago } };
  }
  if (gasto.destino) {
    properties["Destino"] = { select: { name: gasto.destino } };
  }
  if (gasto.notas) {
    properties["Notas"] = { rich_text: [{ text: { content: gasto.notas } }] };
  }
  if (gasto.iva !== undefined) {
    properties["IVA"] = { number: gasto.iva };
  }
  if (gasto.no_ticket) {
    properties["No. Ticket"] = { rich_text: [{ text: { content: gasto.no_ticket } }] };
  }

  const page = await notion.pages.create({
    parent: { database_id: process.env.NOTION_DATABASE_ID },
    properties,
  });

  return page;
}

/**
 * Suma el total de todos los gastos registrados en la base de datos del mes actual.
 * Como cada mes vive en su propia base de datos, no hace falta filtrar por fecha:
 * NOTION_DATABASE_ID ya apunta solo al mes vigente.
 */
export async function sumarGastosDelMes() {
  let total = 0;
  let porCategoria = {};
  let cursor = undefined;

  do {
    const response = await notion.databases.query({
      database_id: process.env.NOTION_DATABASE_ID,
      start_cursor: cursor,
      page_size: 100,
    });

    for (const page of response.results) {
      const monto = page.properties?.Total?.number ?? 0;
      const categoria = page.properties?.Categoría?.select?.name ?? "Sin categoría";
      total += monto;
      porCategoria[categoria] = (porCategoria[categoria] ?? 0) + monto;
    }

    cursor = response.has_more ? response.next_cursor : undefined;
  } while (cursor);

  return { total, porCategoria };
}
