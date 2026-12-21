import Link from "next/link";
import { CheckCircle2, Circle, FileText } from "lucide-react";

import { abrirMora, cerrarMora, informarMora, notificarMora } from "./acciones-mora";
import { dinero, diasEntre, fecha, fechaCorta } from "./formato";
import type { DatosMora, ProcesoMora } from "./servidor-mora";

const fechaHora = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Tijuana", dateStyle: "medium" });
const tarjeta = "rounded-xl border border-border bg-background p-5 sm:p-6";
const boton =
  "cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:opacity-90";
const entrada = "rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm";

export function VistaMora({ datos, hoy }: { datos: DatosMora; hoy: string }) {
  return (
    <div className="space-y-6">
      <p className="rounded-xl border border-border bg-background p-4 text-sm text-muted-foreground">
        <strong className="text-foreground">Estatutos, Art. 20.</strong> Con más de {datos.diasMora} días de atraso, la
        Tesorería informa a la Presidencia; la Presidencia notifica al socio en {datos.plazoNotificar} días y le da hasta{" "}
        {datos.plazoLiquidar} días para liquidar. Si no liquida, el Consejo lo da de baja y lo anota en el Libro de Registro.
      </p>

      {datos.candidatos.length > 0 && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">En mora sin proceso abierto</h2>
          <p className="mt-1 text-sm text-muted-foreground">El cron los abre solo cada mañana; también puedes abrirlo ahora.</p>
          <ul className="mt-3 divide-y divide-border">
            {datos.candidatos.map((c) => (
              <li key={c.empresa_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <span className="font-semibold">{c.nombre}</span> · {dinero(c.vencido)} vencido · {c.dias_atraso} días
                </span>
                <form action={abrirMora}>
                  <input type="hidden" name="empresa" value={c.empresa_id} />
                  <button type="submit" className={boton}>
                    Abrir proceso
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-base font-semibold text-foreground">Procesos abiertos</h2>
        {datos.abiertos.length === 0 ? (
          <p className={`${tarjeta} text-sm text-muted-foreground`}>No hay procesos de mora abiertos.</p>
        ) : (
          <ul className="space-y-4">
            {datos.abiertos.map((p) => (
              <Proceso key={p.id} p={p} hoy={hoy} plazoNotificar={datos.plazoNotificar} />
            ))}
          </ul>
        )}
      </section>

      {datos.cerrados.length > 0 && (
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Cerrados</h2>
          <ul className="mt-3 divide-y divide-border">
            {datos.cerrados.map((p) => (
              <li key={p.id} className="py-2.5 text-sm">
                <span className="font-semibold">{p.empresa}</span> ·{" "}
                <span className={p.resultado === "baja" ? "text-red-800" : "text-green-800"}>
                  {p.resultado === "baja" ? "Baja" : "Liquidado"}
                </span>{" "}
                · {p.cerrado_el ? fechaHora.format(new Date(p.cerrado_el)) : ""}
                {p.notas && <span className="block whitespace-pre-line text-xs text-muted-foreground">{p.notas}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Paso({ hecho, titulo, children }: { hecho: boolean; titulo: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      {hecho ? (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green-700" />
      ) : (
        <Circle size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
      )}
      <div className="min-w-0 flex-1 text-sm">
        <p className={hecho ? "text-foreground" : "font-semibold text-foreground"}>{titulo}</p>
        {children}
      </div>
    </li>
  );
}

function Proceso({ p, hoy, plazoNotificar }: { p: ProcesoMora; hoy: string; plazoNotificar: number }) {
  const abierto = p.abierto_el.slice(0, 10);
  const limiteNotificar = new Date(Date.parse(abierto) + plazoNotificar * 86_400_000).toISOString().slice(0, 10);
  const vencioPlazo = !!p.fecha_limite && p.fecha_limite < hoy;

  return (
    <li className={tarjeta}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/panel/tesoreria/empresa/${p.empresa_id}`} className="text-base font-semibold text-foreground hover:text-primary">
            {p.empresa}
          </Link>
          <p className="text-sm text-muted-foreground">
            {dinero(p.vencido)} vencido · {p.dias_atraso} días de atraso · abierto el {fechaCorta(abierto)}
          </p>
        </div>
        <Link
          href={`/panel/tesoreria/mora/${p.id}/oficio`}
          className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:border-primary/50"
        >
          <FileText size={14} /> Oficio de notificación
        </Link>
      </div>

      <ol className="mt-4 space-y-3">
        <Paso hecho titulo="Tesorería detectó la mora" />
        <Paso hecho={!!p.informado_presidente_el} titulo="Informado a la Presidencia">
          {p.informado_presidente_el ? (
            <p className="text-xs text-muted-foreground">{fechaHora.format(new Date(p.informado_presidente_el))}</p>
          ) : (
            <form action={informarMora} className="mt-1.5">
              <input type="hidden" name="proceso" value={p.id} />
              <button type="submit" className={boton}>
                Marcar como informado
              </button>
            </form>
          )}
        </Paso>
        <Paso hecho={!!p.notificado_el} titulo="Notificado al socio">
          {p.notificado_el ? (
            <p className="text-xs text-muted-foreground">
              {fecha(p.notificado_el)} · fecha límite para liquidar: <strong>{fecha(p.fecha_limite!)}</strong>
              {!vencioPlazo && ` (faltan ${diasEntre(hoy, p.fecha_limite!)} días)`}
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                La Presidencia debe notificar a más tardar el {fecha(limiteNotificar)}. Imprime el oficio, fírmalo y entrégalo; luego registra la fecha.
              </p>
              <form action={notificarMora} className="mt-2 flex flex-wrap items-center gap-2">
                <input type="hidden" name="proceso" value={p.id} />
                <input type="date" name="fecha" required max={hoy} defaultValue={hoy} className={entrada} />
                <label className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" name="correo" value="si" defaultChecked className="accent-primary" />
                  Mandarle también el aviso por correo
                </label>
                <button type="submit" className={boton}>
                  Registrar notificación
                </button>
              </form>
            </>
          )}
        </Paso>
        <Paso hecho={false} titulo={vencioPlazo ? "Venció el plazo: decide el Consejo" : "Cierre"}>
          <div className="mt-2 flex flex-wrap items-start gap-3">
            <form action={cerrarMora}>
              <input type="hidden" name="proceso" value={p.id} />
              <input type="hidden" name="resultado" value="liquidado" />
              <button
                type="submit"
                className="cursor-pointer rounded-lg border border-green-300 px-3 py-1.5 text-sm text-green-800 hover:bg-green-50"
              >
                Liquidó
              </button>
            </form>
            {p.notificado_el && (
              <details>
                <summary className="cursor-pointer list-none rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-800 hover:bg-red-50">
                  Dar de baja
                </summary>
                <form action={cerrarMora} className="mt-2 flex w-full max-w-sm flex-col gap-2">
                  <input type="hidden" name="proceso" value={p.id} />
                  <input type="hidden" name="resultado" value="baja" />
                  <textarea
                    name="nota"
                    required
                    rows={2}
                    maxLength={500}
                    placeholder="Acuerdo del Consejo: fecha y número de acta, anotación en el Libro de Registro"
                    className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                  <button type="submit" className="cursor-pointer self-start rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white">
                    Confirmar baja
                  </button>
                  <p className="text-xs text-muted-foreground">La empresa deja de generar cuota mensual y queda en estatus «Baja».</p>
                </form>
              </details>
            )}
          </div>
          {p.vencido <= 0 && <p className="mt-2 text-xs text-green-800">Ya no tiene nada vencido: el cron lo cierra solo mañana.</p>}
        </Paso>
      </ol>
    </li>
  );
}
