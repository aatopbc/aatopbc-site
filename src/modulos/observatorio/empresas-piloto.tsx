"use client";

import { useState, useTransition } from "react";

import { cambiarHabilitada } from "./acciones";
import { TIPOS_SERVICIO, type EmpresaObservatorio } from "./datos";

/** La AATOPBC habilita o quita empresas del Observatorio. */
export function EmpresasPiloto({ empresas }: { empresas: EmpresaObservatorio[] }) {
  const [estado, setEstado] = useState(() => Object.fromEntries(empresas.map((e) => [e.id, e.habilitada])));
  const [error, setError] = useState("");
  const [ocupado, iniciar] = useTransition();

  function cambiar(id: string, habilitada: boolean) {
    setEstado((s) => ({ ...s, [id]: habilitada }));
    iniciar(async () => {
      const r = await cambiarHabilitada(id, habilitada);
      if (!r.ok) {
        setEstado((s) => ({ ...s, [id]: !habilitada }));
        setError(r.mensaje);
      } else setError("");
    });
  }

  const total = Object.values(estado).filter(Boolean).length;

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        {total} de {empresas.length} empresas habilitadas. Al quitar una, deja de ver el Observatorio; sus cifras y sus
        tipos de servicio se conservan.
      </p>
      <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-background">
        {empresas.map((e) => (
          <li key={e.id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-muted/40">
              <input
                type="checkbox"
                checked={estado[e.id]}
                disabled={ocupado}
                onChange={(ev) => cambiar(e.id, ev.target.checked)}
                className="size-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">{e.nombre}</span>
                {estado[e.id] && (
                  <span className="block text-xs text-muted-foreground">
                    {e.tipos.length
                      ? e.tipos.map((t) => TIPOS_SERVICIO[t].nombre).join(" · ")
                      : "Aún no marca sus tipos de servicio"}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
