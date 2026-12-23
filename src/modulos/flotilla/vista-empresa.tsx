"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { BotonQuitar } from "@/modulos/panel/boton-quitar";
import { Mensaje } from "@/modulos/panel/mensaje";

import { quitarUnidad, type Resultado } from "./acciones";
import { sumar } from "./calculos";
import { Cifra } from "./cifra";
import { LISTA_TIPOS, nombreUnidad, PLACAS, TIPOS_UNIDAD, type Unidad } from "./datos";
import { FormularioUnidad } from "./formulario";

const botonIcono =
  "inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground sm:h-8 sm:w-8";

/** La flotilla de una empresa: cifras, lista por tipo y formulario. */
export function VistaEmpresa({ unidades }: { unidades: Unidad[] }) {
  // "nueva", el id de la unidad que se edita, o null (sin formulario).
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Resultado | null>(null);
  const total = sumar(unidades);

  function abrir(cual: string) {
    setAviso(null);
    setAbierto(cual);
  }

  const alGuardar = (r: Resultado) => {
    setAviso(r);
    setAbierto(null);
  };

  return (
    <div>
      {aviso && <Mensaje texto={aviso.mensaje} error={!aviso.ok} />}

      {unidades.length > 0 && (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <Cifra valor={total.unidades} texto={unidades.length === 1 ? "unidad" : "unidades"} />
          <Cifra valor={total.asientos} texto="asientos" />
          <Cifra valor={total.cruzan} texto="cruzan a EE. UU." />
        </div>
      )}

      {abierto === "nueva" ? (
        <FormularioUnidad unidad={null} alGuardar={alGuardar} alCancelar={() => setAbierto(null)} />
      ) : (
        <button
          type="button"
          onClick={() => abrir("nueva")}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> Agregar unidad
        </button>
      )}

      {unidades.length === 0 && abierto !== "nueva" && (
        <p className="mt-6 rounded-xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
          Todavía no tienes unidades. Agrega la primera.
        </p>
      )}

      {LISTA_TIPOS.map((tipo) => {
        const delTipo = unidades.filter((u) => u.tipo === tipo);
        if (!delTipo.length) return null;
        return (
          <section key={tipo} className="mt-8">
            <h2 className="text-base font-semibold text-foreground">
              {TIPOS_UNIDAD[tipo].nombre} <span className="font-normal text-muted-foreground">({delTipo.length})</span>
            </h2>
            <ul className="mt-3 space-y-2">
              {delTipo.map((u) => {
                if (abierto === u.id)
                  return (
                    <li key={u.id}>
                      <FormularioUnidad unidad={u} alGuardar={alGuardar} alCancelar={() => setAbierto(null)} />
                    </li>
                  );
                const nombre = `${nombreUnidad(u)} de ${u.capacidad} pasajeros`;
                return (
                  <li key={u.id} className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold break-words text-foreground">
                        {tipo === "otro" && `${u.otroTipo} · `}
                        {u.capacidad} {u.capacidad === 1 ? "pasajero" : "pasajeros"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Placas: {u.placas.map((p) => PLACAS[p].toLowerCase()).join(", ")} · {u.cruza ? "Cruza" : "No cruza"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 [&:has([data-preguntando])>:not(:last-child)]:hidden">
                      <button type="button" className={botonIcono} onClick={() => abrir(u.id)} aria-label={`Editar ${nombre}`}>
                        <Pencil size={15} />
                      </button>
                      <form
                        action={async () => {
                          setAviso(null);
                          setAviso(await quitarUnidad(u.id));
                        }}
                      >
                        <BotonQuitar nombre={nombre} className={`${botonIcono} hover:text-red-700`}>
                          <Trash2 size={15} />
                        </BotonQuitar>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
