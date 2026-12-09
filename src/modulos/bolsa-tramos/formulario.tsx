"use client";

import { useState, useTransition } from "react";

import { TIPOS_TRAMO, UNIDADES, type Tramo, type Zona } from "./datos";
import { publicarTramo } from "./acciones";
import { botonBorde, botonVerde, entrada, etiqueta } from "./estilos";

function inicial(hoy: string, whatsapp: string) {
  return {
    tipo: "",
    origen: "",
    destino: "",
    fecha: hoy,
    hora: "",
    hora_hasta: "",
    unidad: "",
    capacidad: "",
    precio: "",
    negociable: true,
    whatsapp,
    notas: "",
  };
}

function OpcionesZonas({ zonas }: { zonas: Zona[] }) {
  const regiones = [...new Set(zonas.map((z) => z.region))];
  return (
    <>
      <option value="">Elige…</option>
      {regiones.map((r) => (
        <optgroup key={r} label={r}>
          {zonas
            .filter((z) => z.region === r)
            .map((z) => (
              <option key={z.nombre}>{z.nombre}</option>
            ))}
        </optgroup>
      ))}
    </>
  );
}

export function FormularioTramo({
  hoy,
  zonas,
  empresa,
  whatsapp,
  alCancelar,
  alPublicar,
}: {
  hoy: string;
  zonas: Zona[];
  empresa: string;
  whatsapp: string;
  alCancelar: () => void;
  alPublicar: (t: Tramo) => void;
}) {
  const [campos, setCampos] = useState(() => inicial(hoy, whatsapp));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [mensaje, setMensaje] = useState("");
  const [enviando, iniciar] = useTransition();

  const poner = (campo: keyof typeof campos) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setCampos((c) => ({ ...c, [campo]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const props = (campo: keyof typeof campos) => ({
    name: campo,
    "aria-invalid": errores[campo] ? true : undefined,
    "aria-describedby": errores[campo] ? `error-${campo}` : undefined,
  });

  const error = (campo: string) =>
    errores[campo] && (
      <span id={`error-${campo}`} role="alert" className="text-sm font-normal text-red-700">
        {errores[campo]}
      </span>
    );

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMensaje("");
    iniciar(async () => {
      const r = await publicarTramo(campos);
      if (r.ok && r.tramo) {
        alPublicar(r.tramo);
      } else {
        setErrores(r.errores ?? {});
        setMensaje(r.mensaje);
      }
    });
  }

  return (
    <form onSubmit={enviar} noValidate className="grid max-h-[80dvh] grid-cols-1 gap-3.5 overflow-y-auto px-5 pt-4 pb-5 sm:grid-cols-2">
      <label className={`${etiqueta} sm:col-span-2`}>
        Tipo de tramo
        <select {...props("tipo")} value={campos.tipo} onChange={poner("tipo")} className={entrada} required>
          <option value="">Elige…</option>
          {Object.entries(TIPOS_TRAMO).map(([v, t]) => (
            <option key={v} value={v}>
              {t.largo}
            </option>
          ))}
        </select>
        {error("tipo")}
      </label>

      <label className={etiqueta}>
        Sale de
        <select {...props("origen")} value={campos.origen} onChange={poner("origen")} className={entrada} required>
          <OpcionesZonas zonas={zonas} />
        </select>
        {error("origen")}
      </label>
      <label className={etiqueta}>
        Llega a
        <select {...props("destino")} value={campos.destino} onChange={poner("destino")} className={entrada} required>
          <OpcionesZonas zonas={zonas} />
        </select>
        {error("destino")}
      </label>

      <label className={etiqueta}>
        Fecha
        <input {...props("fecha")} type="date" min={hoy} value={campos.fecha} onChange={poner("fecha")} className={entrada} required />
        {error("fecha")}
      </label>
      <fieldset className={`${etiqueta} min-w-0`}>
        <legend className="mb-1.5">Ventana de tiempo disponible (opcional)</legend>
        <div className="flex min-w-0 items-center gap-2">
          <input
            {...props("hora")}
            aria-label="Disponible desde"
            type="time"
            step={60}
            value={campos.hora}
            onChange={poner("hora")}
            className={`${entrada} min-w-0 flex-1`}
          />
          <span className="font-normal">a</span>
          <input
            {...props("hora_hasta")}
            aria-label="Disponible hasta"
            type="time"
            step={60}
            value={campos.hora_hasta}
            onChange={poner("hora_hasta")}
            className={`${entrada} min-w-0 flex-1`}
          />
        </div>
        {error("hora")}
        {error("hora_hasta")}
      </fieldset>

      <label className={etiqueta}>
        Tipo de unidad
        <select {...props("unidad")} value={campos.unidad} onChange={poner("unidad")} className={entrada} required>
          <option value="">Elige…</option>
          {UNIDADES.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        {error("unidad")}
      </label>
      <label className={etiqueta}>
        Capacidad (pasajeros)
        <input
          {...props("capacidad")}
          type="number"
          min={1}
          max={60}
          inputMode="numeric"
          value={campos.capacidad}
          onChange={poner("capacidad")}
          className={entrada}
          required
        />
        {error("capacidad")}
      </label>

      <label className={etiqueta}>
        Precio del tramo, MXN (opcional)
        <input
          {...props("precio")}
          type="number"
          min={0}
          step={50}
          inputMode="numeric"
          placeholder="Vacío = a convenir"
          value={campos.precio}
          onChange={poner("precio")}
          className={entrada}
        />
        {error("precio")}
      </label>
      <label className="flex min-h-11 items-center gap-2.5 self-end font-semibold">
        <input
          type="checkbox"
          name="negociable"
          checked={campos.negociable}
          onChange={poner("negociable")}
          className="size-5 accent-[#0a6440]"
        />
        Precio negociable
      </label>

      <div className={etiqueta}>
        Empresa que publica
        <p className="flex min-h-11 items-center rounded-[10px] bg-[#eef1ec] px-3 text-base font-bold text-[#14201a]">{empresa}</p>
      </div>
      <label className={etiqueta}>
        WhatsApp de contacto
        <input
          {...props("whatsapp")}
          type="tel"
          inputMode="tel"
          value={campos.whatsapp}
          onChange={poner("whatsapp")}
          className={entrada}
          required
        />
        <small className="font-normal">El del directorio. Con lada de país; puedes cambiarlo.</small>
        {error("whatsapp")}
      </label>

      <label className={`${etiqueta} sm:col-span-2`}>
        Flexibilidad y notas (opcional)
        <textarea
          {...props("notas")}
          rows={2}
          maxLength={300}
          placeholder="Puede esperar hasta 2 h; desvío a Tecate posible."
          value={campos.notas}
          onChange={poner("notas")}
          className={entrada}
        />
        <small className="font-normal">{campos.notas.length}/300</small>
        {error("notas")}
      </label>

      {mensaje && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
          {mensaje}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2.5 sm:col-span-2">
        <button type="button" onClick={alCancelar} className={botonBorde}>
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className={botonVerde}>
          {enviando ? "Publicando…" : "Publicar"}
        </button>
      </div>
    </form>
  );
}
