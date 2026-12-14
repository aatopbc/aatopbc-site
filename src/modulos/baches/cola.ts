"use client";

// Envío de reportes con cola sin conexión. Si no hay señal, el reporte se
// guarda en localStorage y se manda solo al volver la conexión. Cada reporte
// lleva un id_cliente: si un envío llegó pero la respuesta se perdió, el
// reenvío no se cuenta dos veces (la base responde 'duplicado').

import { useCallback, useEffect, useRef, useState } from "react";

import type { OperadorPublico } from "./datos";

export interface ReporteLocal {
  id_cliente: string;
  lat: number;
  lng: number;
  precision: number;
  capturado_en: string;
}

export type Envio =
  | { tipo: "ok"; resultado: "nuevo" | "confirmado" | "repetido" | "duplicado"; bache_id: string }
  | { tipo: "sin-red" }
  | { tipo: "sin-sesion"; mensaje: string }
  | { tipo: "rechazado"; mensaje: string };

const CLAVE_COLA = "baches_cola_v1";
const CLAVE_OPERADOR = "baches_operador_v1";

// ─── Operador recordado (para abrir el mapa sin señal) ──────────────────────
export function operadorGuardado(): OperadorPublico | null {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE_OPERADOR) ?? "null");
    return o && typeof o.nombre === "string" ? o : null;
  } catch {
    return null;
  }
}

export function guardarOperador(o: OperadorPublico | null) {
  try {
    if (o) localStorage.setItem(CLAVE_OPERADOR, JSON.stringify(o));
    else localStorage.removeItem(CLAVE_OPERADOR);
  } catch {
    // Navegación privada sin almacenamiento: solo no se recuerda.
  }
}

// ─── Cola ───────────────────────────────────────────────────────────────────
function leerCola(): ReporteLocal[] {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_COLA) ?? "[]");
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
}

function escribirCola(cola: ReporteLocal[]) {
  try {
    localStorage.setItem(CLAVE_COLA, JSON.stringify(cola));
  } catch {
    // Sin almacenamiento: el reporte se pierde; el aviso ya se mostró.
  }
}

/** Un envío al servidor. Sin red o sin respuesta en 15 s = "sin-red". */
export async function enviarReporte(r: ReporteLocal): Promise<Envio> {
  let respuesta: Response;
  try {
    respuesta = await fetch("/api/baches/reportes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return { tipo: "sin-red" };
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (respuesta.ok && datos.resultado) {
    return { tipo: "ok", resultado: datos.resultado, bache_id: datos.bache_id };
  }
  if (respuesta.status === 401) {
    return { tipo: "sin-sesion", mensaje: datos.error ?? "Tu sesión terminó. Vuelve a entrar con tu PIN." };
  }
  // Errores del servidor (500, 503): se reintenta más tarde como si no hubiera red.
  if (respuesta.status >= 500) return { tipo: "sin-red" };
  return { tipo: "rechazado", mensaje: datos.error ?? "No se pudo registrar." };
}

/**
 * Cola de reportes pendientes. Se vacía sola al abrir, al volver la conexión
 * y cada 30 s mientras haya pendientes.
 */
export function useCola({
  activa,
  alEnviar,
  alPerderSesion,
}: {
  /** Solo con un operador con sesión. */
  activa: boolean;
  alEnviar: (enviados: number, rechazados: string[]) => void;
  alPerderSesion: (mensaje: string) => void;
}) {
  const [pendientes, setPendientes] = useState<ReporteLocal[]>([]);
  const enviando = useRef(false);
  const avisos = useRef({ alEnviar, alPerderSesion });
  useEffect(() => {
    avisos.current = { alEnviar, alPerderSesion };
  });

  const agregar = useCallback((r: ReporteLocal) => {
    const cola = [...leerCola().filter((x) => x.id_cliente !== r.id_cliente), r];
    escribirCola(cola);
    setPendientes(cola);
  }, []);

  const vaciar = useCallback(async () => {
    if (enviando.current) return;
    const inicial = leerCola();
    setPendientes(inicial);
    if (!inicial.length || !navigator.onLine) return;
    enviando.current = true;
    let enviados = 0;
    const rechazados: string[] = [];
    try {
      for (const r of inicial) {
        const e = await enviarReporte(r);
        if (e.tipo === "sin-red") break;
        if (e.tipo === "sin-sesion") {
          // Se quedan en la cola: se mandan al volver a entrar.
          avisos.current.alPerderSesion(e.mensaje);
          break;
        }
        if (e.tipo === "ok") enviados++;
        else rechazados.push(e.mensaje);
        escribirCola(leerCola().filter((x) => x.id_cliente !== r.id_cliente));
      }
    } finally {
      enviando.current = false;
      setPendientes(leerCola());
    }
    if (enviados || rechazados.length) avisos.current.alEnviar(enviados, rechazados);
  }, []);

  useEffect(() => {
    if (!activa) return;
    const vaciarAhora = () => void vaciar();
    // Al abrir, en un callback (no dentro del efecto) para no encadenar renders.
    const t = setTimeout(vaciarAhora, 0);
    const intervalo = setInterval(() => {
      if (leerCola().length) vaciarAhora();
    }, 30_000);
    window.addEventListener("online", vaciarAhora);
    return () => {
      clearTimeout(t);
      clearInterval(intervalo);
      window.removeEventListener("online", vaciarAhora);
    };
  }, [activa, vaciar]);

  return { pendientes, agregar, vaciar };
}
