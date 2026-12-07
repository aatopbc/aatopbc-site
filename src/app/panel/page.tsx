import Link from "next/link";
import { ExternalLink, LogOut, Package, Phone, FileText, ShieldCheck } from "lucide-react";

import { requerirSesion, salir } from "@/modulos/panel";

const proximamente = [
  { icono: Phone, titulo: "Contacto y logo", texto: "Teléfono, WhatsApp, redes, equipo y logo." },
  { icono: FileText, titulo: "Ficha", texto: "Descripción, diferenciadores, cobertura y categorías." },
  { icono: Package, titulo: "Productos", texto: "Agregar, cambiar o quitar experiencias y sus fotos." },
];

export default async function PanelPage() {
  const sesion = await requerirSesion();

  return (
    <div>
      <p className="text-sm text-muted-foreground">Entraste como {sesion.email}</p>
      <h1 className="mt-1 font-heading text-fluid-2xl text-foreground">
        {sesion.empresa?.nombre ?? "Administración AATOPBC"}
      </h1>

      <div className="mt-4 flex flex-wrap gap-3">
        {sesion.empresa && (
          <Link
            href={`/socios/${sesion.empresa.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
          >
            Ver mi página en el sitio <ExternalLink size={14} />
          </Link>
        )}
        {sesion.esAdmin && (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
            <ShieldCheck size={14} /> Administrador
          </span>
        )}
      </div>

      {!sesion.empresa && !sesion.esAdmin && (
        <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa. Escribe a info@aatopbc.com.
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-base font-semibold text-foreground">Muy pronto podrás editar</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {proximamente.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="rounded-xl border border-border bg-background p-4">
              <Icono size={18} className="text-primary" />
              <p className="mt-2 text-sm font-semibold text-foreground">{titulo}</p>
              <p className="mt-1 text-xs text-muted-foreground">{texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <form action={salir} className="mt-10">
        <button
          type="submit"
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <LogOut size={14} /> Cerrar sesión
        </button>
      </form>
    </div>
  );
}
