// Estado de cuenta de todas las empresas, en CSV.
import { aCsv, filasEstadoCuenta, hoyEnTijuana } from "@/modulos/cobranza";
import { obtenerSesion } from "@/modulos/panel";

export async function GET() {
  const sesion = await obtenerSesion();
  if (!sesion?.esConsejo) return new Response("Solo para el Consejo de la AATOPBC.", { status: 403 });
  return aCsv(await filasEstadoCuenta(), `estado-de-cuenta-aatopbc-${hoyEnTijuana()}.csv`);
}
