"use client";

import { useActionState } from "react";
import { Mail, MailCheck } from "lucide-react";

import { enviarEnlace, type EstadoEntrar } from "./acciones";

const inicial: EstadoEntrar = { estado: "inicial" };

export function FormularioEntrar() {
  const [estado, accion, enviando] = useActionState(enviarEnlace, inicial);

  if (estado.estado === "enviado") {
    return (
      <div className="rounded-xl border border-border bg-background p-6 text-center">
        <MailCheck className="mx-auto text-primary" size={36} />
        <h2 className="mt-4 text-lg font-semibold text-foreground">Revisa tu correo</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Si <strong className="text-foreground">{estado.email}</strong> está registrado como
          correo de una empresa socia, te llegará en unos minutos un mensaje con el botón para
          entrar. Revisa también la carpeta de spam.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          El enlace sirve una sola vez y vence en una hora.
        </p>
      </div>
    );
  }

  return (
    <form action={accion} className="rounded-xl border border-border bg-background p-6">
      <label htmlFor="email" className="block text-sm font-medium text-foreground">
        Correo de tu empresa
      </label>
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-background px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <Mail size={16} className="text-muted-foreground" />
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={estado.email}
          placeholder="tu@empresa.com"
          className="w-full bg-transparent py-2.5 text-sm text-foreground outline-none"
        />
      </div>
      {estado.estado === "error" && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {estado.mensaje}
        </p>
      )}
      <button
        type="submit"
        disabled={enviando}
        className="mt-4 w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {enviando ? "Enviando…" : "Enviarme el enlace para entrar"}
      </button>
      <p className="mt-4 text-xs text-muted-foreground">
        Usa el correo con el que tu empresa aparece en el directorio de la AATOPBC. Si cambió,
        escribe a info@aatopbc.com.
      </p>
    </form>
  );
}
