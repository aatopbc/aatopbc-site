import { ExternalLink } from "lucide-react";

import { cancelarCargo } from "./acciones-tesoreria";
import { ESTATUS, ESTATUS_PAGO, METODOS, REGIMENES } from "./datos";
import { concepto, dinero, fecha, fechaCorta } from "./formato";
import { FormularioCargoManual, FormularioPagoManual } from "./formularios-tesoreria";
import { RevisionPago } from "./revision-pago";
import type { CobranzaEmpresa } from "./servidor-tesoreria";

const tarjeta = "rounded-xl border border-border bg-background p-5 sm:p-6";

export function VistaTesoreriaEmpresa({ datos, hoy }: { datos: CobranzaEmpresa; hoy: string }) {
  const { empresa, cuenta, fiscales } = datos;
  const { estado, cargos, pagos, ajustes } = cuenta;
  const info = ESTATUS[estado?.estatus ?? "al_corriente"];
  const enRevision = pagos.filter((p) => p.estatus === "en_revision");

  return (
    <div className="space-y-6">
      <section className={`rounded-xl border p-5 ${info.clase}`}>
        <p className="flex items-center gap-2 text-lg font-semibold">
          <span className={`inline-block h-3.5 w-3.5 rounded-full ${info.punto}`} aria-hidden />
          {info.titulo}
        </p>
        <p className="mt-1 text-sm">
          Por pagar {dinero(estado?.saldo ?? 0)} · vencido {dinero(estado?.vencido ?? 0)}
          {(estado?.saldo_a_favor ?? 0) > 0 && ` · a favor ${dinero(estado!.saldo_a_favor)}`}
          {estado?.vencido_desde && ` · más antiguo vencido el ${fecha(estado.vencido_desde)} (${estado.dias_atraso} días)`}
        </p>
        {!empresa.cobranza_activa && <p className="mt-1 text-sm">No se le genera cuota mensual.</p>}
      </section>

      {enRevision.length > 0 && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Comprobantes por revisar</h2>
          <ul className="mt-3 divide-y divide-border">
            {enRevision.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-semibold">{dinero(p.monto)}</span> · {fechaCorta(p.fecha_pago)} · {METODOS[p.metodo]}
                  {p.referencia && <span className="block text-xs text-muted-foreground">Ref. {p.referencia}</span>}
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-0.5 text-xs text-primary hover:underline">
                      Ver comprobante <ExternalLink size={11} />
                    </a>
                  )}
                </span>
                <RevisionPago pagoId={p.id} empresaId={empresa.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Registrar pago</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">Queda validado y se aplica a la cuota más antigua.</p>
          <FormularioPagoManual hoy={hoy} empresaId={empresa.id} />
        </section>
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Agregar cargo</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">Para cuotas que debía antes del sistema.</p>
          <FormularioCargoManual empresaId={empresa.id} cuota={ajustes?.cuota_mensual ?? 1400} />
        </section>
      </div>

      <section className={tarjeta}>
        <h2 className="text-base font-semibold text-foreground">Cargos</h2>
        {cargos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay cargos.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {cargos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5 text-sm">
                <span>
                  {concepto(c)} · vence {fechaCorta(c.vence_el)}
                  {c.nota && <span className="block text-xs text-muted-foreground">{c.nota}</span>}
                </span>
                <span className="flex items-start gap-3">
                  <span className="text-right">
                    {dinero(c.monto)}
                    <span className={`block text-xs ${c.pendiente <= 0 ? "text-green-800" : c.vence_el < hoy ? "text-red-700" : "text-muted-foreground"}`}>
                      {c.pendiente <= 0 ? "Pagado" : `Pendiente ${dinero(c.pendiente)}`}
                    </span>
                  </span>
                  <details>
                    <summary className="cursor-pointer list-none text-xs text-muted-foreground hover:text-red-800">Cancelar</summary>
                    <form action={cancelarCargo} className="mt-2 flex w-56 flex-col gap-2">
                      <input type="hidden" name="cargo" value={c.id} />
                      <input type="hidden" name="empresa" value={empresa.id} />
                      <input
                        name="nota"
                        required
                        maxLength={200}
                        placeholder="Motivo de la cancelación"
                        className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                      />
                      <button type="submit" className="cursor-pointer self-start rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white">
                        Cancelar cargo
                      </button>
                    </form>
                  </details>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={tarjeta}>
        <h2 className="text-base font-semibold text-foreground">Pagos</h2>
        {pagos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aún no hay pagos.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {pagos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  {fechaCorta(p.fecha_pago)} · {METODOS[p.metodo]}
                  {p.referencia && ` · ${p.referencia}`}
                  {p.url && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-xs text-primary hover:underline">
                      Comprobante <ExternalLink size={11} />
                    </a>
                  )}
                  {p.motivo_rechazo && <span className="block text-xs text-red-800">Motivo: {p.motivo_rechazo}</span>}
                </span>
                <span className="flex items-center gap-2">
                  {dinero(p.monto)}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTATUS_PAGO[p.estatus].clase}`}>
                    {ESTATUS_PAGO[p.estatus].titulo}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={tarjeta}>
        <h2 className="text-base font-semibold text-foreground">Datos fiscales</h2>
        {fiscales ? (
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted-foreground">RFC</dt><dd>{fiscales.rfc}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Razón social</dt><dd>{fiscales.razon_social}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Régimen</dt><dd>{REGIMENES[fiscales.regimen] ?? fiscales.regimen}</dd></div>
            <div><dt className="text-xs text-muted-foreground">C.P. · Uso</dt><dd>{fiscales.cp} · {fiscales.uso_cfdi}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Correo para facturas</dt><dd>{fiscales.email_facturas}</dd></div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-amber-800">La empresa aún no captura sus datos fiscales.</p>
        )}
      </section>
    </div>
  );
}
