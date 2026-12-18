import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { cargarCobranzaEmpresa, hoyEnTijuana, VistaTesoreriaEmpresa } from "@/modulos/cobranza";
import { requerirTesoreria } from "@/modulos/panel";

export default async function TesoreriaEmpresaPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirTesoreria();
  const { id } = await params;
  const datos = await cargarCobranzaEmpresa(id);
  if (!datos) notFound();

  return (
    <div>
      <Link href="/panel/tesoreria" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Tesorería
      </Link>
      <h1 className="mt-3 mb-6 font-heading text-fluid-2xl text-foreground">{datos.empresa.nombre}</h1>
      <VistaTesoreriaEmpresa datos={datos} hoy={hoyEnTijuana()} />
    </div>
  );
}
