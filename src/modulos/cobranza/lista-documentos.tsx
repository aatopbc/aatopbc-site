import { CheckCircle2, ExternalLink, FileText } from "lucide-react";

import { aceptarDocumento } from "./acciones";
import type { Documento } from "./datos";

const fechaHora = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Tijuana",
  dateStyle: "long",
  timeStyle: "short",
});

export function ListaDocumentos({ documentos, puedeAceptar }: { documentos: Documento[]; puedeAceptar: boolean }) {
  if (!documentos.length) return <p className="text-sm text-muted-foreground">Aún no hay documentos.</p>;

  return (
    <ul className="space-y-4">
      {documentos.map((d) => (
        <li key={d.id} className="rounded-xl border border-border bg-background p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="flex items-start gap-2">
              <FileText size={18} className="mt-0.5 shrink-0 text-primary" />
              <span>
                <span className="block text-sm font-semibold text-foreground">{d.titulo}</span>
                <span className="block text-xs text-muted-foreground">
                  {d.version === "vigente" ? "Versión vigente" : `Versión ${d.version}`}
                  {!d.requiere_aceptacion && " · Para consulta"}
                </span>
              </span>
            </p>
            {d.url ? (
              <a
                href={d.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-foreground hover:border-primary/50"
              >
                Ver PDF <ExternalLink size={13} />
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">PDF aún no disponible</span>
            )}
          </div>

          {d.requiere_aceptacion &&
            (d.aceptado_el ? (
              <p className="mt-4 flex items-center gap-1.5 text-sm text-green-800">
                <CheckCircle2 size={16} /> Aceptado el {fechaHora.format(new Date(d.aceptado_el))}.
              </p>
            ) : puedeAceptar ? (
              <form action={aceptarDocumento} className="mt-4 flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 p-3">
                <input type="hidden" name="documento" value={d.id} />
                <label className="flex items-start gap-2 text-sm text-foreground">
                  <input type="checkbox" name="acepto" value="si" required className="mt-0.5 h-4 w-4 accent-primary" />
                  Leí y acepto el {d.titulo}
                  {d.version !== "vigente" && ` (versión ${d.version})`}.
                </label>
                <button
                  type="submit"
                  disabled={!d.url}
                  className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Aceptar
                </button>
              </form>
            ) : (
              <p className="mt-4 text-sm text-amber-800">Pendiente de aceptar por la empresa.</p>
            ))}
        </li>
      ))}
    </ul>
  );
}
