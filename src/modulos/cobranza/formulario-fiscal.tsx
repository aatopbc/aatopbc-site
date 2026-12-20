"use client";

import { useActionState } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";

import { claseEntrada, Campo } from "@/modulos/panel/campos";

import { guardarDatosFiscales, type Resultado } from "./acciones";
import { REGIMENES, USOS_CFDI, type DatosFiscales } from "./datos";

export function FormularioFiscal({ inicial, correoSugerido }: { inicial: DatosFiscales | null; correoSugerido: string }) {
  const [estado, enviar, enviando] = useActionState<Resultado | null, FormData>(guardarDatosFiscales, null);
  const error = (campo: string) => estado?.errores?.[campo];
  // React limpia el formulario tras cada envío: se rellena con lo enviado o lo guardado.
  const valor = (campo: keyof DatosFiscales) => estado?.valores?.[campo] ?? inicial?.[campo];

  return (
    <form action={enviar} className="space-y-4 rounded-xl border border-border bg-background p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="RFC" error={error("rfc")}>
          <input
            name="rfc"
            required
            maxLength={13}
            autoCapitalize="characters"
            defaultValue={valor("rfc")}
            aria-invalid={!!error("rfc")}
            className={`${claseEntrada} uppercase`}
          />
        </Campo>
        <Campo etiqueta="Código postal fiscal" error={error("cp")}>
          <input
            name="cp"
            required
            inputMode="numeric"
            maxLength={5}
            defaultValue={valor("cp")}
            aria-invalid={!!error("cp")}
            className={claseEntrada}
          />
        </Campo>
      </div>
      <Campo
        etiqueta="Razón social"
        ayuda="Tal como aparece en tu Constancia de Situación Fiscal, sin «S.A. de C.V.» ni otro régimen societario."
        error={error("razon_social")}
      >
        <input
          name="razon_social"
          required
          maxLength={250}
          defaultValue={valor("razon_social")}
          aria-invalid={!!error("razon_social")}
          className={`${claseEntrada} uppercase`}
        />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Régimen fiscal" error={error("regimen")}>
          <select
            name="regimen"
            required
            defaultValue={valor("regimen") ?? ""}
            aria-invalid={!!error("regimen")}
            className={claseEntrada}
          >
            <option value="" disabled>
              Elige tu régimen
            </option>
            {Object.entries(REGIMENES).map(([valor, titulo]) => (
              <option key={valor} value={valor}>
                {titulo}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Uso del CFDI" error={error("uso_cfdi")}>
          <select
            name="uso_cfdi"
            required
            defaultValue={valor("uso_cfdi") ?? "G03"}
            aria-invalid={!!error("uso_cfdi")}
            className={claseEntrada}
          >
            {Object.entries(USOS_CFDI).map(([valor, titulo]) => (
              <option key={valor} value={valor}>
                {titulo}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo etiqueta="Correo para recibir facturas" error={error("email_facturas")}>
        <input
          name="email_facturas"
          type="email"
          required
          maxLength={254}
          defaultValue={valor("email_facturas") ?? correoSugerido}
          aria-invalid={!!error("email_facturas")}
          className={claseEntrada}
        />
      </Campo>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="submit"
          disabled={enviando}
          className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
        >
          {enviando ? "Guardando…" : "Guardar datos fiscales"}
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
