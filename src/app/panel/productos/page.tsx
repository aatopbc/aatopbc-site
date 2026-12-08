import Link from "next/link";
import { Plus } from "lucide-react";

import { cargarProductos, EncabezadoSeccion, ListaProductos, requerirSesion } from "@/modulos/panel";

const mensajes: Record<string, { texto: string; error?: boolean }> = {
  guardado: { texto: "Listo: el producto nuevo ya está publicado." },
  quitado: { texto: "Listo: el producto se quitó del sitio." },
  quitar: { texto: "No se pudo quitar el producto. Inténtalo de nuevo.", error: true },
  mover: { texto: "No se pudo cambiar el orden. Inténtalo de nuevo.", error: true },
};

export default async function ProductosPage({
  searchParams,
}: {
  searchParams: Promise<{ guardado?: string; quitado?: string; error?: string }>;
}) {
  const sesion = await requerirSesion();
  const params = await searchParams;
  const productos = sesion.empresa ? await cargarProductos(sesion.empresa.id) : [];
  const aviso =
    mensajes[params.error ?? ""] ?? (params.guardado ? mensajes.guardado : params.quitado ? mensajes.quitado : null);

  return (
    <div>
      <EncabezadoSeccion
        titulo="Productos"
        empresa={sesion.empresa}
        descripcion="Tus experiencias y servicios en el catálogo. El orden de esta lista es el de tu página."
      />

      {!sesion.empresa ? (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      ) : (
        <>
          {aviso && (
            <p
              role="status"
              className={`mb-4 rounded-lg px-4 py-3 text-sm ${aviso.error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}
            >
              {aviso.texto}
            </p>
          )}
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {productos.length} {productos.length === 1 ? "producto" : "productos"}
            </p>
            <Link
              href="/panel/productos/nuevo"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus size={15} /> Agregar producto
            </Link>
          </div>
          <ListaProductos productos={productos} />
        </>
      )}
    </div>
  );
}
