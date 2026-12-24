import Link from "next/link";
import { Download, Lock } from "lucide-react";

import { EncabezadoSeccion } from "@/modulos/panel/encabezado";

import { fraseDifusion, granTotal, numero, porcentajeRegistro, semaforo, totalesPorTipo, type Color, type Suma } from "./calculos";
import { ESTADOS_CIFRA, LISTA_TIPOS, TIPOS_SERVICIO, type LineaSemana, type TipoServicio } from "./datos";
import { EmpresasPiloto } from "./empresas-piloto";
import { mesTexto, semanaTexto } from "./fechas";
import { PanelRecordatorios } from "./panel-recordatorios";
import type { DatosSecretaria } from "./servidor";

const RUTA = "/panel/observatorio";

const COLORES: Record<Color, { punto: string; texto: string; fondo: string }> = {
  verde: { punto: "bg-green-600", texto: "text-green-900", fondo: "bg-green-50" },
  ambar: { punto: "bg-amber-500", texto: "text-amber-900", fondo: "bg-amber-50" },
  rojo: { punto: "bg-red-600", texto: "text-red-900", fondo: "bg-red-50" },
};

function Punto({ color }: { color: Color }) {
  return <span aria-hidden className={`inline-block size-2.5 shrink-0 rounded-full ${COLORES[color].punto}`} />;
}

