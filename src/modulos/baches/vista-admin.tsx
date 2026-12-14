import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, MapPin, Trash2, UserMinus, X } from "lucide-react";

import { BotonConfirmar } from "@/modulos/panel/boton-quitar";

import { darDeBajaOperador, eliminarBache, rechazarOperador } from "./admin-acciones";
import type { DatosAdminBaches } from "./admin-datos";
import { BotonPin } from "./admin-pin";
import { colorBache } from "./datos";
import { enlaceGoogleMaps, haceCuanto } from "./formato";

export const PESTANAS = ["solicitudes", "operadores", "baches"] as const;
export type PestanaBaches = (typeof PESTANAS)[number];

const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Tijuana" });
const fechaHora = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Tijuana",
});
const telefono = (w: string) => `${w.slice(0, 3)} ${w.slice(3, 6)} ${w.slice(6)}`;

const botonSecundario =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground hover:border-red-300 hover:text-red-800";

export function VistaAdminBaches({ datos, pestana }: { datos: DatosAdminBaches | null; pestana: PestanaBaches }) {
  return (
    <div>
      <Link href="/panel" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Panel
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-fluid-2xl text-foreground">Mapa de baches</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Aprueba operadores, manda su PIN por WhatsApp y limpia baches falsos o duplicados.
          </p>
        </div>
        <Link
          href="/baches"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
        >
          Ver el mapa <ExternalLink size={14} />
        </Link>
      </div>

      {!datos ? (
        <p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Falta activar el Mapa de Baches en Supabase: corre{" "}
          <code>supabase/migrations/20261214000000_baches.sql</code> en el SQL Editor (ver{" "}
          <code>supabase/LEEME.md</code>).
        </p>
      ) : (
        <>
          <nav className="mt-6 flex gap-1 border-b border-border" aria-label="Secciones">
            {PESTANAS.map((p) => {
              const n =
                p === "solicitudes" ? datos.solicitudes.length : p === "operadores" ? datos.operadores.length : datos.baches.length;
              const activa = p === pestana;
              return (
                <Link
                  key={p}
                  href={`/panel/baches?pestana=${p}`}
                  aria-current={activa ? "page" : undefined}
                  className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm capitalize ${
                    activa
                      ? "border-primary font-semibold text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p}
                  <span
                    className={`rounded-full px-1.5 text-xs ${
                      p === "solicitudes" && n > 0 ? "bg-red-600 text-white" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {n}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-6">
            {pestana === "solicitudes" && <Solicitudes datos={datos} />}
            {pestana === "operadores" && <Operadores datos={datos} />}
            {pestana === "baches" && <Baches datos={datos} />}
          </div>
        </>
      )}
    </div>
  );
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function Solicitudes({ datos }: { datos: DatosAdminBaches }) {
  if (!datos.solicitudes.length) return <Vacio>No hay solicitudes pendientes.</Vacio>;
  return (
    <ul className="space-y-3">
      {datos.solicitudes.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
          <div>
            <p className="font-semibold text-foreground">{o.nombre}</p>
            <p className="text-sm text-muted-foreground">
              {o.empresa} · WhatsApp {telefono(o.whatsapp)}
            </p>
            <p className="text-xs text-muted-foreground">Solicitó el {fechaHora.format(new Date(o.creado_en))}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <form action={rechazarOperador}>
              <input type="hidden" name="id" value={o.id} />
              <BotonConfirmar
                etiqueta={`Rechazar a ${o.nombre}`}
                pregunta="¿Rechazar?"
                confirmar="Sí, rechazar"
                enviando="Rechazando…"
                className={botonSecundario}
              >
                <X size={14} /> Rechazar
              </BotonConfirmar>
            </form>
            <BotonPin id={o.id} tipo="aprobar" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Operadores({ datos }: { datos: DatosAdminBaches }) {
  const { baja, rechazado } = datos.inactivos;
  return (
    <>
      {!datos.operadores.length ? (
        <Vacio>Todavía no hay operadores activos.</Vacio>
      ) : (
        <ul className="space-y-3">
          {datos.operadores.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
              <div>
                <p className="font-semibold text-foreground">{o.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {o.empresa} · WhatsApp {telefono(o.whatsapp)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Activo desde {o.aprobado_en ? fecha.format(new Date(o.aprobado_en)) : "—"} ·{" "}
                  {datos.reportesPorOperador[o.id] ?? 0} reportes
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <BotonPin id={o.id} tipo="regenerar" />
                <form action={darDeBajaOperador}>
                  <input type="hidden" name="id" value={o.id} />
                  <BotonConfirmar
                    etiqueta={`Dar de baja a ${o.nombre}`}
                    pregunta="¿Dar de baja? Ya no podrá reportar."
                    confirmar="Sí, dar de baja"
                    enviando="Guardando…"
                    className={botonSecundario}
                  >
                    <UserMinus size={14} /> Dar de baja
                  </BotonConfirmar>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(baja > 0 || rechazado > 0) && (
        <p className="mt-4 text-xs text-muted-foreground">
          Además: {baja} dados de baja · {rechazado} solicitudes rechazadas (un rechazado puede volver a solicitar).
        </p>
      )}
    </>
  );
}

function Baches({ datos }: { datos: DatosAdminBaches }) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {datos.baches.length} activos en el mapa{datos.eliminados ? ` · ${datos.eliminados} eliminados` : ""}
        </p>
        <a
          href="/panel/baches/exportar"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Download size={15} /> Exportar CSV
        </a>
      </div>
      {!datos.baches.length ? (
        <Vacio>No hay baches en el mapa.</Vacio>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-background">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Primer reporte</th>
                <th className="px-3 py-2 font-medium">Último</th>
                <th className="px-3 py-2 font-medium">Confirmaciones</th>
                <th className="px-3 py-2 font-medium">Ubicación</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {datos.baches.map((b) => (
                <tr key={b.id} className="border-b border-border last:border-0">
                  <td className="whitespace-nowrap px-3 py-2">{fecha.format(new Date(b.primer_reporte_en))}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{haceCuanto(b.ultimo_reporte_en)}</td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block size-3 rounded-full border border-[#111]"
                        style={{ background: colorBache(b.confirmaciones).relleno }}
                      />
                      {b.confirmaciones}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <a
                      href={enlaceGoogleMaps(b.lat, b.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      <MapPin size={13} /> {b.lat.toFixed(5)}, {b.lng.toFixed(5)}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <form action={eliminarBache}>
                      <input type="hidden" name="id" value={b.id} />
                      <BotonConfirmar
                        etiqueta="Eliminar bache"
                        pregunta="¿Eliminar del mapa?"
                        confirmar="Sí, eliminar"
                        enviando="Eliminando…"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-red-50 hover:text-red-800"
                      >
                        <Trash2 size={13} /> Eliminar
                      </BotonConfirmar>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
