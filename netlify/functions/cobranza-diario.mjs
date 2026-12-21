// Función programada de Netlify: todos los días a las 16:00 UTC
// (8:00 en Baja California con horario de invierno; 9:00 en verano) llama al
// trabajo diario de la cobranza en /api/cron/diario.
//
// Necesita la variable CRON_SECRET (la misma que lee la ruta). Netlify pone
// URL con la dirección principal del sitio.

export default async function cobranzaDiario() {
  const base = (process.env.URL ?? "https://aatopbc.com").replace(/\/$/, "");
  const respuesta = await fetch(`${base}/api/cron/diario`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET ?? ""}` },
  });
  const texto = await respuesta.text();
  console.log(`[cobranza-diario] ${respuesta.status} ${texto.slice(0, 2000)}`);
}

export const config = { schedule: "0 16 * * *" };
