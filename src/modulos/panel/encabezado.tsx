import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";

import type { EmpresaDelPanel } from "./sesion";

export function EncabezadoSeccion({
  titulo,
  descripcion,
  empresa,
}: {
  titulo: string;
  descripcion: string;
  empresa: EmpresaDelPanel | null;
}) {
  return (
    <div className="mb-8">
      <Link href="/panel" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Panel
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">{titulo}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>
      {empresa && (
        <Link
          href={`/socios/${empresa.slug}`}
          target="_blank"
          className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          Ver mi página <ExternalLink size={13} />
        </Link>
      )}
    </div>
  );
}
