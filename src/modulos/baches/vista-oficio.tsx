import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { guardarOficio } from "./admin-acciones";
import type { OficioGuardado } from "./admin-datos";
import { BotonImprimir } from "./boton-imprimir";
import { enlaceGoogleMaps } from "./formato";
import { nombreDelMes, REPORTES_GRAVE, ZONA, type FilaOficio, type Oficio } from "./oficio";

// /panel/baches/oficio: arriba los controles (no se imprimen) y abajo el
// oficio tal como sale en el PDF (tamaño carta).

const fechaLarga = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: ZONA });
const fechaCorta = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: ZONA,
});

const entrada =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none";

export function VistaOficio({
  oficio,
  guardado,
  firmante,
  mostrarReparados,
}: {
  oficio: Oficio;
  /** null: falta la migración del oficio (se usa el texto por defecto). */
  guardado: OficioGuardado | null;
  firmante: { nombre: string; cargo: string };
  mostrarReparados: boolean;
}) {
  const destino = guardado ?? {
    dependencia: "Secretaría de Turismo del Estado de Baja California",
    titular: "",
    cargo: "",
    texto: "",
  };
  const { resumen } = oficio;
  const nuevos = new Set(oficio.nuevos.map((f) => f.id));

  return (
    <div>
      <style>{`@page { size: letter; margin: 16mm 18mm; }`}</style>

      {/* ── Controles (no se imprimen) ───────────────────────────── */}
      <div className="print:hidden">
        <Link
          href="/panel/baches?pestana=baches"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={14} /> Mapa de baches
        </Link>
        <h1 className="mt-4 font-heading text-fluid-2xl text-foreground">Oficio mensual</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Corte de baches para la Secretaría de Turismo. Elige el mes, revisa y toca «Imprimir / Guardar PDF»; en el
          diálogo elige «Guardar como PDF».
        </p>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <form method="get" className="flex items-end gap-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-foreground">Mes</span>
              <input type="month" name="mes" defaultValue={oficio.mes} min="2026-12" className={entrada} />
            </label>
            <button
              type="submit"
              className="cursor-pointer rounded-lg border border-border bg-background px-3 py-2 text-sm hover:border-primary"
            >
              Ver
            </button>
          </form>
          <BotonImprimir />
        </div>

        {guardado ? (
          <details className="mt-4 rounded-xl border border-border bg-background p-4 text-sm">
            <summary className="cursor-pointer font-semibold text-foreground">Destinatario y texto del oficio</summary>
            <form action={guardarOficio} className="mt-3 grid gap-3">
              <label>
                <span className="mb-1 block text-muted-foreground">Dependencia</span>
                <input name="dependencia" defaultValue={destino.dependencia} maxLength={200} className={entrada} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1 block text-muted-foreground">Nombre del titular</span>
                  <input
                    name="titular"
                    defaultValue={destino.titular}
                    maxLength={120}
                    placeholder="Ej. Lic. Nombre Apellido"
                    className={entrada}
                  />
                </label>
                <label>
                  <span className="mb-1 block text-muted-foreground">Cargo</span>
                  <input
                    name="cargo"
                    defaultValue={destino.cargo}
                    maxLength={120}
                    placeholder="Ej. Secretaria de Turismo"
                    className={entrada}
                  />
                </label>
              </div>
              <label>
                <span className="mb-1 block text-muted-foreground">Texto de presentación</span>
                <textarea name="texto" defaultValue={destino.texto} maxLength={3000} rows={6} className={entrada} />
              </label>
              <div>
                <button
                  type="submit"
                  className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Guardar
                </button>
                <span className="ml-3 text-xs text-muted-foreground">Se usa en todos los meses.</span>
              </div>
            </form>
          </details>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-border bg-background p-4 text-sm text-muted-foreground">
            Para guardar el destinatario y el texto, corre en Supabase{" "}
            <code className="text-xs">supabase/migrations/20261216000100_baches_oficio.sql</code>.
          </p>
        )}
      </div>

      {/* ── El oficio ────────────────────────────────────────────── */}
      <article className="mt-8 rounded-xl border border-border bg-white p-10 text-[13px] leading-relaxed text-[#111] shadow-sm print:mt-0 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-center gap-4 border-b-2 border-[#1e3a5f] pb-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-aatopbc.png" alt="AATOPBC" className="h-12 w-36 shrink-0 object-contain" />
          <div className="min-w-0">
            <p className="text-[15px] font-bold leading-snug text-[#1e3a5f]">
              Asociación de Anfitriones y Tour Operadores de Baja California, A.C.
            </p>
            <p className="text-xs text-[#555]">info@aatopbc.com · +52 686 231 9623 · aatopbc.com</p>
          </div>
        </header>
        <div className="mt-3 text-right text-xs">
          <p className="font-semibold">Oficio {oficio.folio}</p>
          <p className="text-[#555]">Baja California, a {fechaLarga.format(new Date())}</p>
        </div>

        <section className="mt-6">
          {destino.titular && <p className="font-bold">{destino.titular}</p>}
          {destino.cargo && <p>{destino.cargo}</p>}
          <p className={destino.titular || destino.cargo ? "" : "font-bold"}>{destino.dependencia}</p>
          <p className="mt-1 font-semibold">P r e s e n t e</p>
        </section>

        <p className="mt-5 text-right font-semibold">
          Asunto: Reporte mensual de baches, corte al {fechaLarga.format(new Date(oficio.corte))}
        </p>

        {destino.texto && <p className="mt-5 whitespace-pre-line text-justify">{destino.texto}</p>}

        <div className="mt-6 grid grid-cols-4 gap-3 text-center break-inside-avoid">
          <Cifra valor={resumen.pendientes} texto="baches pendientes al corte" />
          <Cifra valor={resumen.nuevos} texto={`nuevos en ${nombreDelMes(oficio.mes).split(" ")[0]}`} />
          <Cifra valor={resumen.graves} texto={`con ${REPORTES_GRAVE} o más reportes`} />
          <Cifra valor={resumen.masAntiguo} texto="días del más antiguo sin reparar" />
        </div>

        <h2 className="mt-8 text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">
          Baches pendientes por municipio y carretera
        </h2>
        {oficio.pendientes.length === 0 ? (
          <p className="mt-2 text-[#555]">No hay baches pendientes al corte de este mes.</p>
        ) : (
          oficio.pendientes.map((g) => (
            <section key={`${g.municipio}-${g.carretera}`} className="mt-4">
              <h3 className="font-bold break-after-avoid">
                {g.municipio} · {g.carretera}{" "}
                <span className="font-normal text-[#555]">
                  ({g.filas.length} {g.filas.length === 1 ? "bache" : "baches"})
                </span>
              </h3>
              <Tabla filas={g.filas} nuevos={nuevos} />
            </section>
          ))
        )}

        {mostrarReparados && (
          <>
            <h2 className="mt-8 text-sm font-bold uppercase tracking-wide text-[#1e3a5f]">Reparados en el mes</h2>
            {oficio.reparados.length === 0 ? (
              <p className="mt-2 text-[#555]">No se reportaron baches reparados en este mes.</p>
            ) : (
              <Tabla filas={oficio.reparados} reparados />
            )}
          </>
        )}

        <p className="mt-6 text-xs text-[#555]">
          Cada ubicación es un enlace a Google Maps. El mapa con todos los baches activos, actualizado en tiempo real,
          está en aatopbc.com/baches. Un bache se agrupa con los reportes de otros operadores a menos de 50 m.
        </p>

        <footer className="mt-10 break-inside-avoid">
          <p>Sin otro particular, quedamos a sus órdenes.</p>
          <p className="mt-6">Atentamente</p>
          <div className="mt-16 w-72 border-t border-[#111] pt-2">
            <p className="font-bold">{firmante.nombre}</p>
            <p>{firmante.cargo}</p>
            <p>Asociación de Anfitriones y Tour Operadores de Baja California, A.C.</p>
          </div>
        </footer>
      </article>
    </div>
  );
}

