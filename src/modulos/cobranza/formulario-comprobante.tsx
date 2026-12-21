"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2, TriangleAlert, Upload } from "lucide-react";

import { claseEntrada, Campo } from "@/modulos/panel/campos";

import { subirComprobante, type Resultado } from "./acciones";
import { METODOS } from "./datos";

export function FormularioComprobante({ hoy, montoSugerido }: { hoy: string; montoSugerido: number }) {
  const [estado, enviar, enviando] = useActionState<Resultado | null, FormData>(subirComprobante, null);
  const formulario = useRef<HTMLFormElement>(null);
  const error = (campo: string) => estado?.errores?.[campo];
  // React limpia el formulario tras cada envío: si hubo error, se rellena con lo enviado.
  const previo = (campo: string) => (estado && !estado.ok ? estado.valores?.[campo] : undefined);

  // Al guardar, el formulario queda limpio para otro comprobante.
  useEffect(() => {
    if (estado?.ok) formulario.current?.reset();
  }, [estado]);

  return (
    <form ref={formulario} action={enviar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Monto pagado" error={error("monto")}>
          <input
            name="monto"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            required
            defaultValue={previo("monto") ?? (montoSugerido > 0 ? montoSugerido.toFixed(2) : undefined)}
            aria-invalid={!!error("monto")}
            className={claseEntrada}
          />
        </Campo>
        <Campo etiqueta="Fecha del pago" error={error("fecha_pago")}>
          <input
            name="fecha_pago"
            type="date"
            required
            max={hoy}
            defaultValue={previo("fecha_pago") ?? hoy}
            aria-invalid={!!error("fecha_pago")}
            className={claseEntrada}
          />
        </Campo>
        <Campo etiqueta="Cómo pagaste" error={error("metodo")}>
          <select name="metodo" required defaultValue={previo("metodo") ?? "transferencia"} aria-invalid={!!error("metodo")} className={claseEntrada}>
            {Object.entries(METODOS).map(([valor, titulo]) => (
              <option key={valor} value={valor}>
                {titulo}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Referencia o folio (opcional)" error={error("referencia")}>
          <input name="referencia" maxLength={80} defaultValue={previo("referencia")} aria-invalid={!!error("referencia")} className={claseEntrada} />
        </Campo>
      </div>
      <Campo etiqueta="Comprobante" ayuda="PDF o foto (JPG, PNG o WebP), hasta 4 MB." error={error("comprobante")}>
        <input
          name="comprobante"
          type="file"
          required
          accept="application/pdf,image/jpeg,image/png,image/webp"
          aria-invalid={!!error("comprobante")}
          className="block w-full text-sm text-foreground file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-primary"
        />
      </Campo>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          <Upload size={15} /> {enviando ? "Subiendo…" : "Enviar comprobante"}
        </button>
        {estado && !enviando && (
          <p
            role="status"
            className={`inline-flex items-center gap-1.5 text-sm ${estado.ok ? "text-green-800" : "text-red-700"}`}
          >
            {estado.ok ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
            {estado.mensaje}
          </p>
        )}
      </div>
    </form>
  );
}
