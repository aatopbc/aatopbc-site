"use client";

// Mapa de Leaflet. Solo corre en el navegador: pantalla.tsx lo carga con
// dynamic(..., { ssr: false }).

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents, ZoomControl } from "react-leaflet";

import { CENTRO_INICIAL, colorBache, ZOOM_INICIAL, type BachePublico } from "./datos";
import { enlaceGoogleMaps, haceCuanto, sinReportesRecientes, textoConfirmaciones } from "./formato";
import type { Posicion } from "./ubicacion";
import type { ReporteLocal } from "./cola";

export default function Mapa({
  baches,
  pendientes = [],
  posicion,
  siguiendo,
  alDejarDeSeguir,
  reparadosActivo = false,
  alVotarReparado,
}: {
  baches: BachePublico[];
  /** La opción de baches reparados está encendida (/panel/baches). */
  reparadosActivo?: boolean;
  /** Solo para operadores con sesión: "Ya no está (reparado)". */
  alVotarReparado?: (bacheId: string) => void;
  /** Reportes guardados en este celular que aún no se envían (sin señal). */
  pendientes?: ReporteLocal[];
  posicion: Posicion | null;
  /** El mapa se mueve con la persona (hasta que lo arrastra). */
  siguiendo: boolean;
  alDejarDeSeguir: () => void;
}) {
  return (
    <MapContainer
      center={CENTRO_INICIAL}
      zoom={ZOOM_INICIAL}
      zoomControl={false}
      className="h-full w-full"
      // Que el texto de los globos no sea diminuto con sol directo.
      style={{ fontSize: 16 }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      <ZoomControl position="bottomright" />

      {baches.map((b) => {
        const color = colorBache(b.confirmaciones);
        // Solo con la opción de reparados encendida.
        const viejo = reparadosActivo && sinReportesRecientes(b.ultimo_reporte_en);
        const votos = reparadosActivo ? (b.votos_reparado ?? 0) : 0;
        return (
          <CircleMarker
            key={b.id}
            center={[b.lat, b.lng]}
            radius={11}
            pathOptions={{
              color: "#111",
              weight: 3,
              opacity: viejo ? 0.5 : 1,
              fillColor: color.relleno,
              fillOpacity: viejo ? 0.35 : 1,
            }}
          >
            <Popup>
              <p className="!m-0 text-base font-bold text-[#111]">
                {textoConfirmaciones(b.confirmaciones)}
              </p>
              <p className="!m-0 mt-1 text-sm text-[#333]">Último: {haceCuanto(b.ultimo_reporte_en)}</p>
              {viejo && <p className="!m-0 mt-1 text-sm font-semibold text-[#92400E]">Sin reportes recientes</p>}
              {votos > 0 && (
                <p className="!m-0 mt-1 text-sm font-semibold text-[#166534]">
                  {votos === 1 ? "1 operador dice" : `${votos} operadores dicen`} que ya lo repararon
                </p>
              )}
              <a
                href={enlaceGoogleMaps(b.lat, b.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-sm font-semibold"
              >
                Abrir en Google Maps
              </a>
              {reparadosActivo && alVotarReparado && (
                <button
                  type="button"
                  onClick={() => alVotarReparado(b.id)}
                  className="mt-3 block w-full cursor-pointer rounded-lg border-2 border-[#166534] bg-white px-3 py-2 text-sm font-bold text-[#166534]"
                >
                  Ya no está (reparado)
                </button>
              )}
            </Popup>
          </CircleMarker>
        );
      })}

      {pendientes.map((r) => (
        <CircleMarker
          key={r.id_cliente}
          center={[r.lat, r.lng]}
          radius={11}
          pathOptions={{ color: "#111", weight: 3, dashArray: "4 4", fillColor: "#9CA3AF", fillOpacity: 1 }}
        >
          <Popup>
            <p className="!m-0 text-base font-bold text-[#111]">Pendiente de enviar</p>
            <p className="!m-0 mt-1 text-sm text-[#333]">Se enviará solo al tener señal.</p>
          </Popup>
        </CircleMarker>
      ))}

      {posicion && (
        <>
          <Circle
            center={[posicion.lat, posicion.lng]}
            radius={posicion.precision}
            pathOptions={{ color: "#2563EB", weight: 1, fillColor: "#2563EB", fillOpacity: 0.12 }}
            interactive={false}
          />
          <CircleMarker
            center={[posicion.lat, posicion.lng]}
            radius={8}
            pathOptions={{ color: "#fff", weight: 3, fillColor: "#2563EB", fillOpacity: 1 }}
            interactive={false}
          />
        </>
      )}

      <Seguir posicion={posicion} siguiendo={siguiendo} alDejarDeSeguir={alDejarDeSeguir} />
    </MapContainer>
  );
}

/** Mueve el mapa con la persona; si ella lo arrastra, deja de seguirla. */
function Seguir({
  posicion,
  siguiendo,
  alDejarDeSeguir,
}: {
  posicion: Posicion | null;
  siguiendo: boolean;
  alDejarDeSeguir: () => void;
}) {
  const mapa = useMap();
  const acercar = useRef(true);
  useMapEvents({ dragstart: alDejarDeSeguir });

  useEffect(() => {
    if (!siguiendo) {
      acercar.current = true;
      return;
    }
    if (!posicion) return;
    // Al empezar a seguir se acerca a nivel calle; después solo se desplaza
    // (respeta el zoom que la persona elija).
    if (acercar.current) {
      mapa.setView([posicion.lat, posicion.lng], Math.max(mapa.getZoom(), 16), { animate: true });
      acercar.current = false;
    } else {
      mapa.panTo([posicion.lat, posicion.lng], { animate: true });
    }
  }, [mapa, posicion, siguiendo]);

  return null;
}
