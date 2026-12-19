"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Map as IconoMapa } from "lucide-react";

import type { OperadorPublico } from "./datos";
import { ModalEntrar } from "./modal-entrar";
import { useUbicacion } from "./ubicacion";
import { BotonBache } from "./boton-bache";
import { guardarOperador, operadorGuardado, useCola } from "./cola";

/**
 * /baches/boton: solo el botón "Bache aquí", sin mapa. Pensado para dejarlo en
 * una ventana flotante o en pantalla dividida junto a Google Maps: aunque la
 * ventana sea chica, el botón la llena. Mismas reglas, sesión y cola sin señal
 * que el mapa.
 */
export function PantallaBoton() {
  // undefined = todavía preguntando; null = sin sesión.
  const [operador, setOperador] = useState<OperadorPublico | null | undefined>(undefined);
  const [entrar, setEntrar] = useState(false);
  const [aviso, setAviso] = useState("");
  const router = useRouter();
  const ubicacion = useUbicacion(Boolean(operador));

  const cambiarOperador = useCallback((o: OperadorPublico | null) => {
    setOperador(o);
    guardarOperador(o);
  }, []);

  useEffect(() => {
    let vigente = true;
    fetch("/api/baches/me", { cache: "no-store" })
      .then(async (r) => {
        if (!vigente) return;
        if (r.ok) cambiarOperador((await r.json()).operador ?? null);
        else setOperador(operadorGuardado());
      })
      // Sin señal al abrir: el último operador de este celular.
      .catch(() => vigente && setOperador(operadorGuardado()));
    return () => {
      vigente = false;
    };
  }, [cambiarOperador]);

  const perderSesion = useCallback(
    (mensaje: string) => {
      cambiarOperador(null);
      setAviso(mensaje);
    },
    [cambiarOperador],
  );

  const cola = useCola({
    activa: Boolean(operador),
    alPerderSesion: perderSesion,
    alEnviar: (enviados, rechazados) =>
      setAviso(
        rechazados.length
          ? `${enviados} enviados; ${rechazados.length} no se aceptaron: ${rechazados[0]}`
          : enviados === 1
            ? "Se envió el reporte guardado ✓"
            : `Se enviaron ${enviados} reportes guardados ✓`,
      ),
  });

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  return (
    <div className="flex h-dvh flex-col gap-2 overflow-hidden bg-[#1B3A5C] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-white">
      <div className="flex shrink-0 items-center justify-between gap-2 text-sm font-semibold">
        <span className="truncate">{operador ? operador.nombre.split(" ")[0] : "Mapa de baches"}</span>
        <Link
          href="/baches"
          className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 hover:bg-white/25"
        >
          <IconoMapa size={16} aria-hidden /> Ver mapa
        </Link>
      </div>

      {operador === undefined && <p className="m-auto text-base">Cargando…</p>}

      {operador === null && (
        <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
          <p className="text-base">Entra con tu PIN para reportar baches desde aquí.</p>
          <button
            type="button"
            onClick={() => setEntrar(true)}
            className="min-h-12 cursor-pointer rounded-full bg-white px-6 text-base font-bold text-[#1B3A5C]"
          >
            Entrar con mi PIN
          </button>
        </div>
      )}

      {operador && (
        <>
          {cola.pendientes.length > 0 && (
            <p className="shrink-0 rounded-lg bg-[#111] px-2 py-1 text-center text-sm font-semibold">
              {cola.pendientes.length === 1
                ? "1 reporte pendiente de enviar"
                : `${cola.pendientes.length} reportes pendientes de enviar`}
            </p>
          )}
          <BotonBache
            pantalla
            posicion={ubicacion.posicion}
            estadoUbicacion={ubicacion.estado}
            activarUbicacion={ubicacion.activar}
            agregarACola={cola.agregar}
            alAviso={setAviso}
            alRegistrar={() => undefined}
            alPerderSesion={perderSesion}
          />
        </>
      )}

      {aviso && (
        <p
          role="status"
          className="fixed inset-x-2 top-12 z-10 mx-auto max-w-sm rounded-xl bg-[#111] px-3 py-2 text-center text-base font-semibold shadow-xl"
        >
          {aviso}
        </p>
      )}

      <ModalEntrar
        abierto={entrar}
        alCerrar={() => setEntrar(false)}
        alQuererRegistrarse={() => {
          router.push("/baches");
        }}
        alEntrar={(op) => {
          cambiarOperador(op);
          // Si quedaron reportes guardados de antes, se mandan ya.
          void cola.vaciar();
          setEntrar(false);
          setAviso(`Listo, ${op.nombre.split(" ")[0]}. Ya puedes reportar baches.`);
        }}
      />
    </div>
  );
}
