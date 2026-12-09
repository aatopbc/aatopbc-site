"use client";

import { useState, useTransition } from "react";

import { claseEntrada } from "@/modulos/panel/campos";

import { guardarCierre, type Resultado } from "./acciones";
import type { Suma } from "./calculos";
import { ESTADOS_CIFRA, FUENTES, TIPOS_SERVICIO, type EstadoCifra, type Fuente, type LineaMes, type TipoServicio } from "./datos";
import { aCampo, Aviso, BotonEnviar, CampoNumero } from "./piezas";

interface Fila {
  tipo: TipoServicio;
  servicios: string;
  personas: string;
  estado: EstadoCifra;
  fuente: Fuente | "";
}

const numero = (n: number) => n.toLocaleString("es-MX");

/** Cierre mensual: el socio confirma o corrige el total, su estado y su fuente. */
export function CierreMes({
  mes,
  tipos,
  inicial,
  sugerido,
}: {
  mes: string;
  tipos: TipoServicio[];
  inicial: LineaMes[] | null;
  sugerido: Partial<Record<TipoServicio, Suma>>;
}) {
  const [filas, setFilas] = useState<Fila[]>(() =>
    tipos.map((tipo) => {
      const l = inicial?.find((x) => x.tipo === tipo);
      if (l) return { tipo, servicios: aCampo(l.servicios), personas: aCampo(l.personas), estado: l.estado, fuente: l.fuente };
      const s = sugerido[tipo];
      return s?.conDato
        ? { tipo, servicios: String(s.servicios), personas: String(s.personas), estado: "registro", fuente: "" }
        : { tipo, servicios: "", personas: "", estado: "registro", fuente: "" };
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
    iniciar(async () => setResultado(await guardarCierre(mes, filas)));
  }

  const error = (t: TipoServicio, campo: string) => resultado?.errores?.[`${t}.${campo}`];

  return (
    <form onSubmit={enviar} className="space-y-4">
      {filas.map((f, i) => {
        const info = TIPOS_SERVICIO[f.tipo];
        const s = sugerido[f.tipo];
        const sinDato = f.estado === "sin_dato";
        return (
          <fieldset key={f.tipo} className="rounded-xl border border-border bg-background p-4 sm:p-5">
            <legend className="px-1 text-sm font-semibold text-foreground">{info.nombre}</legend>
            {s && (
              <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                <span>
                  Suma de tus semanas: <strong className="text-foreground">{numero(s.servicios)}</strong> servicios /{" "}
                  <strong className="text-foreground">{numero(s.personas)}</strong> personas
                  {s.sinDato > 0 && ` (${s.sinDato} ${s.sinDato === 1 ? "semana" : "semanas"} sin dato)`}
                </span>
                {s.conDato > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      cambiar(i, {
                        servicios: String(s.servicios),
                        personas: String(s.personas),
                        estado: sinDato ? "registro" : f.estado,
                      })
                    }
                    className="cursor-pointer font-semibold text-primary hover:underline"
                  >
                    Usar la suma
                  </button>
                )}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <CampoNumero
                etiqueta="Servicios del mes"
                valor={sinDato ? "" : f.servicios}
                deshabilitado={sinDato}
                onChange={(v) => cambiar(i, { servicios: v })}
                error={error(f.tipo, "servicios")}
              />
              <CampoNumero
                etiqueta="Personas del mes"
                valor={sinDato ? "" : f.personas}
                deshabilitado={sinDato}
                onChange={(v) => cambiar(i, { personas: v })}
                error={error(f.tipo, "personas")}
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-medium text-foreground">Estado de la cifra</span>
                <div role="radiogroup" className="mt-1.5 flex flex-wrap gap-1.5">
                  {(Object.keys(ESTADOS_CIFRA) as EstadoCifra[]).map((e) => (
                    <label
                      key={e}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary/30 ${f.estado === e ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/40"}`}
                    >
                      <input
                        type="radio"
                        name={`estado-${f.tipo}`}
                        value={e}
                        checked={f.estado === e}
                        onChange={() => cambiar(i, { estado: e, ...(e === "sin_dato" ? { fuente: "" } : {}) })}
                        className="sr-only"
                      />
                      {ESTADOS_CIFRA[e]}
                    </label>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="block text-sm font-medium text-foreground">Fuente del dato</span>
                <select
                  value={f.fuente}
                  disabled={sinDato}
                  onChange={(e) => cambiar(i, { fuente: e.target.value as Fuente | "" })}
                  aria-invalid={!!error(f.tipo, "fuente")}
                  className={`${claseEntrada} mt-1.5 disabled:bg-muted disabled:text-muted-foreground`}
                >
                  <option value="">{sinDato ? "—" : "Elige…"}</option>
                  {(Object.keys(FUENTES) as Fuente[]).map((k) => (
                    <option key={k} value={k}>
                      {FUENTES[k]}
                    </option>
                  ))}
                </select>
                {error(f.tipo, "fuente") && (
                  <span role="alert" className="mt-1 block text-xs text-red-700">
                    {error(f.tipo, "fuente")}
                  </span>
                )}
              </label>
            </div>
          </fieldset>
        );
      })}
      <p className="text-xs text-muted-foreground">
        <strong>Registro:</strong> sale de un documento (manifiesto, agenda, reservas). <strong>Estimado:</strong> un
        cálculo aproximado. <strong>Sin dato:</strong> hubo operación pero no hay cifra.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <BotonEnviar guardando={guardando}>{inicial ? "Guardar cambios" : "Confirmar cierre"}</BotonEnviar>
        {!guardando && <Aviso resultado={resultado} />}
      </div>
    </form>
  );
}
