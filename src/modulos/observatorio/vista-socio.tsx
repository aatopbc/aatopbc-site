import Link from "next/link";
import { CalendarCheck, CalendarDays, Check, ListChecks, Lock, TableProperties } from "lucide-react";

import { EncabezadoSeccion } from "@/modulos/panel/encabezado";

import { CapturaSemana } from "./captura-semana";
import { CierreMes } from "./cierre-mes";
import { LISTA_TIPOS, REGLAS_CONTEO, TIPOS_SERVICIO } from "./datos";
import { ElegirTipos } from "./elegir-tipos";
import { mesTexto, semanaTexto } from "./fechas";
import type { DatosCaptura } from "./servidor";

export const VISTAS_SOCIO = ["semana", "mes", "cifras", "tipos"] as const;
export type Pestana = (typeof VISTAS_SOCIO)[number];

const PESTANAS: { vista: Pestana; texto: string; icono: typeof CalendarDays }[] = [
  { vista: "semana", texto: "Semana", icono: CalendarDays },
  { vista: "mes", texto: "Cierre del mes", icono: CalendarCheck },
  { vista: "cifras", texto: "Mis cifras", icono: TableProperties },
  { vista: "tipos", texto: "Mis servicios", icono: ListChecks },
];

const RUTA = "/panel/observatorio";
const numero = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX"));

function enlace(vista: Pestana, extra: Record<string, string> = {}) {
  const p = new URLSearchParams({ vista, ...extra });
  return `${RUTA}?${p}`;
}

