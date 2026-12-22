import { CalendarClock, ExternalLink, Hourglass } from "lucide-react";

import { DatosBancarios } from "./datos-bancarios";
import { ESTATUS, ESTATUS_PAGO, METODOS } from "./datos";
import { concepto, diasEntre, dinero, fecha, fechaCorta } from "./formato";
import { FormularioComprobante } from "./formulario-comprobante";
import type { DatosEstadoCuenta } from "./servidor";

const tarjeta = "rounded-xl border border-border bg-background p-5 sm:p-6";

export function VistaEstadoCuenta({
  datos,
  hoy,
  puedeSubir,
}: {
  datos: DatosEstadoCuenta;
  hoy: string;
  /** false cuando un administrador mira la cuenta de una empresa. */
  puedeSubir: boolean;
}) {
  const { ajustes, estado, cargos, pagos, cuenta } = datos;
  const info = ESTATUS[estado?.estatus ?? "al_corriente"];
  const enRevision = pagos.filter((p) => p.estatus === "en_revision");
  const rechazados = pagos.filter((p) => p.estatus === "rechazado").slice(0, 3);
  const enMora = estado?.estatus === "mora" && estado.mora_fecha_limite && estado.mora_fecha_limite >= hoy;
  const montoSugerido = Math.max((estado?.vencido || estado?.saldo || ajustes?.cuota_mensual || 0) -
    enRevision.reduce((s, p) => s + p.monto, 0), 0);

  return (
    <div className="space-y-6">
      {/* Semáforo */}
      <section className={`rounded-xl border p-5 sm:p-6 ${info.clase}`}>
        <p className="flex items-center gap-2 text-lg font-semibold">
          <span className={`inline-block h-3.5 w-3.5 rounded-full ${info.punto}`} aria-hidden />
          {info.titulo}
        </p>
        <p className="mt-1.5 text-sm">{info.texto}</p>
        {estado && estado.dias_atraso > 0 && estado.vencido_desde && (
          <p className="mt-2 text-sm">
            Tu cuota más antigua sin pagar venció el {fecha(estado.vencido_desde)} ({estado.dias_atraso}{" "}
            {estado.dias_atraso === 1 ? "día" : "días"}).
          </p>
        )}
        {enMora && (
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-white/70 px-3 py-2 text-sm font-semibold">
            <Hourglass size={16} className="shrink-0" />
            Te quedan {diasEntre(hoy, estado.mora_fecha_limite!)} días para liquidar: fecha límite{" "}
            {fecha(estado.mora_fecha_limite!)}.
          </p>
        )}
      </section>

      {/* Cifras */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Cifra titulo="Saldo por pagar" valor={dinero(estado?.saldo ?? 0)} />
        <Cifra titulo="Vencido" valor={dinero(estado?.vencido ?? 0)} destacar={(estado?.vencido ?? 0) > 0} />
        {(estado?.saldo_a_favor ?? 0) > 0 ? (
          <Cifra titulo="Saldo a favor" valor={dinero(estado!.saldo_a_favor)} />
        ) : (
          <Cifra
            titulo="Próximo vencimiento"
            valor={estado?.proximo_vencimiento ? fechaCorta(estado.proximo_vencimiento) : "—"}
          />
        )}
      </section>

      {ajustes && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CalendarClock size={16} className="mt-0.5 shrink-0" />
          {hoy < ajustes.inicio
            ? `La primera cuota mensual de ${dinero(ajustes.cuota_mensual)} se genera el ${fecha(ajustes.inicio)}.`
            : `La cuota mensual es de ${dinero(ajustes.cuota_mensual)}: se genera el día 1 y vence el día ${ajustes.dia_vencimiento} de cada mes.`}{" "}
          Los pagos se aplican primero a la cuota más antigua; puedes pagar en partes o por adelantado.
        </p>
      )}

      {/* Comprobantes en revisión o rechazados */}
      {(enRevision.length > 0 || rechazados.length > 0) && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Tus comprobantes recientes</h2>
          <ul className="mt-3 divide-y divide-border">
            {[...enRevision, ...rechazados].map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  {dinero(p.monto)} · {fechaCorta(p.fecha_pago)}
                  {p.estatus === "rechazado" && p.motivo_rechazo && (
                    <span className="block text-xs text-red-800">Motivo: {p.motivo_rechazo}</span>
                  )}
                </span>
                <Etiqueta estatus={p.estatus} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {cuenta && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Dónde pagar</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Transfiere o deposita a esta cuenta y escribe el nombre de tu empresa en el concepto.
          </p>
          <DatosBancarios cuenta={cuenta} />
        </section>
      )}

      {puedeSubir && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Subir comprobante de pago</h2>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">
            La Tesorería lo revisa y, al validarlo, se aplica a tu cuenta y se emite tu factura.
          </p>
          <FormularioComprobante hoy={hoy} montoSugerido={montoSugerido} />
        </section>
      )}

      {/* Historial de cargos */}
      <section className={tarjeta}>
        <h2 className="text-base font-semibold text-foreground">Cargos</h2>
        {cargos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay cargos.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 font-medium">Concepto</th>
                  <th className="py-2 font-medium">Vence</th>
                  <th className="py-2 text-right font-medium">Monto</th>
                  <th className="py-2 text-right font-medium">Pendiente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cargos.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5">
                      {concepto(c)}
                      {c.nota && <span className="block text-xs text-muted-foreground">{c.nota}</span>}
                    </td>
                    <td className="py-2.5">{fechaCorta(c.vence_el)}</td>
                    <td className="py-2.5 text-right">{dinero(c.monto)}</td>
                    <td className="py-2.5 text-right">
                      {c.pendiente <= 0 ? (
                        <span className="text-green-800">Pagado</span>
                      ) : (
                        <span className={c.vence_el < hoy ? "font-semibold text-red-700" : ""}>{dinero(c.pendiente)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Historial de pagos */}
      <section className={tarjeta}>
        <h2 className="text-base font-semibold text-foreground">Pagos</h2>
        {pagos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay pagos registrados.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2 font-medium">Fecha</th>
                  <th className="py-2 font-medium">Método</th>
                  <th className="py-2 text-right font-medium">Monto</th>
                  <th className="py-2 text-right font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5">{fechaCorta(p.fecha_pago)}</td>
                    <td className="py-2.5">
                      {METODOS[p.metodo] ?? p.metodo}
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 inline-flex items-center gap-0.5 text-xs text-primary hover:underline"
                        >
                          Comprobante <ExternalLink size={11} />
                        </a>
                      )}
                    </td>
                    <td className="py-2.5 text-right">{dinero(p.monto)}</td>
                    <td className="py-2.5 text-right">
                      <Etiqueta estatus={p.estatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Cifra({ titulo, valor, destacar = false }: { titulo: string; valor: string; destacar?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className={`mt-1 text-xl font-semibold ${destacar ? "text-red-700" : "text-foreground"}`}>{valor}</p>
    </div>
  );
}

function Etiqueta({ estatus }: { estatus: keyof typeof ESTATUS_PAGO }) {
  const e = ESTATUS_PAGO[estatus];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${e.clase}`}>{e.titulo}</span>;
}
