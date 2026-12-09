"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Ventana modal nativa (<dialog>) con la barra verde de la Bolsa. */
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
  // Si la página lo cierra (p. ej. al pasar de "Publicar" a "Compartir"), el
  // evento close no debe avisar como si lo hubiera cerrado el usuario.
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
      className="m-auto w-[min(640px,94vw)] overflow-hidden rounded-2xl bg-white p-0 text-[#14201a] shadow-2xl backdrop:bg-[#0a1a12]/60"
    >
      <div className="flex items-center justify-between bg-[#0a6440] px-5 py-3 text-xl font-extrabold text-white">
        {titulo}
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-white/10"
        >
          <X size={24} />
        </button>
      </div>
      {abierto && children}
    </dialog>
  );
}
