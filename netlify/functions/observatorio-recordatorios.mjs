// Función programada de Netlify: lunes y miércoles a las 15:00 y 16:00 UTC
// llama a /api/cron/observatorio. Una de las dos horas son las 8 am en Tijuana
// (15:00 en verano, 16:00 en invierno); la ruta descarta la otra.
//
// Necesita la variable CRON_SECRET (la misma que lee la ruta). Netlify pone
// URL con la dirección principal del sitio.

export default async function observatorioRecordatorios() {
  const base = (process.env.URL ?? "https://aatopbc.com").replace(/\/$/, "");
  const respuesta = await fetch(`${base}/api/cron/observatorio`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
  });
  const texto = await respuesta.text();
  console.log(`[observatorio-recordatorios] ${respuesta.status} ${texto.slice(0, 2000)}`);
}

export const config = { schedule: "0 15,16 * * 1,3" };
