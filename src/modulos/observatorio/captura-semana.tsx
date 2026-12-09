"use client";

import { useState, useTransition } from "react";

import { guardarSemana, type Resultado } from "./acciones";
import { TIPOS_SERVICIO, type LineaSemana, type TipoServicio } from "./datos";
import { aCampo, Aviso, BotonEnviar, CampoNumero } from "./piezas";

interface Fila {
  tipo: TipoServicio;
  servicios: string;
  personas: string;
  sinDato: boolean;
}

/** Corte semanal: servicios y personas por cada tipo que ofrece la empresa. */
export function CapturaSemana({
  semana,
  tipos,
  inicial,
}: {
  semana: string;
  tipos: TipoServicio[];
  inicial: LineaSemana[] | null;
}) {
  const [filas, setFilas] = useState<Fila[]>(() =>
    tipos.map((tipo) => {
      const l = inicial?.find((x) => x.tipo === tipo);
      return {
        tipo,
        servicios: aCampo(l?.servicios),
        personas: aCampo(l?.personas),
        sinDato: !!l && l.servicios === null,
      };
    }),
  );
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, iniciar] = useTransition();

  const cambiar = (i: number, parcial: Partial<Fila>) => {
    setFilas((l) => l.map((f, j) => (j === i ? { ...f, ...parcial } : f)));
    setResultado(null);
  };

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => setResultado(await guardarSemana(semana, filas)));
  }

  const error = (t: TipoServicio, campo: string) => resultado?.errores?.[`${t}.${campo}`];

  return (
    <form onSubmit={enviar} className="space-y-4">
      {filas.map((f, i) => {
        const info = TIPOS_SERVICIO[f.tipo];
        return (
          <fieldset key={f.tipo} className="rounded-xl border border-border bg-background p-4 sm:p-5">
            <legend className="px-1 text-sm font-semibold text-foreground">{info.nombre}</legend>
            <div className="grid grid-cols-2 gap-3">
              <CampoNumero
                etiqueta="Servicios realizados"
                valor={f.sinDato ? "" : f.servicios}
                deshabilitado={f.sinDato}
                onChange={(v) => cambiar(i, { servicios: v })}
                error={error(f.tipo, "servicios")}
              />
              <CampoNumero
                etiqueta="Personas atendidas"
                valor={f.sinDato ? "" : f.personas}
                deshabilitado={f.sinDato}
                onChange={(v) => cambiar(i, { personas: v })}
                error={error(f.tipo, "personas")}
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Un servicio es: {info.servicio.toLowerCase()}. Personas: {info.personas.toLowerCase()}.
            </p>
            <details className="mt-1 text-xs text-muted-foreground">
              <summary className="cursor-pointer text-primary">Ver un ejemplo</summary>
              <p className="mt-1">{info.ejemplo}</p>
            </details>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={f.sinDato}
                onChange={(e) => cambiar(i, { sinDato: e.target.checked })}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span>
                Hubo operación pero aún no tengo la cifra <span className="text-muted-foreground">(sin dato; la completo en el cierre del mes)</span>
              </span>
            </label>
          </fieldset>
        );
      })}
      <p className="text-xs text-muted-foreground">Escribe 0 solo si no hubo actividad de ese tipo en la semana.</p>
      <div className="flex flex-wrap items-center gap-4">
        <BotonEnviar guardando={guardando}>{inicial ? "Guardar cambios" : "Enviar semana"}</BotonEnviar>
        {!guardando && <Aviso resultado={resultado} />}
      </div>
    </form>
  );
}
