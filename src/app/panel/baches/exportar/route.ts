// Descarga de los baches en CSV (se abre en Excel o Google Sheets). Solo para
// la AATOPBC. Incluye los eliminados (columna estado). Sin datos de operadores.

import { cargarBachesCsv } from "@/modulos/baches/admin";
import { enlaceGoogleMaps } from "@/modulos/baches/formato";
import { obtenerSesion } from "@/modulos/panel";

type Valor = string | number | null | undefined;

const celda = (v: Valor) => {
  const t = v == null ? "" : String(v);
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const csv = (filas: Valor[][]) => "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";

const enTijuana = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Tijuana" }) // 2026-12-14 08:30:00
    : "";

export async function GET() {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return new Response("Solo para la AATOPBC.", { status: 403 });

  const baches = await cargarBachesCsv();
  const tabla: Valor[][] = [
    ["id", "lat", "lng", "confirmaciones", "estado", "primer_reporte", "ultimo_reporte", "eliminado", "google_maps"],
    ...baches.map((b) => [
      b.id,
      b.lat,
      b.lng,
      b.confirmaciones,
      b.estado,
      enTijuana(b.primer_reporte_en),
      enTijuana(b.ultimo_reporte_en),
      enTijuana(b.eliminado_en),
      enlaceGoogleMaps(b.lat, b.lng),
    ]),
  ];

  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Tijuana" });
  return new Response(csv(tabla), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="baches-aatopbc-${hoy}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
