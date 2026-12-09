import Link from "next/link";
import { ArrowRight, Undo2 } from "lucide-react";

import { deshacerCambio } from "./admin";
import { BotonConfirmar } from "./boton-quitar";
import type { CambioHistorial } from "./datos-admin";
import { diferencias, titulo } from "./historial";

const fecha = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Tijuana",
});

/** Cambios del historial, el más reciente primero, con botón para deshacer. */
export function ListaHistorial({
  cambios,
  volver,
  mostrarEmpresa = true,
}: {
  cambios: CambioHistorial[];
  /** A dónde regresar después de deshacer. */
  volver: string;
  mostrarEmpresa?: boolean;
}) {
  if (cambios.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-sm text-muted-foreground">
        Todavía no hay cambios registrados.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {cambios.map((c) => {
        const filas = diferencias(c);
        const sePuedeDeshacer = !(c.tabla === "empresas" && c.accion === "crear") && (filas.length > 0 || c.accion === "crear");
        return (
          <li key={c.id} className="rounded-xl border border-border bg-background p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{titulo(c)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {mostrarEmpresa && c.empresa_id && (
                    <>
                      <Link href={`/panel/admin/empresas/${c.empresa_id}`} className="text-primary hover:underline">
                        {c.empresa ?? "Empresa"}
                      </Link>
                      {" · "}
                    </>
                  )}
                  {fecha.format(new Date(c.creado_en))} · {c.quien ?? "AATOPBC"}
                </p>
              </div>
              {sePuedeDeshacer && (
                <form action={deshacerCambio} className="flex items-center">
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="volver" value={volver} />
                  <BotonConfirmar
                    etiqueta={`Deshacer: ${titulo(c)}`}
                    pregunta="¿Deshacer este cambio?"
                    confirmar="Sí, deshacer"
                    enviando="Deshaciendo…"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  >
                    <Undo2 size={13} /> Deshacer
                  </BotonConfirmar>
                </form>
              )}
            </div>
            {filas.length > 0 && (
              <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                {filas.map((f) => (
                  <div key={f.campo} className="grid gap-1 sm:grid-cols-[9rem_1fr]">
                    <dt className="font-medium text-foreground">{f.campo}</dt>
                    <dd className="flex flex-wrap items-baseline gap-1.5 text-muted-foreground">
                      {c.accion !== "crear" && (
                        <>
                          <span className="line-through decoration-red-400/70">{f.antes || "—"}</span>
                          <ArrowRight size={11} className="shrink-0 self-center" />
                        </>
                      )}
                      <span className="text-foreground">{f.despues || "—"}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        );
      })}
    </ul>
  );
}
