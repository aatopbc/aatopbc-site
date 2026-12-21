import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { BotonImprimir, cargarReporteAsamblea, dinero, ESTATUS, fecha, hoyEnTijuana } from "@/modulos/cobranza";
import { requerirConsejo } from "@/modulos/panel";

export const metadata: Metadata = { title: "Reporte de Tesorería para la asamblea — Panel AATOPBC", robots: { index: false } };

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function AsambleaPage({ searchParams }: { searchParams: Promise<{ anio?: string }> }) {
  await requerirConsejo();
  const hoy = hoyEnTijuana();
  const pedido = Number((await searchParams).anio);
  const anio = Number.isInteger(pedido) && pedido >= 2026 && pedido <= 2100 ? pedido : Number(hoy.slice(0, 4));
  const r = await cargarReporteAsamblea(anio);
  const porcentaje = r.cuotasGeneradas ? Math.round((r.cobradoDeEsasCuotas / r.cuotasGeneradas) * 100) : 0;

  return (
    <div>
      <style>{`@page { size: letter; margin: 18mm 20mm; }`}</style>
      <div className="mb-8 print:hidden">
        <Link href="/panel/tesoreria/reportes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={14} /> Reportes
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <form method="get" className="flex items-end gap-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Año</span>
              <input type="number" name="anio" min={2026} max={2100} defaultValue={anio} className="w-28 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            </label>
            <button type="submit" className="cursor-pointer rounded-lg border border-border bg-background px-3 py-2 text-sm hover:border-primary">
              Ver
            </button>
          </form>
          <BotonImprimir />
        </div>
      </div>

      <article className="mx-auto max-w-[720px] bg-white p-10 text-[13px] text-black shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-neutral-300 pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-aatopbc.png" alt="AATOPBC" className="h-12 w-auto" />
          <div className="text-right">
            <p className="text-base font-semibold">Informe de Tesorería {anio}</p>
            <p className="text-xs">Corte al {fecha(hoy)}</p>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-2 gap-4">
          {[
            ["Cuotas generadas en el año", dinero(r.cuotasGeneradas)],
            ["Cobrado de esas cuotas", `${dinero(r.cobradoDeEsasCuotas)} (${porcentaje}%)`],
            ["Por cobrar", dinero(r.porCobrar)],
            ["Ingresos recibidos en el año", dinero(r.ingresosDelAnio)],
          ].map(([t, v]) => (
            <div key={t} className="rounded border border-neutral-300 p-3">
              <p className="text-xs text-neutral-600">{t}</p>
              <p className="mt-1 text-lg font-semibold">{v}</p>
            </div>
          ))}
        </section>

        <h2 className="mt-8 font-semibold">Socios al {fecha(hoy)}</h2>
        <table className="mt-2 w-full border-collapse">
          <tbody>
            {(["al_corriente", "pendiente", "adeudo", "mora", "baja"] as const).map((e) => (
              <tr key={e} className="border-b border-neutral-200">
                <td className="py-1.5">{ESTATUS[e].titulo}</td>
                <td className="py-1.5 text-right">{r.porEstatus[e]}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-2">Con derecho a voto</td>
              <td className="py-2 text-right">
                {r.conVoto} de {r.empresas}
              </td>
            </tr>
          </tbody>
        </table>

        {r.meses.length > 0 && (
          <>
            <h2 className="mt-8 font-semibold">Cuotas por mes</h2>
            <table className="mt-2 w-full border-collapse">
              <thead>
                <tr className="border-b border-black text-left">
                  <th className="py-1.5">Mes</th>
                  <th className="py-1.5 text-right">Generado</th>
                  <th className="py-1.5 text-right">Cobrado</th>
                  <th className="py-1.5 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {r.meses.map((m) => (
                  <tr key={m.mes} className="border-b border-neutral-200">
                    <td className="py-1.5">{MESES[Number(m.mes.slice(5, 7)) - 1]} {m.mes.slice(0, 4)}</td>
                    <td className="py-1.5 text-right">{dinero(m.generado)}</td>
                    <td className="py-1.5 text-right">{dinero(m.cobrado)}</td>
                    <td className="py-1.5 text-right">{m.generado ? Math.round((m.cobrado / m.generado) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <p className="mt-8 text-xs text-neutral-600">
          Cifras del panel de socios de la AATOPBC. Los montos por empresa se consultan con la Tesorería.
        </p>
      </article>
    </div>
  );
}
