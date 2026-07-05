import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Estas listas deben reflejar las opciones reales de tu base de datos de Notion.
// Si agregas/quitas categorías o cuentas en Notion, actualízalas aquí también.
const CATEGORIAS = [
  "Alimentos", "Transporte", "Tecnología/Compras", "Salud",
  "Educación/Hijos", "Servicios", "Vivienda", "Viajes",
  "Suscripciones", "Deuda", "Otros",
];

const CUENTAS = ["Amex", "Scotia", "Banamex", "Nu", "Efectivo", "HSBC débito", "HSBC crédito"];

const FORMAS_DE_PAGO = ["American Express", "Visa", "Mastercard", "Efectivo", "Otro"];

const DESTINOS = ["Casa", "Empresa"];

const MONEDAS = ["MXN", "USD", "EUR", "CAD", "Otra"];

const registrarGastoTool = {
  name: "registrar_gasto",
  description:
    "Registra un gasto extraído de un mensaje en lenguaje natural. Úsalo siempre que el mensaje describa una compra o pago realizado.",
  input_schema: {
    type: "object",
    properties: {
      es_gasto: {
        type: "boolean",
        description:
          "true si el mensaje realmente describe un gasto/compra. false si es un saludo, pregunta u otra cosa no relacionada.",
      },
      descripcion: {
        type: "string",
        description: "Descripción corta y clara del gasto, ej. 'Súper de la semana'",
      },
      total: {
        type: "number",
        description: "Monto total del gasto, solo el número (sin símbolo de moneda)",
      },
      categoria: {
        type: "string",
        enum: CATEGORIAS,
        description: "Categoría que mejor describe el gasto",
      },
      tienda: {
        type: "string",
        description: "Nombre del comercio o tienda, si se menciona. Omitir si no aplica.",
      },
      cuenta: {
        type: "string",
        enum: CUENTAS,
        description: "Cuenta/tarjeta usada, solo si se menciona explícitamente en el mensaje",
      },
      forma_de_pago: {
        type: "string",
        enum: FORMAS_DE_PAGO,
        description: "Forma de pago, solo si se puede inferir con confianza",
      },
      destino: {
        type: "string",
        enum: DESTINOS,
        description: "Si el gasto es para la casa o para la empresa. 'Casa' por default si no se especifica.",
      },
      moneda: {
        type: "string",
        enum: MONEDAS,
        description: "Moneda del gasto. Si no se menciona explícitamente, asume 'MXN'.",
      },
      notas: {
        type: "string",
        description: "Cualquier detalle adicional relevante mencionado en el mensaje",
      },
      iva: {
        type: "number",
        description: "Monto de IVA, solo si aparece explícitamente desglosado (ej. en un ticket)",
      },
      no_ticket: {
        type: "string",
        description: "Número de ticket o folio, solo si aparece explícitamente (ej. en un ticket)",
      },
    },
    required: ["es_gasto", "descripcion", "total", "categoria"],
  },
};

const SYSTEM_PROMPT =
  "Eres un asistente que ayuda a una pareja a registrar sus gastos diarios desde un chat de Telegram. " +
  "Interpreta el mensaje (o la foto de un ticket/recibo) y llama a la herramienta registrar_gasto con los datos que puedas extraer con confianza. " +
  "No inventes datos que no estén presentes (deja esos campos fuera). " +
  "Si es una foto de ticket, usa el monto TOTAL final (no subtotales), y toma la tienda del encabezado del ticket. " +
  "Si el mensaje o la imagen no describen un gasto, llama a la herramienta con es_gasto=false.";

/**
 * Le pide a Claude que interprete un mensaje de chat y devuelva el gasto estructurado.
 * @param {string} mensaje - Texto tal cual lo escribió el usuario en Telegram
 * @returns {Promise<null | { descripcion, total, categoria, tienda?, cuenta?, forma_de_pago?, destino?, notas? }>}
 *          null si el mensaje no describe un gasto
 */
export async function extraerGasto(mensaje) {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 1000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: mensaje }],
    tools: [registrarGastoTool],
    tool_choice: { type: "tool", name: "registrar_gasto" },
  });

  return leerResultadoDeGasto(response);
}

/**
 * Igual que extraerGasto, pero a partir de una foto de un ticket/recibo.
 * @param {string} base64Image - Los bytes de la imagen codificados en base64
 * @param {string} mediaType - ej. "image/jpeg" | "image/png"
 * @param {string} [captionText] - Texto opcional que el usuario haya puesto junto con la foto
 */
export async function extraerGastoDeImagen(base64Image, mediaType, captionText) {
  const response = await anthropic.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 1000,
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: base64Image },
          },
          {
            type: "text",
            text: captionText
              ? `Aquí está el ticket. Nota adicional del usuario: "${captionText}"`
              : "Aquí está la foto de un ticket/recibo, extrae el gasto.",
          },
        ],
      },
    ],
    tools: [registrarGastoTool],
    tool_choice: { type: "tool", name: "registrar_gasto" },
  });

  return leerResultadoDeGasto(response);
}

function leerResultadoDeGasto(response) {
  const toolUse = response.content.find((block) => block.type === "tool_use");
  if (!toolUse) return null;

  const datos = toolUse.input;
  if (!datos.es_gasto) return null;

  return datos;
}
