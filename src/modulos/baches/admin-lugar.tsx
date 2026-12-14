"use client";

// Botón "Completar carretera y municipio" de /panel/baches: pide uno por uno
// los baches que no lo tienen, con una pausa entre cada uno (límite de
// OpenStreetMap), y al terminar recarga la tabla.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPinned } from "lucide-react";

import { completarLugarSiguiente } from "./admin-acciones";
import { ESPERA_ENTRE_CONSULTAS_MS } from "./lugar";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function BotonCompletarLugar({ faltan: inicial }: { faltan: number }) {
  const router = useRouter();
  const [faltan, setFaltan] = useState(inicial);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState("");

  async function completar() {
    setTrabajando(true);
    setError("");
    let quedan = faltan;
    while (quedan > 0) {
      const r = await completarLugarSiguiente();
      if (!r.ok) {
        setError(r.error);
        break;
      }
      quedan = r.faltan;
      setFaltan(quedan);
      if (quedan > 0) await esperar(ESPERA_ENTRE_CONSULTAS_MS);
    }
    setTrabajando(false);
    router.refresh();
  }

  if (!faltan && !error) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 text-sm">
      <div>
        <p className="font-semibold text-foreground">
          {faltan === 1 ? "1 bache sin carretera ni municipio" : `${faltan} baches sin carretera ni municipio`}
        </p>
        <p className="mt-1 text-muted-foreground">
          Se consultan en OpenStreetMap (solo las coordenadas), uno por segundo. Los baches nuevos se completan solos.
        </p>
        {error && <p className="mt-1 text-red-800">{error}</p>}
      </div>
      <button
        type="button"
        onClick={completar}
        disabled={trabajando}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
      >
        <MapPinned size={15} />
        {trabajando ? `Completando… faltan ${faltan}` : "Completar carretera y municipio"}
      </button>
    </div>
  );
}
