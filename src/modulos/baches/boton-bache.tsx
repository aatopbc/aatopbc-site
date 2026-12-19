"use client";

import { useEffect, useState } from "react";

import { enviarReporte, type ReporteLocal } from "./cola";
import { PRECISION_MAX_M } from "./datos";
import type { EstadoUbicacion, Posicion } from "./ubicacion";

/** Después de cada toque el botón descansa 10 s (evita reportes dobles). */
const BLOQUEO_MS = 10_000;
/** Una posición más vieja que esto ya no es "aquí". */
const POSICION_VIGENTE_MS = 30_000;

const TEXTO_RESULTADO = {
  nuevo: "Bache registrado ✓",
  duplicado: "Bache registrado ✓",
  confirmado: "Bache confirmado ✓ (ya estaba en el mapa)",
  repetido: "Ya habías reportado este bache hoy",
} as const;

/** "📍 Bache aquí": un toque registra un bache en la ubicación actual. */
export function BotonBache({
  posicion,
  estadoUbicacion,
  activarUbicacion,
  agregarACola,
  alAviso,
  alRegistrar,
  alPerderSesion,
  pantalla = false,
}: {
  posicion: Posicion | null;
  estadoUbicacion: EstadoUbicacion;
  activarUbicacion: () => void;
  agregarACola: (r: ReporteLocal) => void;
  alAviso: (texto: string) => void;
  /** Llegó al servidor: recargar los baches del mapa. */
  alRegistrar: () => void;
  alPerderSesion: (mensaje: string) => void;
  /** Modo botón: el botón llena todo el espacio (ventana flotante o pantalla dividida). */
  pantalla?: boolean;
}) {
  const [bloqueadoHasta, setBloqueadoHasta] = useState(0);
  const [ahora, setAhora] = useState(0);
  const [enviando, setEnviando] = useState(false);

  // Cuenta regresiva del descanso.
  useEffect(() => {
    if (!bloqueadoHasta) return;
    const t = setInterval(() => {
      const n = Date.now();
      setAhora(n);
      if (n >= bloqueadoHasta) setBloqueadoHasta(0);
    }, 250);
    return () => clearInterval(t);
  }, [bloqueadoHasta]);

  const restantes = bloqueadoHasta ? Math.max(1, Math.ceil((bloqueadoHasta - ahora) / 1000)) : 0;
  const ocupado = enviando || restantes > 0;

  async function tocar() {
    if (ocupado) return;

    if (estadoUbicacion === "denegada") {
      alAviso("Activa el permiso de ubicación para este sitio en tu navegador.");
      return;
    }
    if (estadoUbicacion === "no-disponible") {
      alAviso("Este navegador no da la ubicación.");
      return;
    }
    if (!posicion || Date.now() - posicion.momento > POSICION_VIGENTE_MS) {
      activarUbicacion();
      alAviso("Buscando tu ubicación, espera unos segundos.");
      return;
    }
    if (posicion.precision > PRECISION_MAX_M) {
      alAviso("Señal GPS débil, espera unos segundos.");
      return;
    }

    navigator.vibrate?.(80);
    const inicio = Date.now();
    setAhora(inicio);
    setBloqueadoHasta(inicio + BLOQUEO_MS);

    const reporte: ReporteLocal = {
      id_cliente: crypto.randomUUID(),
      lat: posicion.lat,
      lng: posicion.lng,
      precision: Math.round(posicion.precision * 10) / 10,
      capturado_en: new Date(posicion.momento).toISOString(),
    };

    if (!navigator.onLine) {
      agregarACola(reporte);
      alAviso("Guardado, se enviará al tener señal");
      return;
    }

    setEnviando(true);
    const envio = await enviarReporte(reporte);
    setEnviando(false);

    if (envio.tipo === "ok") {
      alAviso(TEXTO_RESULTADO[envio.resultado]);
      alRegistrar();
    } else if (envio.tipo === "sin-red") {
      agregarACola(reporte);
      alAviso("Guardado, se enviará al tener señal");
    } else if (envio.tipo === "sin-sesion") {
      // Se guarda: si vuelve a entrar con su PIN, se manda.
      agregarACola(reporte);
      alPerderSesion(envio.mensaje);
    } else {
      alAviso(envio.mensaje);
    }
  }

  const gpsListo =
    posicion && posicion.precision <= PRECISION_MAX_M && estadoUbicacion === "lista";

  return (
    <div
      className={
        pantalla
          ? "flex min-h-0 w-full flex-1 flex-col items-center gap-1.5"
          : "pointer-events-auto flex flex-col items-center gap-1.5"
      }
    >
      <button
        type="button"
        onClick={tocar}
        disabled={ocupado}
        className={`flex cursor-pointer items-center justify-center gap-2 bg-[#DC2626] font-extrabold text-white transition-transform active:scale-95 disabled:cursor-default disabled:bg-[#7f1d1d] ${
          pantalla
            ? "min-h-0 w-full flex-1 rounded-3xl px-2 text-center text-[clamp(1.25rem,12vmin,4.5rem)] leading-tight"
            : "min-h-20 min-w-64 rounded-full border-4 border-white px-8 text-2xl shadow-2xl"
        }`}
      >
        {enviando ? "Enviando…" : restantes ? `Listo · ${restantes}` : "📍 Bache aquí"}
      </button>
      <p className="rounded-full bg-white/95 px-3 py-0.5 text-xs font-semibold text-[#111] shadow">
        {estadoUbicacion === "denegada"
          ? "Sin permiso de ubicación"
          : !posicion
            ? "Buscando GPS…"
            : gpsListo
              ? `GPS ±${Math.round(posicion.precision)} m`
              : `GPS débil ±${Math.round(posicion.precision)} m`}
      </p>
    </div>
  );
}
