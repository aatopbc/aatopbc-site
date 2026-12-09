import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cargarEmpresasAdmin, cargarHistorial, ListaHistorial, MensajeAdmin, requerirAdmin } from "@/modulos/panel";

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ empresa?: string; ok?: string; error?: string }>;
}) {
  await requerirAdmin();
  const { empresa: filtro, ok, error } = await searchParams;
  const empresas = await cargarEmpresasAdmin();
  const elegida = empresas.find((e) => e.id === filtro);
  const cambios = await cargarHistorial(elegida?.id, 100);
  const volver = elegida ? `/panel/admin/historial?empresa=${elegida.id}` : "/panel/admin/historial";

  return (
    <div>
      <Link href="/panel/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Empresas
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">Historial de cambios</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Cada cambio guardado en el panel, el más reciente primero. «Deshacer» regresa solo lo que cambió ese guardado.
      </p>

      <form method="get" className="mt-6 mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="empresa" className="text-sm text-muted-foreground">
          Empresa
        </label>
        <select
          id="empresa"
          name="empresa"
          defaultValue={elegida?.id ?? ""}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
        >
          <option value="">Todas</option>
          {empresas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="cursor-pointer rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/50"
        >
          Filtrar
        </button>
      </form>

      <MensajeAdmin ok={ok} error={error} />
      <ListaHistorial cambios={cambios} volver={volver} mostrarEmpresa={!elegida} />
      {cambios.length === 100 && (
        <p className="mt-4 text-center text-xs text-muted-foreground">Se muestran los últimos 100 cambios.</p>
      )}
    </div>
  );
}