function Ficha({ href, activa, hecha, children }: { href: string; activa: boolean; hecha: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={activa ? "true" : undefined}
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
        activa
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-foreground hover:border-primary/40"
      }`}
    >
      {hecha && <Check size={14} className={activa ? "" : "text-green-700"} aria-label="capturada" />}
      {children}
    </Link>
  );
}

function ReglasConteo() {
  return (
    <details className="rounded-xl border border-border bg-background p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-foreground">Reglas para contar</summary>
      <p className="mt-2 text-muted-foreground">Se cuenta lo que el cliente contrató, no los tramos, vehículos ni días que tomó operarlo.</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
        {REGLAS_CONTEO.map(([fuerte, resto]) => (
          <li key={fuerte}>
            <strong className="text-foreground">{fuerte}</strong> {resto}
          </li>
        ))}
      </ol>
    </details>
  );
}

function Privacidad() {
  return (
    <p className="mt-10 flex items-start gap-2 text-xs text-muted-foreground">
      <Lock size={14} className="mt-0.5 shrink-0" />
      Tus cifras individuales solo las ve la Secretaría de la AATOPBC. Afuera solo se difunden totales agregados, con
      autorización. No pedimos tarifas, ingresos ni datos de clientes.
    </p>
  );
}

export function VistaSocio({ datos, vista }: { datos: DatosCaptura; vista: Pestana }) {
  const encabezado = (
    <EncabezadoSeccion
      titulo="Observatorio Turístico"
      descripcion="Cada lunes, dos cifras por tipo de servicio: servicios realizados y personas atendidas la semana anterior. Menos de un minuto."
      empresa={null}
    />
  );

  if (!datos.tipos.length) {
    return (
      <div>
        {encabezado}
        <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">Antes de empezar: ¿qué servicios ofreces?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Márcalos una sola vez. Tu captura solo mostrará esos renglones. Puedes cambiarlos después.
          </p>
          <div className="mt-5">
            <ElegirTipos inicial={[]} />
          </div>
        </section>
        <Privacidad />
      </div>
    );
  }

  const semanaActual = datos.semanas.find((s) => s.lunes === datos.semana);
  const mesActual = datos.meses.find((m) => m.mes === datos.mes);

  return (
    <div>
      {encabezado}

      <nav aria-label="Secciones del Observatorio" className="-mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
        {PESTANAS.map(({ vista: v, texto, icono: Icono }) => (
          <Link
            key={v}
            href={enlace(v)}
            aria-current={v === vista ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              v === vista ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Icono size={16} /> {texto}
          </Link>
        ))}
      </nav>

      {vista === "semana" && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Semana del {semanaTexto(datos.semana)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {datos.enCurso
                ? "Semana en curso: captura lo que llevas y complétala el lunes, cuando termine."
                : datos.lineasSemana
                  ? "Ya la capturaste. Puedes corregirla."
                  : "Lunes a domingo. Cuenta cada servicio en la semana en que inició."}
            </p>
          </div>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {datos.semanas.map((s) => (
              <Ficha key={s.lunes} href={enlace("semana", { semana: s.lunes })} activa={s.lunes === datos.semana} hecha={s.capturada}>
                {s.enCurso ? `${s.texto} · en curso` : s.texto}
              </Ficha>
            ))}
            {!semanaActual && (
              <Ficha href={enlace("semana", { semana: datos.semana })} activa hecha={!!datos.lineasSemana}>
                {semanaTexto(datos.semana)}
              </Ficha>
            )}
          </div>
          <CapturaSemana key={datos.semana} semana={datos.semana} tipos={datos.tipos} inicial={datos.lineasSemana} />
          <ReglasConteo />
        </div>
      )}

      {vista === "mes" && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Cierre de {mesTexto(datos.mes)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {datos.cierre
                ? "Ya confirmaste este mes. Puedes corregirlo."
                : "Confirma o corrige el total del mes. Sumamos tus semanas para ayudarte; una semana cuenta en el mes donde caen la mayoría de sus días."}
            </p>
          </div>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {datos.meses.map((m) => (
              <Ficha key={m.mes} href={enlace("mes", { mes: m.mes })} activa={m.mes === datos.mes} hecha={m.cerrado}>
                {m.texto}
              </Ficha>
            ))}
          </div>
          {mesActual ? (
            <CierreMes key={datos.mes} mes={datos.mes} tipos={datos.tipos} inicial={datos.cierre} sugerido={datos.sugerido} />
          ) : (
            <p className="text-sm text-muted-foreground">Todavía no hay meses terminados para cerrar.</p>
          )}
          <p className="text-xs text-muted-foreground">
            ¿Tienes tus registros de 2026 en Excel o en un sistema de reservas? Puedes capturar cada mes aquí, o enviar el
            archivo sin nombres ni tarifas a info@aatopbc.com y la Secretaría lo captura por ti.
          </p>
        </div>
      )}

      {vista === "cifras" && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Mis cifras por mes</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Servicios / personas. Los meses sin cierre muestran la suma preliminar de tus semanas.
            </p>
          </div>
          {datos.reporte.length ? (
            <div className="overflow-x-auto rounded-xl border border-border bg-background">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Mes</th>
                    {datos.tipos.map((t) => (
                      <th key={t} className="px-4 py-2.5 text-right font-medium">
                        {TIPOS_SERVICIO[t].nombre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {datos.reporte.map((r) => (
                    <tr key={r.mes}>
                      <td className="px-4 py-2.5">
                        <span className="font-medium text-foreground capitalize">{r.texto}</span>
                        <span className={`block text-xs ${r.cerrado ? "text-green-800" : "text-amber-700"}`}>
                          {r.cerrado ? "Cierre confirmado" : "Preliminar"}
                        </span>
                      </td>
                      {datos.tipos.map((t) => {
                        const c = r.porTipo[t];
                        return (
                          <td key={t} className="px-4 py-2.5 text-right tabular-nums text-foreground">
                            {c ? (
                              c.servicios === null ? (
                                <span className="text-muted-foreground">Sin dato</span>
                              ) : (
                                <>
                                  {numero(c.servicios)} <span className="text-muted-foreground">/ {numero(c.personas)}</span>
                                </>
                              )
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              Aún no hay cifras. Empieza por capturar tu{" "}
              <Link href={enlace("semana")} className="text-primary hover:underline">
                semana
              </Link>
              .
            </p>
          )}
        </div>
      )}

      {vista === "tipos" && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-foreground">Mis tipos de servicio</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tu captura muestra un renglón por cada tipo marcado. Quitar uno no borra lo que ya capturaste.
            </p>
          </div>
          <ElegirTipos inicial={LISTA_TIPOS.filter((t) => datos.tipos.includes(t))} />
          <ReglasConteo />
        </div>
      )}

      <Privacidad />
    </div>
  );
}
