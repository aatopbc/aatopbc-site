"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface Posicion {
  lat: number;
  lng: number;
  /** Precisión del GPS en metros. */
  precision: number;
  /** Cuándo la dio el GPS (ms). */
  momento: number;
}

export type EstadoUbicacion = "apagada" | "buscando" | "lista" | "denegada" | "no-disponible";

/**
 * Sigue la ubicación con watchPosition. Arranca sola si el navegador ya tiene
 * permiso (o si `automatica`); si no, hasta que la persona toca "centrar en mí",
 * para no pedir permiso a todo visitante al abrir.
 */
export function useUbicacion(automatica: boolean) {
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [estado, setEstado] = useState<EstadoUbicacion>("apagada");
  const vigilancia = useRef<number | null>(null);

  const activar = useCallback(() => {
    if (vigilancia.current !== null) return;
    if (!("geolocation" in navigator)) {
      setEstado("no-disponible");
      return;
    }
    setEstado("buscando");
    vigilancia.current = navigator.geolocation.watchPosition(
      (p) => {
        setPosicion({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          precision: p.coords.accuracy,
          momento: p.timestamp,
        });
        setEstado("lista");
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) {
          setEstado("denegada");
          if (vigilancia.current !== null) navigator.geolocation.clearWatch(vigilancia.current);
          vigilancia.current = null;
        }
        // Sin señal o tiempo agotado: watchPosition sigue intentando.
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 },
    );
  }, []);

  useEffect(() => {
    let vigente = true;
    const permiso: Promise<boolean> = automatica
      ? Promise.resolve(true)
      : (navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "granted") ??
        Promise.resolve(false));
    permiso
      .then((si) => {
        if (vigente && si) activar();
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [automatica, activar]);

  useEffect(
    () => () => {
      if (vigilancia.current !== null) navigator.geolocation.clearWatch(vigilancia.current);
    },
    [],
  );

  return { posicion, estado, activar };
}
