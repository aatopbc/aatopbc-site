"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import type { CuentaBancaria } from "./datos";

/** Cuenta de la asociación para transferir, con botón para copiar cada número. */
export function DatosBancarios({ cuenta }: { cuenta: CuentaBancaria }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      <Dato titulo="Banco" valor={cuenta.banco} />
      <Dato titulo="Titular" valor={cuenta.titular} />
      <Dato titulo="CLABE" valor={cuenta.clabe} copiar />
      {cuenta.cuenta && <Dato titulo="Cuenta" valor={cuenta.cuenta} copiar />}
      {cuenta.rfc && <Dato titulo="RFC" valor={cuenta.rfc} copiar />}
    </dl>
  );
}

function Dato({ titulo, valor, copiar = false }: { titulo: string; valor: string; copiar?: boolean }) {
  const [copiado, setCopiado] = useState(false);

  async function alCopiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el número se puede seleccionar a mano.
    }
  }

  return (
    <div>
      <dt className="text-xs text-muted-foreground">{titulo}</dt>
      <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-foreground">
        <span className="select-all">{valor}</span>
        {copiar && (
          <button
            type="button"
            onClick={alCopiar}
            aria-label={`Copiar ${titulo}`}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-medium text-primary hover:border-primary/50"
          >
            {copiado ? <Check size={12} /> : <Copy size={12} />}
            <span aria-live="polite">{copiado ? "Copiado" : "Copiar"}</span>
          </button>
        )}
      </dd>
    </div>
  );
}
