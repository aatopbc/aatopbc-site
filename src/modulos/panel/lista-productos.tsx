import Link from "next/link";
import { ArrowDown, ArrowUp, ImageIcon, Pencil, Trash2 } from "lucide-react";

import type { FilaProducto } from "@/compartido/supabase/mapeo";

import { BotonQuitar } from "./boton-quitar";
import { moverProducto, quitarProducto } from "./guardar-productos";

const botonIcono =
  "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-30";

export function ListaProductos({ productos }: { productos: FilaProducto[] }) {
  if (productos.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
        Todavía no tienes productos. Agrega el primero.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {productos.map((p, i) => (
        <li key={p.id} className="flex items-center gap-4 rounded-xl border border-border bg-background p-3">
          <div className="flex h-16 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
            {p.imagen ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.imagen} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon size={18} className="text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <Link href={`/panel/productos/${p.id}`} className="block truncate text-sm font-semibold text-foreground hover:text-primary">
              {p.nombre}
            </Link>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.categorias.join(" · ")}</p>
          </div>
          <div className="flex items-center gap-1 [&:has([data-preguntando])>:not(:last-child)]:hidden">
            <form action={moverProducto}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="paso" value="arriba" />
              <button className={botonIcono} disabled={i === 0} aria-label={`Subir ${p.nombre}`}>
                <ArrowUp size={15} />
              </button>
            </form>
            <form action={moverProducto}>
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="paso" value="abajo" />
              <button className={botonIcono} disabled={i === productos.length - 1} aria-label={`Bajar ${p.nombre}`}>
                <ArrowDown size={15} />
              </button>
            </form>
            <Link href={`/panel/productos/${p.id}`} className={botonIcono} aria-label={`Editar ${p.nombre}`}>
              <Pencil size={15} />
            </Link>
            <form action={quitarProducto}>
              <input type="hidden" name="id" value={p.id} />
              <BotonQuitar nombre={p.nombre} className={`${botonIcono} hover:text-red-700`}>
                <Trash2 size={15} />
              </BotonQuitar>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
