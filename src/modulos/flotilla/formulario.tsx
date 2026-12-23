"use client";

import { useState, useTransition } from "react";

import { Campo, Seccion, claseEntrada } from "@/modulos/panel/campos";

import { guardarUnidad, type Resultado } from "./acciones";
import {
  avisoCapacidad,
  CAPACIDAD_MAXIMA,
  LISTA_PLACAS,
  LISTA_TIPOS,
  MAXIMO_IGUALES,
  PLACAS,
  TIPOS_UNIDAD,
  type Placa,
  type TipoUnidad,
  type Unidad,
} from "./datos";

const claseOpcion =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:border-primary/40";

function camposDe(u: Unidad | null) {
  return {
    tipo: (u?.tipo ?? "") as TipoUnidad | "",
    otroTipo: u?.otroTipo ?? "",
    capacidad: u ? String(u.capacidad) : "",
    placas: u?.placas ?? ([] as Placa[]),
    cruza: u ? (u.cruza ? "si" : "no") : "",
  };
}

/** Agregar (unidad = null) o editar una unidad. */
export function FormularioUnidad({
  unidad,
  alGuardar,
  alCancelar,
}: {
  unidad: Unidad | null;
  alGuardar: (r: Resultado) => void;
  alCancelar: () => void;
}) {
  const [campos, setCampos] = useState(() => camposDe(unidad));
  const [iguales, setIguales] = useState("1");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [guardando, iniciar] = useTransition();
  const errores = resultado?.errores ?? {};
  const aviso = avisoCapacidad(campos.tipo, Number(campos.capacidad));

  const poner = (parcial: Partial<typeof campos>) => setCampos((c) => ({ ...c, ...parcial }));

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    iniciar(async () => {
      const r = await guardarUnidad(unidad?.id ?? null, campos, iguales);
      if (r.ok) alGuardar(r);
      else setResultado(r);
    });
  }

  const error = (campo: string) =>
    errores[campo] && (
      <p role="alert" className="mt-1 text-xs text-red-700">
        {errores[campo]}
      </p>
    );

  return (
    <form onSubmit={enviar} noValidate>
      <Seccion titulo={unidad ? "Editar unidad" : "Agregar unidad"}>
        <Campo etiqueta="Tipo de unidad" error={errores.tipo}>
          <select
            autoFocus
            className={claseEntrada}
            value={campos.tipo}
            onChange={(e) => poner({ tipo: e.target.value as TipoUnidad | "" })}
            aria-invalid={Boolean(errores.tipo)}
          >
            <option value="">Elige…</option>
            {LISTA_TIPOS.map((t) => (
              <option key={t} value={t}>
                {TIPOS_UNIDAD[t].nombre} ({TIPOS_UNIDAD[t].ejemplos})
              </option>
            ))}
          </select>
        </Campo>

        {campos.tipo === "otro" && (
          <Campo etiqueta="¿Cuál?" ayuda="Por ejemplo: Doble piso" error={errores.otroTipo}>
            <input
              className={claseEntrada}
              value={campos.otroTipo}
              maxLength={40}
              onChange={(e) => poner({ otroTipo: e.target.value })}
              aria-invalid={Boolean(errores.otroTipo)}
            />
          </Campo>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Campo etiqueta="Capacidad" ayuda="Pasajeros, sin contar al chofer" error={errores.capacidad}>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={CAPACIDAD_MAXIMA}
                className={claseEntrada}
                value={campos.capacidad}
                onChange={(e) => poner({ capacidad: e.target.value })}
                aria-invalid={Boolean(errores.capacidad)}
              />
            </Campo>
            {aviso && (
              <p role="status" className="mt-1 text-xs text-amber-800">
                {aviso}
              </p>
            )}
          </div>
          {!unidad && (
            <Campo etiqueta="¿Cuántas iguales?" ayuda="Se agregan todas de una vez" error={errores.iguales}>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAXIMO_IGUALES}
                className={claseEntrada}
                value={iguales}
                onChange={(e) => setIguales(e.target.value)}
                aria-invalid={Boolean(errores.iguales)}
              />
            </Campo>
          )}
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">Placas</legend>
          <p className="mt-0.5 text-xs text-muted-foreground">Marca todas las que tenga la unidad.</p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
            {LISTA_PLACAS.map((p) => (
              <label key={p} className={claseOpcion}>
                <input
                  type="checkbox"
                  checked={campos.placas.includes(p)}
                  onChange={(e) =>
                    poner({ placas: e.target.checked ? [...campos.placas, p] : campos.placas.filter((x) => x !== p) })
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                {PLACAS[p]}
              </label>
            ))}
          </div>
          {error("placas")}
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">¿Cruza a Estados Unidos?</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ["si", "Sí cruza"],
              ["no", "No cruza"],
            ].map(([valor, texto]) => (
              <label key={valor} className={claseOpcion}>
                <input
                  type="radio"
                  name="cruza"
                  value={valor}
                  checked={campos.cruza === valor}
                  onChange={() => poner({ cruza: valor })}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                {texto}
              </label>
            ))}
          </div>
          {error("cruza")}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={guardando}
            className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
          >
            {guardando ? "Guardando…" : unidad ? "Guardar cambios" : "Agregar"}
          </button>
          <button
            type="button"
            onClick={alCancelar}
            disabled={guardando}
            className="cursor-pointer rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Cancelar
          </button>
          {resultado && !resultado.ok && !guardando && (
            <p role="alert" className="text-sm text-red-700">
              {resultado.mensaje}
            </p>
          )}
        </div>
      </Seccion>
    </form>
  );
}
