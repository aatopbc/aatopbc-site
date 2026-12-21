// Pagos validados en un periodo, en CSV para el contador.
import type { NextRequest } from "next/server";

import { aCsv, filasPagosContador } from "@/modulos/cobranza";
import { obtenerSesion } from "@/modulos/panel";

const fechaValida = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export async function GET(request: NextRequest) {
  const sesion = await obtenerSesion();
  if (!sesion?.esConsejo) return new Response("Solo para el Consejo de la AATOPBC.", { status: 403 });

  const p = request.nextUrl.searchParams;
  const desde = fechaValida(p.get("desde"));
  const hasta = fechaValida(p.get("hasta"));
  if (!desde || !hasta || desde > hasta) return new Response("Elige un periodo válido.", { status: 400 });

  return aCsv(await filasPagosContador(desde, hasta), `pagos-aatopbc-${desde}-a-${hasta}.csv`);
}
