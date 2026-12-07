"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";

import { entrarConTokens } from "./acciones";

type Estado =
  | { tipo: "leyendo" }
  | { tipo: "listo"; access: string; refresh: string }
  | { tipo: "vencido" }
  | { tipo: "invalido" };

/**
 * Lee la sesión que Supabase deja en el fragmento de la URL (#access_token=…).
 * El fragmento nunca llega al servidor por sí solo; aquí se lee y se manda al
 * presionar el botón.
 */
export function ConfirmarDesdeFragmento() {
  const [estado, setEstado] = useState<Estado>({ tipo: "leyendo" });
  const [enviando, iniciar] = useTransition();

  useEffect(() => {
    const datos = new URLSearchParams(window.location.hash.slice(1));
    // Se borra el fragmento de la barra de direcciones y del historial.
    history.replaceState(null, "", window.location.pathname);
    const access = datos.get("access_token");
    const refresh = datos.get("refresh_token");
    let siguiente: Estado;
    if (access && refresh) siguiente = { tipo: "listo", access, refresh };
    else if (datos.get("error_code") === "otp_expired") siguiente = { tipo: "vencido" };
    else siguiente = { tipo: "invalido" };
    // El fragmento solo existe en el navegador: se lee una vez al cargar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstado(siguiente);
  }, []);

  if (estado.tipo === "leyendo") return null;

  if (estado.tipo === "listo") {
    return (
      <button
        type="button"
        disabled={enviando}
        onClick={() => iniciar(() => entrarConTokens(estado.access, estado.refresh))}
        className="mt-6 w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar al panel"}
      </button>
    );
  }

  return (
    <p className="mt-4 text-sm text-muted-foreground">
      {estado.tipo === "vencido" ? "Este enlace ya se usó o venció." : "Este enlace no es válido."}{" "}
      <Link href="/panel/entrar" className="text-primary underline">
        Pide uno nuevo
      </Link>
      .
    </p>
  );
}
