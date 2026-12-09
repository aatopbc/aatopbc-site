// Descarga de la base del Observatorio en CSV (se abre en Excel o Google
// Sheets). Solo para la AATOPBC: la base además solo le entrega todas las
// filas a un administrador.

import type { NextRequest } from "next/server";

import { cargarBase, ESTADOS_CIFRA, FUENTES, semanaTexto, TIPOS_SERVICIO } from "@/modulos/observatorio";
import { obtenerSesion } from "@/modulos/panel";

type Valor = string | number | null | undefined;

const celda = (v: Valor) => {
  const t = v == null ? "" : String(v);
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const csv = (filas: Valor[][]) => "﻿" + filas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";

export async function GET(request: NextRequest) {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return new Response("Solo para la AATOPBC.", { status: 403 });

  const base = request.nextUrl.searchParams.get("base") === "semanal" ? "semanal" : "mensual";
  const { filas, nombre } = await cargarBase(base);

  const tabla: Valor[][] =
    base === "mensual"
      ? [
          ["empresa", "mes", "tipo_servicio", "servicios", "personas", "estado", "fuente", "actualizado"],
          ...filas.map((f) => {
            const m = f as typeof f & { mes: string; estado: keyof typeof ESTADOS_CIFRA; fuente: keyof typeof FUENTES | "" };
            return [
              nombre(m.empresa_id),
              m.mes.slice(0, 7),
              TIPOS_SERVICIO[m.tipo].nombre,
              m.servicios,
              m.personas,
              ESTADOS_CIFRA[m.estado],
              m.fuente ? FUENTES[m.fuente] : "",
              m.actualizado_en,
            ];
          }),
        ]
      : [
          ["empresa", "semana_lunes", "semana", "tipo_servicio", "servicios", "personas", "actualizado"],
          ...filas.map((f) => {
            const s = f as typeof f & { semana: string };
            return [
              nombre(s.empresa_id),
              s.semana,
              semanaTexto(s.semana),
              TIPOS_SERVICIO[s.tipo].nombre,
              s.servicios ?? "sin dato",
              s.personas ?? "sin dato",
              s.actualizado_en,
            ];
          }),
        ];

  const hoy = new Date().toISOString().slice(0, 10);
  return new Response(csv(tabla), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="observatorio-${base}-${hoy}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
