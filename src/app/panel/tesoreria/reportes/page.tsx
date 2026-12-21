import Link from "next/link";
import { ArrowLeft, ChevronRight, Download, Users, Vote } from "lucide-react";

import { hoyEnTijuana } from "@/modulos/cobranza";
import { requerirConsejo } from "@/modulos/panel";

const tarjeta = "rounded-xl border border-border bg-background p-5 sm:p-6";
const entrada = "rounded-lg border border-border bg-background px-3 py-2 text-sm";

export default async function ReportesPage() {
  const sesion = await requerirConsejo();
  const hoy = hoyEnTijuana();
  const inicioMes = `${hoy.slice(0, 7)}-01`;
  const anio = Number(hoy.slice(0, 4));

  return (
    <div>
      <Link
        href={sesion.esTesoreria ? "/panel/tesoreria" : "/panel"}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ArrowLeft size={14} /> {sesion.esTesoreria ? "Tesorería" : "Panel"}
      </Link>
      <h1 className="mt-3 mb-6 font-heading text-fluid-2xl text-foreground">Reportes</h1>

      <div className="space-y-4">
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Pagos para el contador</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pagos validados del periodo, con RFC, cuotas que cubren y UUID de sus facturas. Se abre en Excel.
          </p>
          <form action="/panel/tesoreria/reportes/pagos" method="get" className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Desde</span>
              <input type="date" name="desde" required defaultValue={inicioMes} className={entrada} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Hasta</span>
              <input type="date" name="hasta" required defaultValue={hoy} className={entrada} />
            </label>
            <button
              type="submit"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Download size={15} /> Descargar CSV
            </button>
          </form>
          <a
            href="/panel/tesoreria/reportes/estado-cuenta"
            className="mt-4 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <Download size={14} /> Estado de cuenta de todas las empresas (CSV)
          </a>
        </section>

        <Link href={`/panel/tesoreria/reportes/asamblea?anio=${anio}`} className={`${tarjeta} flex items-center justify-between gap-3 hover:border-primary/50`}>
          <span className="flex items-start gap-3">
            <Users size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>
              <span className="block text-sm font-semibold text-foreground">Reporte para la asamblea</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Cuotas generadas y cobradas, ingresos y socios por estatus. Sin montos por empresa. Para imprimir.
              </span>
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
        </Link>

        <Link href="/panel/tesoreria/reportes/voto" className={`${tarjeta} flex items-center justify-between gap-3 hover:border-primary/50`}>
          <span className="flex items-start gap-3">
            <Vote size={18} className="mt-0.5 shrink-0 text-primary" />
            <span>
              <span className="block text-sm font-semibold text-foreground">Lista de voto</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Empresas con derecho a voto al día de hoy, con espacio para firma. Para el quórum de Secretaría.
              </span>
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
        </Link>
      </div>
    </div>
  );
}
