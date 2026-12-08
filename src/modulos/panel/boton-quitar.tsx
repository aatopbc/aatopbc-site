"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * Botón de quitar con confirmación dentro de la página (sin la ventana
 * `confirm()` del navegador, que algunos navegadores bloquean en silencio).
 * El primer clic pregunta; «Sí, quitar» envía el formulario.
 */
export function BotonQuitar({
  nombre,
  className,
  children,
}: {
  nombre: string;
  className: string;
  children: React.ReactNode;
}) {
  const [preguntando, setPreguntando] = useState(false);
  const { pending } = useFormStatus();

  if (!preguntando) {
    return (
      <button type="button" className={className} aria-label={`Quitar ${nombre}`} onClick={() => setPreguntando(true)}>
        {children}
      </button>
    );
  }

  return (
    <span data-preguntando className="ml-1 inline-flex items-center gap-1 text-xs" role="group" aria-label={`¿Quitar ${nombre}?`}>
      <span className="text-muted-foreground">¿Quitar?</span>
      <button
        type="submit"
        autoFocus
        disabled={pending}
        className="cursor-pointer rounded-md bg-red-700 px-2 py-1 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
      >
        {pending ? "Quitando…" : "Sí, quitar"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setPreguntando(false)}
        className="cursor-pointer rounded-md px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        No
      </button>
    </span>
  );
}
