import Link from "next/link";
import { ExternalLink } from "lucide-react";

import { METODOS } from "./datos";
import { dinero, fechaCorta } from "./formato";
import { RevisionPago } from "./revision-pago";
import type { ComprobantePendiente } from "./servidor-tesoreria";

const fechaHora = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Tijuana", dateStyle: "medium", timeStyle: "short" });

export function ListaComprobantes({ pagos }: { pagos: ComprobantePendiente[] }) {
  if (!pagos.length) {
    return <p className="rounded-xl border border-border bg-background p-5 text-sm text-muted-foreground">No hay comprobantes por revisar.</p>;
  }
  return (
    <ul className="space-y-3">
      {pagos.map((p) => (
        <li key={p.id} className="rounded-xl border border-border bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="text-sm">
              <Link href={`/panel/tesoreria/empresa/${p.empresa_id}`} className="font-semibold text-foreground hover:text-primary">
                {p.empresa}
              </Link>
              <p className="mt-0.5">
                <span className="font-semibold">{dinero(p.monto)}</span> · pagado el {fechaCorta(p.fecha_pago)} · {METODOS[p.metodo]}
                {p.referencia && ` · Ref. ${p.referencia}`}
              </p>
              <p className="text-xs text-muted-foreground">Subido el {fechaHora.format(new Date(p.creado_en))}</p>
              {p.url && (
                <a href={p.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-0.5 text-sm text-primary hover:underline">
                  Ver comprobante <ExternalLink size={13} />
                </a>
              )}
            </div>
            <RevisionPago pagoId={p.id} empresaId={p.empresa_id} />
          </div>
        </li>
      ))}
    </ul>
  );
}
