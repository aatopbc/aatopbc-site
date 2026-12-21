import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cargarMora, hoyEnTijuana, VistaMora } from "@/modulos/cobranza";
import { requerirTesoreria } from "@/modulos/panel";

export default async function MoraPage() {
  await requerirTesoreria();
  const datos = await cargarMora();

  return (
    <div>
      <Link href="/panel/tesoreria" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Tesorería
      </Link>
      <h1 className="mt-3 mb-6 font-heading text-fluid-2xl text-foreground">Mora (Art. 20)</h1>
      <VistaMora datos={datos} hoy={hoyEnTijuana()} />
    </div>
  );
}
