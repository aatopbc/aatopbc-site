import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, UserPlus, X } from "lucide-react";

import {
  administrarEmpresa,
  agregarColaborador,
  cargarEmpresaAdmin,
  cargarHistorial,
  guardarAcceso,
  guardarEmpresaAdmin,
  ListaHistorial,
  MensajeAdmin,
  quitarColaborador,
  requerirAdmin,
} from "@/modulos/panel";

/** Igual que el límite de la base (limite_colaboradores). */
const MAX_COLABORADORES = 3;

const fecha = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short", timeZone: "America/Tijuana" });

const tarjeta = "rounded-xl border border-border bg-background p-5";
const campo =
  "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none";
const boton =
  "cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90";

export default async function EmpresaAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requerirAdmin();
  const { id } = await params;
  const { ok, error } = await searchParams;
  const empresa = await cargarEmpresaAdmin(id);
  if (!empresa) notFound();
  const cambios = await cargarHistorial(empresa.id, 20);
  const ruta = `/panel/admin/empresas/${empresa.id}`;

  return (
    <div>
      <Link href="/panel/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft size={14} /> Empresas
      </Link>
      <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">{empresa.nombre}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        {empresa.activo ? (
          <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-900">Visible en el sitio</span>
        ) : (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Oculta en el sitio</span>
        )}
        {empresa.activo && (
          <Link
            href={`/socios/${empresa.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            Ver su página <ExternalLink size={13} />
          </Link>
        )}
      </div>

      <div className="mt-6">
        <MensajeAdmin ok={ok} error={error} />
      </div>

      <div className="space-y-4">
        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Su información</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Entra a su panel para editar contacto, logo, ficha y productos como si fueras la empresa. Cada cambio
            queda en el historial con tu correo.
          </p>
          <form action={administrarEmpresa} className="mt-4">
            <input type="hidden" name="id" value={empresa.id} />
            <button type="submit" className={`${boton} inline-flex items-center gap-1.5`}>
              <Pencil size={14} /> Editar su información
            </button>
          </form>
        </section>

        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Correo de acceso</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Con este correo la empresa pide su enlace en aatopbc.com/panel. Al cambiarlo, el correo anterior deja de
            entrar al momento.
          </p>
          <form action={guardarAcceso} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="empresa_id" value={empresa.id} />
            <label className="min-w-64 flex-1 text-sm font-medium text-foreground">
              Correo
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                defaultValue={empresa.acceso ?? ""}
                className={campo}
              />
            </label>
            <button type="submit" className={boton}>
              Guardar correo
            </button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            {empresa.ultimoIngreso
              ? `Última entrada al panel: ${fecha.format(new Date(empresa.ultimoIngreso))}.`
              : "Todavía no ha entrado al panel."}
          </p>
        </section>

        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Colaboradores</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hasta {MAX_COLABORADORES} correos extra de la misma empresa. Entran con su propio enlace y pueden editar
            contacto, ficha y productos, y usar la Bolsa y el Observatorio. No ven el estado de cuenta ni los datos
            fiscales.
          </p>
          {empresa.colaboradores.length > 0 && (
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
              {empresa.colaboradores.map((c) => (
                <li key={c.email} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                  <span>
                    <span className="block text-sm font-medium text-foreground">{c.email}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.ultimoIngreso
                        ? `Última entrada: ${fecha.format(new Date(c.ultimoIngreso))}.`
                        : "Todavía no ha entrado al panel."}
                    </span>
                  </span>
                  <form action={quitarColaborador}>
                    <input type="hidden" name="empresa_id" value={empresa.id} />
                    <input type="hidden" name="email" value={c.email} />
                    <button
                      type="submit"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm text-foreground hover:border-red-400 hover:text-red-700"
                    >
                      <X size={14} /> Quitar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {empresa.colaboradores.length < MAX_COLABORADORES ? (
            <form action={agregarColaborador} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="empresa_id" value={empresa.id} />
              <label className="min-w-64 flex-1 text-sm font-medium text-foreground">
                Correo del colaborador
                <input name="email" type="email" required maxLength={254} className={campo} />
              </label>
              <button type="submit" className={`${boton} inline-flex items-center gap-1.5`}>
                <UserPlus size={14} /> Agregar colaborador
              </button>
            </form>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">
              Ya tiene {MAX_COLABORADORES} colaboradores. Quita uno para agregar otro.
            </p>
          )}
        </section>

        <section className={tarjeta}>
          <h2 className="text-base font-semibold text-foreground">Nombre y visibilidad</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Una empresa oculta no aparece en el directorio, el catálogo ni las categorías, pero puede seguir entrando
            al panel. La dirección de su página no cambia: /socios/{empresa.slug}.
          </p>
          <form action={guardarEmpresaAdmin} className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
            <input type="hidden" name="id" value={empresa.id} />
            <label className="text-sm font-medium text-foreground">
              Nombre
              <input name="nombre" required maxLength={80} defaultValue={empresa.nombre} className={campo} />
            </label>
            <label className="text-sm font-medium text-foreground">
              En el sitio
              <select name="activo" defaultValue={String(empresa.activo)} className={campo}>
                <option value="true">Visible</option>
                <option value="false">Oculta</option>
              </select>
            </label>
            <button type="submit" className={boton}>
              Guardar
            </button>
          </form>
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">Últimos cambios</h2>
            <Link href={`/panel/admin/historial?empresa=${empresa.id}`} className="text-sm text-primary hover:underline">
              Ver todo su historial
            </Link>
          </div>
          <ListaHistorial cambios={cambios} volver={ruta} mostrarEmpresa={false} />
        </section>
      </div>
    </div>
  );
}