function Cifra({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="rounded-lg border border-[#d4d4d4] px-2 py-3">
      <p className="text-2xl font-bold text-[#1e3a5f]">{valor}</p>
      <p className="text-[11px] leading-tight text-[#555]">{texto}</p>
    </div>
  );
}

function Tabla({ filas, nuevos, reparados }: { filas: FilaOficio[]; nuevos?: Set<string>; reparados?: boolean }) {
  return (
    <table className="mt-1.5 w-full border-collapse text-[12px]">
      <thead>
        <tr className="border-b border-[#999] text-left">
          <th className="py-1 pr-2 font-semibold">#</th>
          <th className="py-1 pr-2 font-semibold">Ubicación</th>
          <th className="whitespace-nowrap py-1 pr-2 font-semibold">Primer reporte</th>
          <th className="py-1 pr-2 text-right font-semibold">
            {reparados ? "Días hasta reparar" : "Días sin reparar"}
          </th>
          <th className="py-1 text-right font-semibold">Reportes</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f, i) => {
          const esNuevo = nuevos?.has(f.id);
          return (
            <tr key={f.id} className="border-b border-[#e5e5e5] break-inside-avoid">
              <td className="py-1 pr-2 text-[#555]">{i + 1}</td>
              <td className="py-1 pr-2">
                <a href={enlaceGoogleMaps(f.lat, f.lng)} className="whitespace-nowrap text-[#1e3a5f] underline">
                  {f.lat.toFixed(5)}, {f.lng.toFixed(5)}
                </a>
                {esNuevo && <span className="ml-1.5 text-[10px] font-bold uppercase text-[#b45309]">nuevo</span>}
                {reparados && (
                  <span className="block text-[11px] text-[#555]">
                    {f.municipio ?? "Sin municipio identificado"} · {f.carretera}
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap py-1 pr-2">{fechaCorta.format(new Date(f.primer_reporte_en))}</td>
              <td className="py-1 pr-2 text-right">{f.dias}</td>
              <td className="py-1 text-right font-semibold">{f.confirmaciones}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
