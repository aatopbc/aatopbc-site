import Link from "next/link";
import { ArrowLeft, ChevronRight, History, Pencil, Plus, ShieldCheck } from "lucide-react";

import { administrarEmpresa, cargarAccesos, cargarEmpresasAdmin, requerirAdmin } from "@/modulos/panel";

const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Tijuana" });

export default async function AdminPage() {
  await requerirAdmin();
  const [empresas, accesos] = await Promise.all([cargarEmpresasAdmin(), cargarAccesos()]);
  const visibles = empresas.filter((e) => e.activo).length;
  const administradores = accesos.filter((a) => a.es_admin);

  return (
    <div>
      <Link href="/panel" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Panel
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">Empresas y accesos</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Edita la información de cualquier socio, cambia su correo de acceso o muéstralo y ocúltalo en el sitio.
      </p>

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {empresas.length} empresas · {visibles} visibles en el sitio
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/panel/admin/historial"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
          >
            <History size={15} /> Historial de cambios
          </Link>
          <Link
            href="/panel/admin/empresas/nueva"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus size={15} /> Agregar empresa
          </Link>
        </div>
      </div>

      <ul className="space-y-2">
        {empresas.map((e) => (
          <li key={e.id} className="flex items-center gap-3 rounded-xl border border-border bg-background p-3 pl-4">
            <Link href={`/panel/admin/empresas/${e.id}`} className="group min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground group-hover:text-primary">
                <span className="truncate">{e.nombre}</span>
                {!e.activo && (
                  <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                    Oculta
                  </span>
                )}
                <ChevronRight size={14} className="shrink-0 text-muted-foreground" />
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {e.acceso ?? "Sin correo de acceso"} ·{" "}
                {e.ultimoIngreso ? `entró el ${fecha.format(new Date(e.ultimoIngreso))}` : "nunca ha entrado"} ·{" "}
                {e.productos} {e.productos === 1 ? "producto" : "productos"}
                {e.colaboradores.length > 0 &&
                  ` · ${e.colaboradores.length} ${e.colaboradores.length === 1 ? "colaborador" : "colaboradores"}`}
              </p>
            </Link>
            <form action={administrarEmpresa}>
              <input type="hidden" name="id" value={e.id} />
              <button
                type="submit"
                aria-label={`Editar la información de ${e.nombre}`}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:border-primary/50 hover:text-primary"
              >
                <Pencil size={13} /> Editar
              </button>
            </form>
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <ShieldCheck size={16} className="text-primary" /> Administradores
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Entran a esta sección. Para agregar o quitar uno, se hace en Supabase (tabla accesos).
        </p>
        <ul className="mt-3 space-y-1 text-sm text-foreground">
          {administradores.map((a) => (
            <li key={a.email}>
              {a.email}{" "}
              <span className="text-xs text-muted-foreground">
                · {a.ultimo_ingreso ? `entró el ${fecha.format(new Date(a.ultimo_ingreso))}` : "nunca ha entrado"}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
