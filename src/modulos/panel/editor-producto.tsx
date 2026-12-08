"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon } from "lucide-react";

import type { FilaProducto } from "@/compartido/supabase/mapeo";

import { BarraGuardar, Campo, Seccion, claseEntrada } from "./campos";
import { guardarProducto, type ResultadoProducto } from "./guardar-productos";

type Texto = "nombre" | "descripcion" | "capacidad" | "cobertura" | "duracion" | "precio" | "incluye";

function camposDe(p: FilaProducto | null) {
  return {
    nombre: p?.nombre ?? "",
    descripcion: p?.descripcion ?? "",
    capacidad: p?.capacidad ?? "",
    cobertura: p?.cobertura ?? "",
    duracion: p?.duracion ?? "",
    precio: p?.precio ?? "",
    incluye: p?.incluye ?? "",
    categorias: p?.categorias ?? [],
  };
}

export function EditorProducto({
  producto,
  categorias,
}: {
  producto: FilaProducto | null;
  categorias: string[];
}) {
  const router = useRouter();
  const [campos, setCampos] = useState(() => camposDe(producto));
  const [imagen, setImagen] = useState(producto?.imagen ?? null);
  const [foto, setFoto] = useState<{ archivo: File; vista: string } | null>(null);
  const entradaFoto = useRef<HTMLInputElement>(null);
  const [resultado, setResultado] = useState<ResultadoProducto | null>(null);
  const [guardando, iniciar] = useTransition();
  const errores = resultado?.estado === "error" ? resultado.errores ?? {} : {};

  function elegirFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (foto) URL.revokeObjectURL(foto.vista);
    setFoto(archivo ? { archivo, vista: URL.createObjectURL(archivo) } : null);
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData();
    if (producto) datos.set("id", producto.id);
    datos.set(
      "datos",
      JSON.stringify({ ...campos, categorias: categorias.filter((c) => campos.categorias.includes(c)) }),
    );
    if (foto) datos.set("foto", foto.archivo);

    iniciar(async () => {
      const r = await guardarProducto(datos);
      setResultado(r);
      if (r.estado === "guardado" && r.producto) {
        if (!producto) {
          // Producto nuevo: de vuelta a la lista, donde ya aparece.
          router.push("/panel/productos?guardado=1");
          return;
        }
        setCampos(camposDe(r.producto));
        setImagen(r.producto.imagen);
        if (foto) URL.revokeObjectURL(foto.vista);
        setFoto(null);
        if (entradaFoto.current) entradaFoto.current.value = "";
      }
    });
  }

  const texto = (k: Texto, etiqueta: string, ayuda?: string, varias = false) => (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={errores[k]}>
      {varias ? (
        <textarea
          className={`${claseEntrada} min-h-32`}
          value={campos[k]}
          onChange={(e) => setCampos((v) => ({ ...v, [k]: e.target.value }))}
          aria-invalid={Boolean(errores[k])}
        />
      ) : (
        <input
          className={claseEntrada}
          value={campos[k]}
          onChange={(e) => setCampos((v) => ({ ...v, [k]: e.target.value }))}
          aria-invalid={Boolean(errores[k])}
        />
      )}
    </Campo>
  );

  const vista = foto?.vista ?? imagen;

  return (
    <form onSubmit={enviar} className="space-y-6" noValidate>
      <Seccion titulo="Foto" descripcion="JPG, PNG o WebP de hasta 4 MB. De preferencia horizontal (por ejemplo 1600 × 1000).">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex aspect-[16/10] w-64 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
            {vista ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vista} alt="Foto del producto" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="text-muted-foreground" />
            )}
          </div>
          <div>
            <input
              ref={entradaFoto}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={elegirFoto}
              className="text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary"
            />
            {foto && <p className="mt-2 text-xs text-muted-foreground">Vista previa: se publica al guardar.</p>}
            {errores.foto && <p role="alert" className="mt-2 text-xs text-red-700">{errores.foto}</p>}
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Información">
        {texto("nombre", "Nombre del producto o experiencia")}
        {texto("descripcion", "Descripción", "Puedes separar en párrafos con un renglón en blanco.", true)}
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("duracion", "Duración (opcional)", "Por ejemplo: 3 días / 2 noches")}
          {texto("capacidad", "Capacidad (opcional)", "Por ejemplo: 1-17 pax")}
          {texto("cobertura", "Cobertura (opcional)", "Ciudades o zonas")}
          {texto("precio", "Precio (opcional)", "Por ejemplo: Desde $1,500 MXN por persona")}
        </div>
        {texto("incluye", "Qué incluye (opcional)", undefined, true)}
      </Seccion>

      <Seccion titulo="Categorías" descripcion="El producto aparece en el catálogo y en la página de cada categoría que elijas.">
        <div className="grid gap-2 sm:grid-cols-2">
          {categorias.map((c) => (
            <label key={c} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-primary/40">
              <input
                type="checkbox"
                checked={campos.categorias.includes(c)}
                onChange={() =>
                  setCampos((v) => ({
                    ...v,
                    categorias: v.categorias.includes(c) ? v.categorias.filter((x) => x !== c) : [...v.categorias, c],
                  }))
                }
                className="h-4 w-4 accent-[var(--primary)]"
              />
              {c}
            </label>
          ))}
        </div>
        {errores.categorias && <p role="alert" className="text-xs text-red-700">{errores.categorias}</p>}
      </Seccion>

      <BarraGuardar guardando={guardando} resultado={resultado} />
    </form>
  );
}
