"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * Botón con confirmación dentro de la página (sin la ventana `confirm()` del
 * navegador, que algunos navegadores bloquean en silencio). El primer clic
 * pregunta; «Sí, …» envía el formulario.
 */
export function BotonConfirmar({
  etiqueta,
  pregunta,
  confirmar,
  enviando,
  className,
  children,
}: {
  /** Nombre accesible del botón inicial, por ejemplo «Quitar Ruta del Vino». */
  etiqueta: string;
  pregunta: string;
  confirmar: string;
  enviando: string;
  className: string;
  children: React.ReactNode;
}) {
  const [preguntando, setPreguntando] = useState(false);
  const { pending } = useFormStatus();

  if (!preguntando) {
    return (
      <button type="button" className={className} aria-label={etiqueta} onClick={() => setPreguntando(true)}>
        {children}
      </button>
    );
  }

  return (
    <span data-preguntando className="ml-1 inline-flex items-center gap-1 text-xs" role="group" aria-label={`${etiqueta}?`}>
      <span className="text-muted-foreground">{pregunta}</span>
      <button
        type="submit"
        autoFocus
        disabled={pending}
        className="cursor-pointer rounded-md bg-red-700 px-2 py-1 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
      >
        {pending ? enviando : confirmar}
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

/** Quitar un producto de la lista. */
export function BotonQuitar({
  nombre,
  className,
  children,
}: {
  nombre: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <BotonConfirmar
      etiqueta={`Quitar ${nombre}`}
      pregunta="¿Quitar?"
      confirmar="Sí, quitar"
      enviando="Quitando…"
      className={className}
    >
      {children}
    </BotonConfirmar>
  );
}
