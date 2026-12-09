"use client";

import { useActionState } from "react";

import { crearEmpresa, type ResultadoEmpresaNueva } from "./admin";

const campo =
  "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none";

export function FormularioEmpresaNueva({ ciudades }: { ciudades: string[] }) {
  const [estado, enviar, enviando] = useActionState<ResultadoEmpresaNueva | null, FormData>(crearEmpresa, null);
  const error = (k: string) =>
    estado?.errores?.[k] ? <span className="mt-1 block text-xs text-red-700">{estado.errores[k]}</span> : null;

  return (
    <form action={enviar} className="space-y-4 rounded-xl border border-border bg-background p-5">
      {estado?.mensaje && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{estado.mensaje}</p>}
      <label className="block text-sm font-medium text-foreground">
        Nombre de la empresa
        <input name="nombre" required maxLength={80} className={campo} />
        {error("nombre")}
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-foreground">
          Ciudad
          <select name="ciudad" required defaultValue="" className={campo}>
            <option value="" disabled>
              Elige una ciudad
            </option>
            {ciudades.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {error("ciudad")}
        </label>
        <label className="block text-sm font-medium text-foreground">
          Persona de contacto
          <input name="contacto" required maxLength={80} className={campo} />
          {error("contacto")}
        </label>
      </div>
      <label className="block text-sm font-medium text-foreground">
        Correo para entrar al panel
        <span className="block text-xs font-normal text-muted-foreground">
          También queda como su correo público; la empresa lo puede cambiar después en Contacto y logo.
        </span>
        <input name="email" type="email" required maxLength={254} className={campo} />
        {error("email")}
      </label>
      <button
        type="submit"
        disabled={enviando}
        className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        {enviando ? "Agregando…" : "Agregar empresa"}
      </button>
      <p className="text-xs text-muted-foreground">
        La empresa empieza oculta en el sitio. Complétala y después hazla visible desde su página de administración.
      </p>
    </form>
  );
}
