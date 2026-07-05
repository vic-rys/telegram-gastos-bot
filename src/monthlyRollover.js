import cron from "node-cron";
import { obtenerDatabaseIdVigente } from "./monthlyDatabaseManager.js";

/**
 * Revisa todos los días si ya empezó un mes nuevo. Si es así,
 * obtenerDatabaseIdVigente() se encarga de crear la base nueva y avisar.
 * Al ser una revisión diaria (no solo el día 1), es tolerante a que el
 * servidor haya estado apagado justo el 1ro del mes.
 */
export function iniciarRolloverMensual(bot) {
  // Todos los días a las 00:10
  cron.schedule("10 0 * * *", async () => {
    try {
      await obtenerDatabaseIdVigente(bot);
    } catch (err) {
      console.error("Error al revisar el rollover mensual de Notion:", err);
    }
  });

  console.log("Revisión de rollover mensual programada todos los días a las 00:10");
}
