"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";

import { claseEntrada, Campo } from "@/modulos/panel/campos";

import type { Resultado } from "./acciones";
import { registrarCargoManual, registrarPagoManual } from "./acciones-tesoreria";
import { METODOS } from "./datos";

function Aviso({ estado, enviando }: { estado: Resultado | null; enviando: boolean }) {
  if (!estado || enviando) return null;
  return (
    <p role="status" className={`inline-flex items-center gap-1.5 text-sm ${estado.ok ? "text-green-800" : "text-red-700"}`}>
      {estado.ok ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
      {estado.mensaje}
    </p>
  );
}

const boton =
  "cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-60";

/** Pago recibido por la Tesorería (ventanilla, transferencia sin comprobante en el panel…). */
export function FormularioPagoManual({
  hoy,
  empresaId,
  empresas,
}: {
  hoy: string;
  /** Fija la empresa (ficha de la empresa). */
  empresaId?: string;
  /** Para elegirla de una lista (/panel/tesoreria/pago-manual). */
  empresas?: { id: string; nombre: string }[];
}) {
  const [estado, enviar, enviando] = useActionState<Resultado | null, FormData>(registrarPagoManual, null);
  const formulario = useRef<HTMLFormElement>(null);
  const error = (c: string) => estado?.errores?.[c];
  useEffect(() => {
    if (estado?.ok) formulario.current?.reset();
  }, [estado]);

  return (
    <form ref={formulario} action={enviar} className="space-y-4">
      {empresaId ? (
        <input type="hidden" name="empresa" value={empresaId} />
      ) : (
        <Campo etiqueta="Empresa" error={error("empresa")}>
          <select name="empresa" required defaultValue="" className={claseEntrada}>
            <option value="" disabled>
              Elige la empresa
            </option>
            {empresas?.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Monto" error={error("monto")}>
          <input name="monto" type="number" inputMode="decimal" min="0.01" step="0.01" required className={claseEntrada} />
        </Campo>
        <Campo etiqueta="Fecha del pago" error={error("fecha_pago")}>
          <input name="fecha_pago" type="date" required max={hoy} defaultValue={hoy} className={claseEntrada} />
        </Campo>
        <Campo etiqueta="Método" error={error("metodo")}>
          <select name="metodo" required defaultValue="transferencia" className={claseEntrada}>
            {Object.entries(METODOS).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Referencia o folio (opcional)" error={error("referencia")}>
          <input name="referencia" maxLength={80} className={claseEntrada} />
        </Campo>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={enviando} className={boton}>
          {enviando ? "Registrando…" : "Registrar pago"}
        </button>
        <Aviso estado={estado} enviando={enviando} />
      </div>
    </form>
  );
}

/** Cargo agregado a mano: adeudos de antes del sistema o correcciones. */
export function FormularioCargoManual({ empresaId, cuota }: { empresaId: string; cuota: number }) {
  const [estado, enviar, enviando] = useActionState<Resultado | null, FormData>(registrarCargoManual, null);
  const formulario = useRef<HTMLFormElement>(null);
  const error = (c: string) => estado?.errores?.[c];
  useEffect(() => {
    if (estado?.ok) formulario.current?.reset();
  }, [estado]);

  return (
    <form ref={formulario} action={enviar} className="space-y-4">
      <input type="hidden" name="empresa" value={empresaId} />
      <input type="hidden" name="concepto" value="mensualidad" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Mes de la cuota" ayuda="Vence el día de vencimiento de ese mes." error={error("periodo")}>
          <input name="periodo" type="month" required className={claseEntrada} />
        </Campo>
        <Campo etiqueta="Monto" error={error("monto")}>
          <input
            name="monto"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            required
            defaultValue={cuota.toFixed(2)}
            className={claseEntrada}
          />
        </Campo>
      </div>
      <Campo etiqueta="Nota (opcional)" ayuda="La ve el socio en su estado de cuenta." error={error("nota")}>
        <input name="nota" maxLength={200} placeholder="Adeudo anterior al sistema" className={claseEntrada} />
      </Campo>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={enviando} className={boton}>
          {enviando ? "Agregando…" : "Agregar cargo"}
        </button>
        <Aviso estado={estado} enviando={enviando} />
      </div>
    </form>
  );
}
