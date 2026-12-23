import { ChevronDown, Download } from "lucide-react";

import { agruparIguales, porPlacas, porTipo, sumar } from "./calculos";
import { Cifra } from "./cifra";
import { nombreUnidad, PLACAS, TIPOS_UNIDAD } from "./datos";
import type { FlotillaEmpresa } from "./servidor";

const numero = (n: number) => n.toLocaleString("es-MX");
const plural = (n: number, uno: string, varios: string) => `${numero(n)} ${n === 1 ? uno : varios}`;

/** Censo de todas las empresas, para la AATOPBC. */
export function VistaAatopbc({ empresas }: { empresas: FlotillaEmpresa[] }) {
  const todas = empresas.flatMap((e) => e.unidades);
  const total = sumar(todas);
  const conUnidades = empresas.filter((e) => e.unidades.length);
  const pendientes = empresas.filter((e) => !e.unidades.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {conUnidades.length} de {empresas.length} empresas han capturado.
        </p>
        {todas.length > 0 && (
          <a
            href="/panel/flotilla/exportar"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
          >
            <Download size={14} /> Descargar para Excel (CSV)
          </a>
        )}
      </div>

      {todas.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Cifra valor={total.unidades} texto={total.unidades === 1 ? "unidad" : "unidades"} />
            <Cifra valor={total.asientos} texto="asientos" />
            <Cifra valor={total.cruzan} texto="cruzan a EE. UU." />
          </div>

          <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Por tipo de unidad</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Tipo</th>
                    <th className="px-2 py-2 text-right font-medium">Unidades</th>
                    <th className="px-2 py-2 text-right font-medium">Asientos</th>
                    <th className="py-2 pl-2 text-right font-medium">Cruzan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {porTipo(todas).map((f) => (
                    <tr key={f.tipo}>
                      <td className="py-2 pr-2 text-foreground">{TIPOS_UNIDAD[f.tipo].nombre}</td>
                      <td className="px-2 py-2 text-right">{numero(f.unidades)}</td>
                      <td className="px-2 py-2 text-right">{numero(f.asientos)}</td>
                      <td className="py-2 pl-2 text-right">{numero(f.cruzan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Por placas</h2>
            <p className="mt-1 text-sm text-muted-foreground">Una unidad con varias placas cuenta en cada una.</p>
            <dl className="mt-3 divide-y divide-border text-sm">
              {porPlacas(todas).map((f) => (
                <div key={f.placa} className="flex justify-between gap-3 py-2">
                  <dt className="text-foreground">{PLACAS[f.placa]}</dt>
                  <dd className="tabular-nums">{plural(f.unidades, "unidad", "unidades")}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <h2 className="text-base font-semibold text-foreground">Por empresa</h2>
            <ul className="mt-3 space-y-2">
              {conUnidades.map((e) => {
                const s = sumar(e.unidades);
                return (
                  <li key={e.id}>
                    <details className="group rounded-xl border border-border bg-background">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground">{e.nombre}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {plural(s.unidades, "unidad", "unidades")} · {plural(s.asientos, "asiento", "asientos")} ·{" "}
                            {plural(s.cruzan, "cruza", "cruzan")}
                          </span>
                        </span>
                        <ChevronDown
                          size={16}
                          className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                        />
                      </summary>
                      <ul className="divide-y divide-border border-t border-border px-4 text-sm">
                        {agruparIguales(e.unidades).map(({ unidad: u, cuantas }) => (
                          <li key={u.id} className="py-2.5">
                            <p className="break-words text-foreground">
                              {cuantas} × {nombreUnidad(u)} de {plural(u.capacidad, "pasajero", "pasajeros")}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Placas: {u.placas.map((p) => PLACAS[p].toLowerCase()).join(", ")} ·{" "}
                              {u.cruza ? "Cruza" : "No cruza"}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {pendientes.length > 0 && (
        <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">Sin capturar ({pendientes.length})</h2>
          <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm text-muted-foreground sm:grid-cols-2">
            {pendientes.map((e) => (
              <li key={e.id}>{e.nombre}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-muted-foreground">
        Solo cuentan las empresas visibles en el sitio. Para capturar por una empresa: Empresas y accesos → Editar →
        Flotilla.
      </p>
    </div>
  );
}
