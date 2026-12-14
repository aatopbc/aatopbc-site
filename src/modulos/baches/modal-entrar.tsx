"use client";

import { useState } from "react";

import type { OperadorPublico } from "./datos";
import { Dialogo, estilos } from "./dialogo";

/** WhatsApp + PIN. Se pide una vez: la sesión dura 180 días en ese celular. */
export function ModalEntrar({
  abierto,
  alCerrar,
  alEntrar,
  alQuererRegistrarse,
}: {
  abierto: boolean;
  alCerrar: () => void;
  alEntrar: (operador: OperadorPublico) => void;
  alQuererRegistrarse: () => void;
}) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/baches/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp: f.get("whatsapp"), pin: f.get("pin") }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok || !datos.operador) setError(datos.error ?? "No se pudo entrar. Intenta de nuevo.");
      else alEntrar(datos.operador);
    } catch {
      setError("Sin conexión. Intenta de nuevo cuando tengas señal.");
    } finally {
      setEnviando(false);
    }
  }

  const cerrar = () => {
    alCerrar();
    setError("");
  };

  return (
    <Dialogo abierto={abierto} titulo="Entrar" alCerrar={cerrar}>
      <form onSubmit={enviar} className="space-y-4">
        <div>
          <label htmlFor="ent-whatsapp" className={estilos.etiqueta}>
            Tu WhatsApp (10 dígitos)
          </label>
          <input
            id="ent-whatsapp"
            name="whatsapp"
            type="tel"
            inputMode="numeric"
            required
            autoComplete="username"
            placeholder="664 123 4567"
            className={estilos.campo}
          />
        </div>
        <div>
          <label htmlFor="ent-pin" className={estilos.etiqueta}>
            PIN de 6 dígitos
          </label>
          <input
            id="ent-pin"
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoComplete="current-password"
            className={`${estilos.campo} tracking-[0.4em]`}
          />
        </div>
        {error && (
          <p role="alert" className={estilos.error}>
            {error}
          </p>
        )}
        <button type="submit" disabled={enviando} className={estilos.boton}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <p className="text-center text-sm">
          ¿No tienes PIN?{" "}
          <button type="button" onClick={alQuererRegistrarse} className={estilos.enlace}>
            Solicitar acceso
          </button>
        </p>
      </form>
    </Dialogo>
  );
}
