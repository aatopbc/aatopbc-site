import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cargarComprobantesPendientes, ListaComprobantes } from "@/modulos/cobranza";
import { requerirTesoreria } from "@/modulos/panel";

export default async function ComprobantesPage() {
  await requerirTesoreria();
  const pagos = await cargarComprobantesPendientes();

  return (
    <div>
      <Link href="/panel/tesoreria" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Tesorería
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">Comprobantes por revisar</h1>
      <p className="mt-1 mb-8 text-sm text-muted-foreground">
        Revisa que el monto y la fecha coincidan con el banco. Al validar, el pago se aplica a la cuota más antigua de
        la empresa; si lo rechazas, el socio ve el motivo.
      </p>
      <ListaComprobantes pagos={pagos} />
    </div>
  );
}
