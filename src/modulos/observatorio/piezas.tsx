"use client";

// Piezas que comparten los formularios del Observatorio.

import { CheckCircle2, TriangleAlert } from "lucide-react";

import { claseEntrada } from "@/modulos/panel/campos";

export function CampoNumero({
  etiqueta,
  valor,
  onChange,
  error,
  deshabilitado,
}: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  error?: string;
  deshabilitado?: boolean;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-foreground">{etiqueta}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={valor}
        disabled={deshabilitado}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        placeholder={deshabilitado ? "Sin dato" : "0"}
        className={`${claseEntrada} mt-1.5 text-lg tabular-nums disabled:bg-muted disabled:text-muted-foreground`}
      />
      {error && (
        <span role="alert" className="mt-1 block text-xs text-red-700">
          {error}
        </span>
      )}
    </label>
  );
}

export function BotonEnviar({ guardando, children }: { guardando: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={guardando}
      className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
    >
      {guardando ? "Guardando…" : children}
    </button>
  );
}

export function Aviso({ resultado }: { resultado: { ok: boolean; mensaje: string } | null }) {
  if (!resultado) return null;
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-1.5 text-sm ${resultado.ok ? "text-green-800" : "text-red-700"}`}
    >
      {resultado.ok ? <CheckCircle2 size={16} className="shrink-0" /> : <TriangleAlert size={16} className="shrink-0" />}
      {resultado.mensaje}
    </p>
  );
}

/** Texto de un número guardado para un campo ("" si no hay). */
export const aCampo = (n: number | null | undefined) => (n == null ? "" : String(n));
