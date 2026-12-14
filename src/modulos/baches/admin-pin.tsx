"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MessageCircle } from "lucide-react";

import { aprobarOperador, nuevoPinOperador, type ResultadoPin } from "./admin-acciones";
import { enlaceWhatsappPin } from "./formato";

/**
 * "Aprobar" o "Regenerar PIN". El PIN se muestra UNA sola vez, con el botón
 * para mandarlo por WhatsApp. Al cerrarlo se refresca la lista.
 */
export function BotonPin({ id, tipo }: { id: string; tipo: "aprobar" | "regenerar" }) {
  const [resultado, setResultado] = useState<ResultadoPin | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();

  const pedir = () =>
    iniciar(async () => {
      setPreguntando(false);
      setResultado(await (tipo === "aprobar" ? aprobarOperador(id) : nuevoPinOperador(id)));
    });

  const cerrar = () => {
    setResultado(null);
    router.refresh();
  };

  if (resultado?.ok) {
    return (
      <div className="mt-3 w-full rounded-xl border-2 border-green-700 bg-green-50 p-4 text-sm">
        <p className="font-semibold text-green-900">
          {tipo === "aprobar" ? "Aprobado." : "PIN nuevo."} PIN de {resultado.nombre}:
        </p>
        <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em] text-foreground">{resultado.pin}</p>
        <p className="mt-1 text-xs text-green-900">
          Solo se muestra esta vez. Si se pierde, usa «Regenerar PIN».
          {tipo === "regenerar" && " El PIN anterior y sus sesiones ya no sirven."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={enlaceWhatsappPin({ ...resultado, nuevo: tipo === "regenerar" })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#128C7E] px-4 py-2 font-semibold text-white hover:opacity-90"
          >
            <MessageCircle size={16} /> Enviar por WhatsApp
          </a>
          <button
            type="button"
            onClick={cerrar}
            className="cursor-pointer rounded-lg border border-border bg-background px-4 py-2 text-foreground hover:border-primary/40"
          >
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {tipo === "regenerar" && preguntando ? (
        <span className="inline-flex items-center gap-1 text-xs" role="group" aria-label="¿Regenerar PIN?">
          <span className="text-muted-foreground">¿Cerrar su sesión y dar PIN nuevo?</span>
          <button
            type="button"
            onClick={pedir}
            className="cursor-pointer rounded-md bg-primary px-2 py-1 font-semibold text-white hover:opacity-90"
          >
            Sí
          </button>
          <button
            type="button"
            onClick={() => setPreguntando(false)}
            className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:bg-muted"
          >
            No
          </button>
        </span>
      ) : (
        <button
          type="button"
          disabled={pendiente}
          onClick={tipo === "aprobar" ? pedir : () => setPreguntando(true)}
          className={
            tipo === "aprobar"
              ? "inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
              : "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground hover:border-primary/40 disabled:cursor-wait disabled:opacity-60"
          }
        >
          <KeyRound size={14} />
          {pendiente ? "Generando…" : tipo === "aprobar" ? "Aprobar" : "Regenerar PIN"}
        </button>
      )}
      {resultado && !resultado.ok && (
        <span role="alert" className="text-xs text-red-700">
          {resultado.error}
        </span>
      )}
    </span>
  );
}
