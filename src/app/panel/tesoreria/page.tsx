import Link from "next/link";
import { FileBarChart, Gavel, Plus } from "lucide-react";

import { cargarTablero, TableroTesoreria } from "@/modulos/cobranza";
import { EncabezadoSeccion, requerirTesoreria } from "@/modulos/panel";

export default async function TesoreriaPage() {
  await requerirTesoreria();
  const filas = await cargarTablero();

  return (
    <div>
      <EncabezadoSeccion
        titulo="Tesorería"
        empresa={null}
        descripcion="Estado de cuenta de cada empresa socia. Toca una para ver su detalle, registrar pagos o agregar cargos."
      />
      <div className="mb-6 flex flex-wrap gap-2">
        <Link
          href="/panel/tesoreria/pago-manual"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus size={15} /> Registrar pago
        </Link>
        <Link
          href="/panel/tesoreria/mora"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
        >
          <Gavel size={15} /> Mora (Art. 20)
        </Link>
        <Link
          href="/panel/tesoreria/reportes"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
        >
          <FileBarChart size={15} /> Reportes
        </Link>
      </div>
      <TableroTesoreria filas={filas} />
    </div>
  );
}
