import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { CIUDADES, FormularioEmpresaNueva, requerirAdmin } from "@/modulos/panel";

export default async function EmpresaNuevaPage() {
  await requerirAdmin();
  return (
    <div>
      <Link href="/panel/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Empresas
      </Link>
      <h1 className="mt-3 mb-6 font-heading text-fluid-2xl text-foreground">Agregar empresa</h1>
      <FormularioEmpresaNueva ciudades={CIUDADES} />
    </div>
  );
}
