import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cargarEmpresasCobranza, FormularioPagoManual, hoyEnTijuana } from "@/modulos/cobranza";
import { requerirTesoreria } from "@/modulos/panel";

export default async function PagoManualPage() {
  await requerirTesoreria();
  const empresas = await cargarEmpresasCobranza();

  return (
    <div>
      <Link href="/panel/tesoreria" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Tesorería
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">Registrar pago</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Para pagos que llegaron sin comprobante en el panel. Quedan validados y se aplican a la cuota más antigua.
      </p>
      <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
        <FormularioPagoManual hoy={hoyEnTijuana()} empresas={empresas} />
      </section>
    </div>
  );
}
