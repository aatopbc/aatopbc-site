import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { CATEGORIAS, cargarProducto, EditorProducto, requerirSesion } from "@/modulos/panel";

export default async function ProductoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await requerirSesion();
  if (!sesion.empresa) notFound();

  const nuevo = id === "nuevo";
  const producto = nuevo ? null : await cargarProducto(sesion.empresa.id, id);
  if (!nuevo && !producto) notFound();

  return (
    <div>
      <div className="mb-8">
        <Link href="/panel/productos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={14} /> Productos
        </Link>
        <h1 className="mt-3 font-heading text-fluid-2xl text-foreground">
          {producto?.nombre ?? "Producto nuevo"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Al guardar, el producto se publica en el catálogo, en tu página y en sus categorías.
        </p>
      </div>
      {/* key: al cambiar de producto, el formulario empieza de cero. */}
      <EditorProducto key={producto?.id ?? "nuevo"} producto={producto} categorias={CATEGORIAS} />
    </div>
  );
}
