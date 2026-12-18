import Link from "next/link";
import { ChevronRight, FileWarning, Inbox } from "lucide-react";

import { ESTATUS, type Estatus } from "./datos";
import { dinero } from "./formato";
import type { FilaTablero } from "./servidor-tesoreria";

const ORDEN: Estatus[] = ["mora", "adeudo", "pendiente", "al_corriente", "baja"];

export function TableroTesoreria({ filas }: { filas: FilaTablero[] }) {
  const ordenadas = [...filas].sort(
    (a, b) => ORDEN.indexOf(a.estatus) - ORDEN.indexOf(b.estatus) || b.dias_atraso - a.dias_atraso,
  );
  const cuenta = (e: Estatus) => filas.filter((f) => f.estatus === e).length;
  const totalVencido = filas.reduce((s, f) => s + f.vencido, 0);
  const enRevision = filas.reduce((s, f) => s + f.en_revision, 0);
  const conVoto = filas.filter((f) => f.cobranza_activa && (f.estatus === "al_corriente" || f.estatus === "pendiente")).length;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">Vencido por cobrar</p>
          <p className="mt-1 text-xl font-semibold text-foreground">{dinero(totalVencido)}</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">Con derecho a voto</p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {conVoto} de {filas.filter((f) => f.cobranza_activa).length}
          </p>
        </div>
        <Link
          href="/panel/tesoreria/comprobantes"
          className={`rounded-xl border p-4 hover:border-primary/50 ${enRevision ? "border-yellow-300 bg-yellow-50" : "border-border bg-background"}`}
        >
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Inbox size={13} /> Comprobantes por revisar
          </p>
          <p className="mt-1 flex items-center justify-between text-xl font-semibold text-foreground">
            {enRevision} <ChevronRight size={16} className="text-muted-foreground" />
          </p>
        </Link>
      </section>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {ORDEN.filter(cuenta).map((e) => (
          <span key={e} className="inline-flex items-center gap-1.5">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${ESTATUS[e].punto}`} /> {ESTATUS[e].titulo}: {cuenta(e)}
          </span>
        ))}
      </p>

      <ul className="space-y-2">
        {ordenadas.map((f) => (
          <li key={f.empresa_id}>
            <Link
              href={`/panel/tesoreria/empresa/${f.empresa_id}`}
              className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 pl-4 hover:border-primary/50"
            >
              <span className={`inline-block h-3 w-3 shrink-0 rounded-full ${ESTATUS[f.estatus].punto}`} title={ESTATUS[f.estatus].titulo} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">{f.nombre}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{ESTATUS[f.estatus].titulo}</span>
                  {f.dias_atraso > 0 && <span>{f.dias_atraso} días de atraso</span>}
                  {f.en_revision > 0 && <span className="font-medium text-yellow-800">{f.en_revision} en revisión</span>}
                  {!f.con_datos_fiscales && (
                    <span className="inline-flex items-center gap-0.5 text-amber-800">
                      <FileWarning size={12} /> Sin datos fiscales
                    </span>
                  )}
                  {!f.cobranza_activa && <span>Sin cuota mensual</span>}
                </span>
              </span>
              <span className="text-right text-sm">
                <span className={`block font-semibold ${f.vencido > 0 ? "text-red-700" : "text-foreground"}`}>
                  {dinero(f.vencido > 0 ? f.vencido : f.saldo)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {f.vencido > 0 ? "vencido" : f.saldo_a_favor > 0 ? `a favor ${dinero(f.saldo_a_favor)}` : "por pagar"}
                </span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
