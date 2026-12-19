"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { LocateFixed, LocateOff, Menu, X } from "lucide-react";

import { colorBache, RECARGA_SEGUNDOS, VOTOS_REPARADO, type BachePublico, type OperadorPublico } from "./datos";
import { ModalEntrar } from "./modal-entrar";
import { ModalRegistro } from "./modal-registro";
import { useUbicacion } from "./ubicacion";
import { BotonBache } from "./boton-bache";
import { guardarOperador, operadorGuardado, useCola } from "./cola";

// Leaflet necesita `window`: el mapa solo se arma en el navegador.
const Mapa = dynamic(() => import("./mapa"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-base text-[#444]">Cargando mapa…</div>
  ),
});

type Modal = "registro" | "entrar" | null;

const LEYENDA = [1, 2, 4].map(colorBache);

/**
 * Pantalla completa de /baches: barra mínima arriba, el mapa y los botones
 * flotantes. Quién es el operador se pregunta a /api/baches/me al abrir (la
 * página queda igual para todos y se puede guardar en caché).
 */
export function PantallaBaches({ empresas, contacto }: { empresas: string[]; contacto: string | null }) {
  // undefined = todavía preguntando; null = visitante.
  const [operador, setOperador] = useState<OperadorPublico | null | undefined>(undefined);
  const [modal, setModal] = useState<Modal>(null);
  const [menu, setMenu] = useState(false);
  const [aviso, setAviso] = useState("");
  const [baches, setBaches] = useState<BachePublico[]>([]);
  // Opción de reparados (apagada hasta que la AATOPBC la encienda en /panel/baches).
  const [reparadosActivo, setReparadosActivo] = useState(false);
  const [siguiendo, setSiguiendo] = useState(true);
  // Al operador se le pide la ubicación de entrada; al visitante, solo si toca "centrar en mí".
  const ubicacion = useUbicacion(Boolean(operador));

  const cargarBaches = useCallback(async () => {
    try {
      const r = await fetch("/api/baches", { cache: "no-store" });
      if (r.ok) {
        const datos = await r.json();
        setBaches(datos.baches ?? []);
        setReparadosActivo(datos.reparadosActivo === true);
      }
    } catch {
      // Sin señal: se quedan los que ya estaban en el mapa.
    }
  }, []);

  // Al abrir y cada RECARGA_SEGUNDOS mientras la pestaña esté a la vista.
  useEffect(() => {
    let intervalo: ReturnType<typeof setInterval> | undefined;
    const arrancar = () => {
      clearInterval(intervalo);
      if (document.visibilityState !== "visible") return;
      void cargarBaches();
      intervalo = setInterval(cargarBaches, RECARGA_SEGUNDOS * 1000);
    };
    arrancar();
    document.addEventListener("visibilitychange", arrancar);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", arrancar);
    };
  }, [cargarBaches]);

  function centrarEnMi() {
    if (ubicacion.estado === "denegada") {
      setAviso("Activa el permiso de ubicación para este sitio en tu navegador.");
      return;
    }
    if (ubicacion.estado === "no-disponible") {
      setAviso("Este navegador no da la ubicación.");
      return;
    }
    ubicacion.activar();
    setSiguiendo(true);
    if (!ubicacion.posicion) setAviso("Buscando tu ubicación…");
  }

  /** Cambia el operador y lo recuerda en el celular (para abrir el mapa sin señal). */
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
      // Sin señal al abrir: el último operador de este celular. El servidor
      // vuelve a revisar su sesión al enviar cada reporte.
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
    alEnviar: (enviados, rechazados) => {
      if (enviados) void cargarBaches();
      setAviso(
        rechazados.length
          ? `${enviados} enviados; ${rechazados.length} no se aceptaron: ${rechazados[0]}`
          : enviados === 1
            ? "Se envió el reporte guardado ✓"
            : `Se enviaron ${enviados} reportes guardados ✓`,
      );
    },
  });

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  /** "Ya no está (reparado)": solo operadores con sesión y la opción encendida. */
  async function votarReparado(bacheId: string) {
    try {
      const r = await fetch("/api/baches/reparado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bache_id: bacheId }),
      });
      const datos = await r.json().catch(() => ({}));
      if (r.status === 401) return perderSesion(datos.error ?? "Tu sesión terminó. Vuelve a entrar con tu PIN.");
      if (!r.ok) return setAviso(datos.error ?? "No se pudo guardar. Intenta de nuevo.");
      setAviso(
        datos.resultado === "reparado"
          ? "Gracias: el bache se marcó como reparado ✓"
          : datos.resultado === "ya_votado"
            ? "Ya habías dicho que este bache no está."
            : `Gracias. Con ${VOTOS_REPARADO} operadores que lo confirmen sale del mapa.`,
      );
      void cargarBaches();
    } catch {
      setAviso("Sin señal. Intenta de nuevo cuando tengas conexión.");
    }
  }

  async function salir() {
    setMenu(false);
    await fetch("/api/baches/logout", { method: "POST", headers: { "Content-Type": "application/json" } }).catch(
      () => undefined,
    );
    cambiarOperador(null);
    setAviso("Cerraste tu sesión.");
  }

  const abrir = (m: Modal) => {
    setMenu(false);
    setModal(m);
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#e9e6df]">
      <div className="absolute inset-0 z-0">
        <Mapa
          baches={baches}
          pendientes={operador ? cola.pendientes : []}
          posicion={ubicacion.posicion}
          siguiendo={siguiendo}
          alDejarDeSeguir={() => setSiguiendo(false)}
          reparadosActivo={reparadosActivo}
          alVotarReparado={operador ? votarReparado : undefined}
        />
      </div>

      {/* Barra superior mínima (sobre los controles de Leaflet, que usan z-index 1000) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1100] flex items-start justify-between gap-2 p-3">
        <div className="flex flex-col items-start gap-2">
          <Link
            href="/"
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 shadow-md"
            aria-label="AATOPBC, ir al sitio"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-aatopbc.png" alt="" className="h-7 w-auto" />
            <span className="text-sm font-bold text-[#111]">Mapa de baches</span>
          </Link>
          <ul className="pointer-events-auto flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#111] shadow-md">
            {LEYENDA.map((c) => (
              <li key={c.texto} className="flex items-center gap-1.5">
                <span
                  className="inline-block size-3.5 rounded-full border-2 border-[#111]"
                  style={{ background: c.relleno }}
                />
                {c.texto}
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-auto relative">
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-expanded={menu}
            aria-label="Menú"
            className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl bg-white/95 text-[#111] shadow-md"
          >
            {menu ? <X size={24} /> : <Menu size={24} />}
          </button>
          {menu && (
            <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl bg-white text-[#111] shadow-xl">
              {operador ? (
                <>
                  <p className="border-b border-[#ddd] px-4 py-3 text-sm">
                    <span className="block font-bold">{operador.nombre}</span>
                    <span className="text-[#555]">{operador.empresa}</span>
                  </p>
                  <BotonMenu onClick={salir}>Cerrar sesión</BotonMenu>
                </>
              ) : (
                <>
                  <BotonMenu onClick={() => abrir("entrar")}>Ya tengo PIN: entrar</BotonMenu>
                  <BotonMenu onClick={() => abrir("registro")}>Quiero reportar baches</BotonMenu>
                </>
              )}
              {operador && (
                <Link
                  href="/baches/boton"
                  className="block border-t border-[#ddd] px-4 py-3.5 text-base hover:bg-[#f2f2f2]"
                >
                  <span className="block">Modo botón</span>
                  <span className="text-sm text-[#555]">Solo el botón, para usar junto a Google Maps</span>
                </Link>
              )}
              <Link href="/" className="block border-t border-[#ddd] px-4 py-3.5 text-base hover:bg-[#f2f2f2]">
                Ir a aatopbc.com
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Centrar en mí: a la derecha, arriba de los botones de zoom */}
      <button
        type="button"
        onClick={centrarEnMi}
        aria-label="Centrar en mí"
        title="Centrar en mí"
        className={`absolute bottom-48 right-3 z-[1100] flex size-14 cursor-pointer items-center justify-center rounded-full shadow-xl ${
          siguiendo && ubicacion.posicion ? "bg-[#2563EB] text-white" : "bg-white text-[#111]"
        }`}
      >
        {ubicacion.estado === "denegada" ? <LocateOff size={26} /> : <LocateFixed size={26} />}
      </button>

      {/* Botón flotante abajo al centro, a la altura del pulgar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[1100] flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {operador === null && (
          <button
            type="button"
            onClick={() => setModal("registro")}
            className="pointer-events-auto min-h-14 cursor-pointer rounded-full bg-primary px-6 text-base font-bold text-white shadow-xl"
          >
            Quiero reportar baches
          </button>
        )}
        {operador && (
          <div className="flex flex-col items-center gap-1.5">
            {cola.pendientes.length > 0 && (
              <p className="pointer-events-auto rounded-full bg-[#111] px-3 py-1 text-sm font-semibold text-white shadow">
                {cola.pendientes.length === 1
                  ? "1 reporte pendiente de enviar"
                  : `${cola.pendientes.length} reportes pendientes de enviar`}
              </p>
            )}
            <BotonBache
              posicion={ubicacion.posicion}
              estadoUbicacion={ubicacion.estado}
              activarUbicacion={ubicacion.activar}
              agregarACola={cola.agregar}
              alAviso={setAviso}
              alRegistrar={() => void cargarBaches()}
              alPerderSesion={perderSesion}
            />
          </div>
        )}
      </div>

      {aviso && (
        <p
          role="status"
          className="absolute inset-x-4 top-36 z-[1200] mx-auto max-w-sm rounded-xl bg-[#111] px-4 py-3 text-center text-base font-semibold text-white shadow-xl"
        >
          {aviso}
        </p>
      )}

      <ModalRegistro
        abierto={modal === "registro"}
        empresas={empresas}
        contacto={contacto}
        alCerrar={() => setModal(null)}
        alQuererEntrar={() => setModal("entrar")}
      />
      <ModalEntrar
        abierto={modal === "entrar"}
        alCerrar={() => setModal(null)}
        alQuererRegistrarse={() => setModal("registro")}
        alEntrar={(op) => {
          cambiarOperador(op);
          // Si quedaron reportes guardados de antes, se mandan ya.
          void cola.vaciar();
          setModal(null);
          setAviso(`Listo, ${op.nombre.split(" ")[0]}. Ya puedes reportar baches.`);
        }}
      />
    </div>
  );
}

function BotonMenu({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block w-full cursor-pointer px-4 py-3.5 text-left text-base hover:bg-[#f2f2f2]"
    >
      {children}
    </button>
  );
}
