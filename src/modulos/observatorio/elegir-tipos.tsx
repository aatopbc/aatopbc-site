"use client";

import { useState, useTransition } from "react";

import { guardarTipos, type Resultado } from "./acciones";
import { LISTA_TIPOS, TIPOS_SERVICIO, type TipoServicio } from "./datos";
import { Aviso, BotonEnviar } from "./piezas";

/** El socio marca una vez qué tipos de servicio ofrece. */
export function ElegirTipos({ inicial }: { inicial: TipoServicio[] }) {
  const [tipos, setTipos] = useState<TipoServicio[]>(inicial);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, iniciar] = useTransition();

  function alternar(t: TipoServicio, si: boolean) {
    setTipos((l) => (si ? [...l, t] : l.filter((x) => x !== t)));
    setResultado(null);
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => setResultado(await guardarTipos(tipos)));
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <ul className="grid gap-3 sm:grid-cols-2">
        {LISTA_TIPOS.map((t) => {
          const info = TIPOS_SERVICIO[t];
          const marcado = tipos.includes(t);
          return (
            <li key={t}>
              <label
                className={`flex h-full cursor-pointer gap-3 rounded-xl border p-4 transition-colors ${marcado ? "border-primary bg-primary/5" : "border-border bg-background hover:border-primary/40"}`}
              >
                <input
                  type="checkbox"
                  checked={marcado}
                  onChange={(e) => alternar(t, e.target.checked)}
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                />
                <span>
                  <span className="block text-sm font-semibold text-foreground">{info.nombre}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Un servicio es: {info.servicio.toLowerCase()}. Personas: {info.personas.toLowerCase()}.
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-4">
        <BotonEnviar guardando={guardando}>Guardar tipos de servicio</BotonEnviar>
        {!guardando && <Aviso resultado={resultado} />}
      </div>
    </form>
  );
}
