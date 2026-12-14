"use client";

import { Printer } from "lucide-react";

/** "Imprimir / Guardar PDF": en el diálogo del navegador se elige «Guardar como PDF». */
export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
    >
      <Printer size={15} /> Imprimir / Guardar PDF
    </button>
  );
}
