"use client";

// Herramientas de la AATOPBC: zonas del catálogo y empresas del piloto.

import { useState, useTransition } from "react";
import { X } from "lucide-react";

import type { EmpresaBolsa, Zona } from "./datos";
import { cambiarParticipante, guardarZonas } from "./acciones";
import { botonBorde, botonVerde, entrada, etiqueta } from "./estilos";

export function AdministrarZonas({
  zonas,
  alCerrar,
  alGuardar,
}: {
  zonas: Zona[];
  alCerrar: () => void;
  alGuardar: (mensaje: string) => void;
}) {
  const [lista, setLista] = useState(() => zonas.map((z) => ({ ...z })));
  const [region, setRegion] = useState("");
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();
  const regiones = [...new Set(lista.map((z) => z.region))];

  function agregar(e: React.FormEvent) {
    e.preventDefault();
    const r = region.trim();
    const n = nombre.trim();
    if (!r || !n) return setError("Escribe la región y la zona.");
    if (lista.some((z) => z.nombre.toLowerCase() === n.toLowerCase())) return setError("Esa zona ya existe.");
    setLista((l) => [...l, { region: r, nombre: n }]);
    setNombre("");
    setError("");
  }

  function guardar() {
    iniciar(async () => {
      const r = await guardarZonas(lista);
      if (r.ok) alGuardar(r.mensaje);
      else setError(r.mensaje);
    });
  }

  return (
    <div className="grid gap-3.5 px-5 pt-4 pb-5">
      <p>Estas son las opciones de origen y destino que ven los socios. Los tramos ya publicados no cambian.</p>
      <div className="grid max-h-[40dvh] gap-3 overflow-y-auto">
        {regiones.map((r) => (
          <div key={r}>
            <h3 className="mb-1 text-[15px] font-bold text-[#5b6b62]">{r}</h3>
            <ul className="flex flex-wrap gap-1.5">
              {lista.map((z, i) =>
                z.region === r ? (
                  <li
                    key={z.nombre}
                    className="flex items-center gap-1 rounded-full border border-[#d5ddd7] bg-[#eef1ec] py-0.5 pr-1 pl-3 font-semibold"
                  >
                    {z.nombre}
                    <button
                      type="button"
                      aria-label={`Quitar ${z.nombre}`}
                      onClick={() => setLista((l) => l.filter((_, j) => j !== i))}
                      className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center text-[#5b6b62] hover:text-red-700"
                    >
                      <X size={18} />
                    </button>
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        ))}
      </div>
      <form onSubmit={agregar} className="grid items-end gap-2.5 sm:grid-cols-[1fr_1.4fr_auto]">
        <label className={etiqueta}>
          Región
          <input list="regiones-bolsa" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Tijuana" className={entrada} />
        </label>
        <label className={etiqueta}>
          Zona o ciudad
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Hospital Ángeles Tijuana" className={entrada} />
        </label>
        <button type="submit" className={botonVerde}>
          Agregar
        </button>
        <datalist id="regiones-bolsa">
          {regiones.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2.5">
        <button type="button" onClick={alCerrar} className={botonBorde}>
          Cancelar
        </button>
        <button type="button" onClick={guardar} disabled={guardando} className={botonVerde}>
          {guardando ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </div>
  );
}

export function AdministrarSocios({ empresas }: { empresas: EmpresaBolsa[] }) {
  const [estado, setEstado] = useState(() => Object.fromEntries(empresas.map((e) => [e.id, e.habilitada])));
  const [error, setError] = useState("");
  const [ocupado, iniciar] = useTransition();

  function cambiar(id: string, habilitada: boolean) {
    setEstado((s) => ({ ...s, [id]: habilitada }));
    iniciar(async () => {
      const r = await cambiarParticipante(id, habilitada);
      if (!r.ok) {
        setEstado((s) => ({ ...s, [id]: !habilitada }));
        setError(r.mensaje);
      } else setError("");
    });
  }

  const total = Object.values(estado).filter(Boolean).length;

  return (
    <div className="grid gap-3.5 px-5 pt-4 pb-5">
      <p>
        Empresas que pueden entrar a la Bolsa durante el piloto ({total} de {empresas.length}). Al quitar una, pierde el
        acceso en su siguiente acción; sus tramos se conservan.
      </p>
      <ul className="grid max-h-[50dvh] gap-1 overflow-y-auto">
        {empresas.map((e) => (
          <li key={e.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 font-semibold hover:bg-[#eef1ec]">
              <input
                type="checkbox"
                checked={estado[e.id]}
                disabled={ocupado}
                onChange={(ev) => cambiar(e.id, ev.target.checked)}
                className="size-5 accent-[#0a6440]"
              />
              {e.nombre}
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
