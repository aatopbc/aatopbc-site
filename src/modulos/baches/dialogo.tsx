"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Ventana modal nativa (<dialog>) del mapa: grande, alto contraste, a una mano. */
export function Dialogo({
  abierto,
  titulo,
  alCerrar,
  children,
}: {
  abierto: boolean;
  titulo: string;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const sigueAbierto = useRef(abierto);

  useEffect(() => {
    sigueAbierto.current = abierto;
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={() => {
        if (sigueAbierto.current) alCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
      className="m-auto w-[min(440px,94vw)] overflow-hidden rounded-2xl bg-white p-0 text-[#111] shadow-2xl backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between bg-primary py-2 pl-5 pr-2 text-lg font-bold text-white">
        {titulo}
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="inline-flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-lg hover:bg-white/10"
        >
          <X size={24} />
        </button>
      </div>
      {abierto && <div className="p-5">{children}</div>}
    </dialog>
  );
}

/** Estilos compartidos de los formularios del mapa. */
export const estilos = {
  etiqueta: "block text-sm font-semibold text-[#111]",
  campo:
    "mt-1.5 w-full rounded-xl border-2 border-[#555] bg-white px-3 py-3 text-base text-[#111] outline-none focus:border-primary focus:ring-2 focus:ring-primary/30",
  boton:
    "w-full cursor-pointer rounded-xl bg-primary px-4 py-3.5 text-base font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60",
  enlace: "cursor-pointer font-semibold text-primary underline underline-offset-2",
  error: "rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800",
};
