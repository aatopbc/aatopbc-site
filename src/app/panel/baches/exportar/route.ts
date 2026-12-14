// Descarga de los baches en CSV (se abre en Excel o Google Sheets). Solo para
// la AATOPBC. Incluye eliminados y reparados (columna estado). Sin datos de
// operadores.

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

/** Días entre el primer reporte y la reparación (para el oficio a las autoridades). */
const diasEntre = (desde: string, hasta: string) =>
  Math.max(0, Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 86_400_000));

export async function GET() {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return new Response("Solo para la AATOPBC.", { status: 403 });

  const baches = await cargarBachesCsv();
  const tabla: Valor[][] = [
    [
      "id",
      "lat",
      "lng",
      "confirmaciones",
      "estado",
      "primer_reporte",
      "ultimo_reporte",
      "eliminado",
      "reparado",
      "dias_hasta_reparar",
      "votos_ya_no_esta",
      "carretera",
      "clave",
      "localidad",
      "municipio",
      "google_maps",
    ],
    ...baches.map((b) => [
      b.id,
      b.lat,
      b.lng,
      b.confirmaciones,
      b.estado,
      enTijuana(b.primer_reporte_en),
      enTijuana(b.ultimo_reporte_en),
      enTijuana(b.eliminado_en),
      enTijuana(b.reparado_en ?? null),
      b.reparado_en ? diasEntre(b.primer_reporte_en, b.reparado_en) : "",
      b.votos_reparado ?? "",
      b.via ?? "",
      b.clave ?? "",
      b.localidad ?? "",
      b.municipio ?? "",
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
