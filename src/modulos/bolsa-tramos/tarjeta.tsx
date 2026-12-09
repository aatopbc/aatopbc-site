"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";

import { ESTATUS, TIPOS_TRAMO, type Estatus, type Tramo } from "./datos";
import { enlaceOferta, estaVencido, formatoFecha, hhmm, precioTexto } from "./formato";
import { cambiarEstatus, eliminarTramo } from "./acciones";
import { botonBorde, botonVerde } from "./estilos";

const LETRERO: Record<"disp" | "neg" | "off", string> = {
  disp: "bg-[#0a6440] text-white shadow-[inset_0_0_0_3px_#0a6440,inset_0_0_0_5px_#fff]",
  neg: "bg-[#f5c400] text-[#1b1a00] shadow-[inset_0_0_0_3px_#f5c400,inset_0_0_0_5px_#1b1a00]",
  off: "bg-[#8a958f] text-white shadow-[inset_0_0_0_3px_#8a958f,inset_0_0_0_5px_#fff]",
};

export function Tarjeta({
  tramo,
  hoy,
  esDueno,
  puedeEliminar,
  alCompartir,
  alCambiar,
}: {
  tramo: Tramo;
  hoy: string;
  esDueno: boolean;
  puedeEliminar: boolean;
  alCompartir: (t: Tramo) => void;
  alCambiar: (mensaje: string, error?: boolean) => void;
}) {
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, iniciar] = useTransition();
  const vencido = estaVencido(tramo.fecha, hoy);
  const abierto = tramo.estatus !== "Cerrado" && !vencido;
  const tono = vencido || tramo.estatus === "Cerrado" ? "off" : tramo.estatus === "En negociación" ? "neg" : "disp";

  function estatus(valor: Estatus) {
    iniciar(async () => {
      const r = await cambiarEstatus(tramo.id, valor);
      alCambiar(r.mensaje, !r.ok);
    });
  }

  function eliminar() {
    if (!confirmar) {
      setConfirmar(true);
      return;
    }
    iniciar(async () => {
      const r = await eliminarTramo(tramo.id);
      setConfirmar(false);
      alCambiar(r.mensaje, !r.ok);
    });
  }

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-[14px] border border-[#d5ddd7] bg-white shadow-[0_2px_0_#d5ddd7] ${ocupado ? "opacity-60" : ""}`}
    >
      <div className={`m-2.5 rounded-[10px] px-[18px] py-4 ${LETRERO[tono]}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 text-[22px] leading-tight font-extrabold">
          <span className="break-words">{tramo.origen}</span>
          <ArrowRight aria-label="hacia" size={30} strokeWidth={3} className="row-span-2" />
          <span className="break-words">{tramo.destino}</span>
        </div>
        <div className="mt-2.5 flex flex-wrap justify-between gap-2.5 text-[17px] font-bold">
          <span>
            {formatoFecha(tramo.fecha)}
            {tramo.hora && ` · ${hhmm(tramo.hora)}${tramo.horaHasta ? `–${hhmm(tramo.horaHasta)}` : ""}`}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[13px] font-extrabold whitespace-nowrap ${tono === "neg" ? "bg-black/10" : "bg-white/20"}`}
          >
            {vencido ? "Vencido" : tramo.estatus}
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5 gap-y-1 px-[18px] pt-1 pb-3.5 text-[15px]">
        <dt className="text-[#5b6b62]">Tramo</dt>
        <dd className="font-semibold">{TIPOS_TRAMO[tramo.tipo].corto}</dd>
        <dt className="text-[#5b6b62]">Unidad</dt>
        <dd className="font-semibold">
          {tramo.unidad} · {tramo.capacidad} pax
        </dd>
        <dt className="text-[#5b6b62]">Publica</dt>
        <dd className="font-semibold">{tramo.empresa}</dd>
        <dt className="self-center text-[#5b6b62]">Precio</dt>
        <dd className="text-2xl font-extrabold whitespace-nowrap">
          {precioTexto(tramo.precio)}{" "}
          {tramo.negociable && <small className="text-[13px] font-semibold text-[#5b6b62]">negociable</small>}
        </dd>
        {tramo.notas && (
          <dd className="col-span-2 mt-1 border-t border-dashed border-[#d5ddd7] pt-2 text-sm whitespace-pre-line text-[#5b6b62]">
            {tramo.notas}
          </dd>
        )}
      </dl>

      {(abierto || (esDueno && !vencido) || puedeEliminar) && (
        <div className="mt-auto flex flex-wrap gap-2 border-t border-[#d5ddd7] px-3.5 pt-3 pb-3.5">
          {abierto && !esDueno && (
            <a href={enlaceOferta(tramo)} target="_blank" rel="noopener noreferrer" className={`${botonVerde} flex-[1_1_150px]`}>
              Hacer oferta
            </a>
          )}
          {abierto && (
            <button type="button" onClick={() => alCompartir(tramo)} className={`${botonBorde} flex-[1_1_120px]`}>
              Compartir en grupo
            </button>
          )}
          {esDueno && !vencido && (
            <select
              aria-label="Estatus del tramo"
              value={tramo.estatus}
              disabled={ocupado}
              onChange={(e) => estatus(e.target.value as Estatus)}
              className="min-h-11 flex-[1_1_150px] rounded-[10px] border-2 border-[#d5ddd7] bg-white px-2.5 text-base"
            >
              {ESTATUS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          {puedeEliminar && (
            <button
              type="button"
              onClick={eliminar}
              onBlur={() => setConfirmar(false)}
              disabled={ocupado}
              className={`min-h-11 cursor-pointer px-2 text-sm underline ${confirmar ? "font-bold text-red-700" : "text-[#5b6b62]"}`}
            >
              {confirmar ? "¿Seguro? Toca otra vez" : "Eliminar"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
