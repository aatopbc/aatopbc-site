import { Check, X } from "lucide-react";

import { rechazarPago, validarPago } from "./acciones-tesoreria";

/** Botones para validar o rechazar (con motivo) un comprobante en revisión. */
export function RevisionPago({ pagoId, empresaId }: { pagoId: string; empresaId: string }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <form action={validarPago}>
        <input type="hidden" name="pago" value={pagoId} />
        <input type="hidden" name="empresa" value={empresaId} />
        <button
          type="submit"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-green-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-800"
        >
          <Check size={15} /> Validar
        </button>
      </form>
      <details className="group">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-foreground hover:border-red-300 hover:text-red-800">
          <X size={15} /> Rechazar
        </summary>
        <form action={rechazarPago} className="mt-2 flex w-full max-w-sm flex-col gap-2">
          <input type="hidden" name="pago" value={pagoId} />
          <input type="hidden" name="empresa" value={empresaId} />
          <textarea
            name="motivo"
            required
            maxLength={300}
            rows={2}
            placeholder="Motivo (lo ve el socio): monto no coincide, ilegible…"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="cursor-pointer self-start rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-800"
          >
            Rechazar comprobante
          </button>
        </form>
      </details>
    </div>
  );
}