function Seccion({ id, titulo, descripcion, children }: { id: string; titulo: string; descripcion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-xl border border-border bg-background p-5 sm:p-6">
      <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
      {descripcion && <div className="mt-1 text-sm text-muted-foreground">{descripcion}</div>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

/** Tabla de totales por tipo. */
function Totales({ porTipo, etiquetaConDato }: { porTipo: Partial<Record<TipoServicio, Suma>>; etiquetaConDato: string }) {
  const tipos = LISTA_TIPOS.filter((t) => porTipo[t]);
  const total = granTotal(porTipo);
  if (!tipos.length) return <p className="text-sm text-muted-foreground">Sin cifras todavía.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-sm">
        <thead className="border-b border-border text-left text-xs text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">Tipo de servicio</th>
            <th className="px-3 py-2 text-right font-medium">Servicios</th>
            <th className="px-3 py-2 text-right font-medium">Atenciones</th>
            <th className="py-2 pl-3 text-right font-medium">{etiquetaConDato}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border tabular-nums">
          {tipos.map((t) => {
            const s = porTipo[t]!;
            return (
              <tr key={t}>
                <td className="py-2 pr-3 text-foreground">{TIPOS_SERVICIO[t].nombre}</td>
                <td className="px-3 py-2 text-right">{numero(s.servicios)}</td>
                <td className="px-3 py-2 text-right">{numero(s.personas)}</td>
                <td className="py-2 pl-3 text-right text-muted-foreground">
                  {s.conDato}
                  {s.sinDato > 0 && <span className="text-amber-700"> + {s.sinDato} sin dato</span>}
                </td>
              </tr>
            );
          })}
          <tr className="font-semibold text-foreground">
            <td className="py-2 pr-3">Total</td>
            <td className="px-3 py-2 text-right">{numero(total.servicios)}</td>
            <td className="px-3 py-2 text-right">{numero(total.personas)}</td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Cifras({ lineas, estados = false }: { lineas: (LineaSemana & { estado?: keyof typeof ESTADOS_CIFRA })[]; estados?: boolean }) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
      {lineas.map((l) => {
        const raro = l.servicios !== null && l.personas !== null && l.servicios > 0 && l.personas / l.servicios > 60;
        return (
          <span key={l.tipo}>
            {TIPOS_SERVICIO[l.tipo].nombre}:{" "}
            {l.servicios === null ? (
              <span className="text-amber-700">sin dato</span>
            ) : (
              <span className={`tabular-nums ${raro ? "text-red-700" : "text-foreground"}`} title={raro ? "Más de 60 personas por servicio: revisar" : undefined}>
                {numero(l.servicios)} / {numero(l.personas ?? 0)}
              </span>
            )}
            {estados && l.estado && l.estado !== "sin_dato" && ` (${ESTADOS_CIFRA[l.estado].toLowerCase()})`}
          </span>
        );
      })}
    </span>
  );
}

function Ficha({ href, activa, children }: { href: string; activa: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={activa ? "true" : undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap ${
        activa ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/40"
      }`}
    >
      {children}
    </Link>
  );
}

export function VistaSecretaria({ datos }: { datos: DatosSecretaria }) {
  const esperadas = datos.filasSemana.length;
  const enlace = (cambio: { semana?: string; mes?: string }, ancla: string) =>
    `${RUTA}?${new URLSearchParams({ semana: datos.semana, mes: datos.mes, ...cambio })}#${ancla}`;

  // Semana elegida
  const conSemana = datos.filasSemana.filter((f) => f.lineas);
  const totalesSemana = totalesPorTipo(conSemana.flatMap((f) => f.lineas!));
  const colorSemana = semaforo(conSemana.length, esperadas);

  // Mes elegido: el corte oficial usa solo los cierres confirmados.
  const conCierre = datos.filasMes.filter((f) => f.cierre);
  const lineasMes = conCierre.flatMap((f) => f.cierre!);
  const totalesMes = totalesPorTipo(lineasMes);
  const totalMes = granTotal(totalesMes);
  const registro = porcentajeRegistro(lineasMes);

  return (
    <div className="space-y-6">
      <EncabezadoSeccion
        titulo="Observatorio Turístico"
        descripcion="Participación, totales y cifras por validar. Las cifras individuales son confidenciales: afuera solo se difunden totales agregados."
        empresa={null}
      />

      <div className="flex flex-wrap gap-2">
        {(["mensual", "semanal"] as const).map((b) => (
          <a
            key={b}
            href={`${RUTA}/exportar?base=${b}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
          >
            <Download size={14} /> Base {b} (CSV)
          </a>
        ))}
      </div>

      {esperadas === 0 ? (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Todavía no hay empresas capturando. Habilita las del piloto abajo; cada una marca sus tipos de servicio la
          primera vez que entra.
        </p>
      ) : (
        <>
          <Seccion
            id="semana"
            titulo={`Semana del ${semanaTexto(datos.semana)}`}
            descripcion={
              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 ${COLORES[colorSemana].fondo} ${COLORES[colorSemana].texto}`}>
                <Punto color={colorSemana} /> {conSemana.length} de {esperadas} empresas capturaron
              </span>
            }
          >
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {datos.semanas.map((s) => (
                <Ficha key={s.lunes} href={enlace({ semana: s.lunes }, "semana")} activa={s.lunes === datos.semana}>
                  <Punto color={semaforo(s.reportaron, esperadas)} />
                  {s.texto}
                  <span className="tabular-nums opacity-75">
                    {s.reportaron}/{esperadas}
                  </span>
                </Ficha>
              ))}
            </div>
            <Totales porTipo={totalesSemana} etiquetaConDato="Empresas" />
            <ul className="divide-y divide-border border-t border-border">
              {datos.filasSemana.map(({ empresa, lineas }) => (
                <li key={empresa.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                  <span className="text-sm font-medium text-foreground">{empresa.nombre}</span>
                  {lineas ? <Cifras lineas={lineas} /> : <span className="text-xs font-medium text-red-700">Pendiente</span>}
                </li>
              ))}
            </ul>
          </Seccion>

          <Seccion
            id="mes"
            titulo={`Corte de ${mesTexto(datos.mes)}`}
            descripcion={`${conCierre.length} de ${esperadas} empresas confirmaron su cierre. El corte usa solo cierres confirmados.`}
          >
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {datos.meses.map((m) => (
                <Ficha key={m.mes} href={enlace({ mes: m.mes }, "mes")} activa={m.mes === datos.mes}>
                  {m.texto}
                </Ficha>
              ))}
            </div>
            <Totales porTipo={totalesMes} etiquetaConDato="Empresas" />
            {totalMes.conDato > 0 && (
              <div className="rounded-lg bg-muted/50 p-4 text-sm">
                <p className="text-xs font-medium text-muted-foreground">
                  Para difusión (requiere autorización; no publicar si un segmento tiene un solo socio)
                </p>
                <p className="mt-1 text-foreground">
                  {fraseDifusion(datos.mes, conCierre.length, totalMes.servicios, totalMes.personas, registro)}
                </p>
              </div>
            )}
            <ul className="divide-y divide-border border-t border-border">
              {datos.filasMes.map(({ empresa, cierre, semanas }) => {
                const preliminar = LISTA_TIPOS.filter((t) => semanas[t]).map((t) => ({
                  tipo: t,
                  servicios: semanas[t]!.conDato ? semanas[t]!.servicios : null,
                  personas: semanas[t]!.conDato ? semanas[t]!.personas : null,
                }));
                return (
                  <li key={empresa.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                    <span className="text-sm font-medium text-foreground">{empresa.nombre}</span>
                    {cierre ? (
                      <Cifras lineas={cierre} estados />
                    ) : (
                      <span className="flex flex-wrap items-baseline gap-x-2 text-xs">
                        <span className="font-medium text-red-700">Sin cierre</span>
                        {preliminar.length > 0 && (
                          <>
                            <span className="text-muted-foreground">· semanas:</span>
                            <Cifras lineas={preliminar} />
                          </>
                        )}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Seccion>
        </>
      )}

      <Seccion
        id="recordatorios"
        titulo={`Recordatorios: semana del ${semanaTexto(datos.semana)}`}
        descripcion="Correo a los usuarios de cada empresa que no ha capturado la semana anterior. La semana se elige arriba; las pruebas siempre son de la semana que toca capturar."
      >
        {datos.recordatorios ? (
          <PanelRecordatorios
            key={datos.recordatorios.filas.map((f) => `${f.id}${f.activos}`).join()}
            modo={datos.recordatorios.modo}
            filas={datos.recordatorios.filas}
          />
        ) : (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Falta activarlos en Supabase: corre{" "}
            <code>supabase/migrations/20261226000000_observatorio_recordatorios.sql</code> en el SQL Editor.
          </p>
        )}
      </Seccion>

      <Seccion
        id="empresas"
        titulo="Empresas del piloto"
        descripcion="Para capturar por una empresa (por ejemplo, al convertir su bitácora), entra a Empresas y accesos → Editar y abre su Observatorio."
      >
        <EmpresasPiloto empresas={datos.empresas} />
      </Seccion>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Lock size={14} className="mt-0.5 shrink-0" />
        Las cifras de cada empresa solo las ve la Secretaría. Los totales se presentan como atenciones reportadas por los
        socios, no como turistas únicos.
      </p>
    </div>
  );
}
