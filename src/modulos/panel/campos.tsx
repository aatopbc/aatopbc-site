"use client";

// Piezas de formulario que comparten los editores del panel.

import { useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Trash2, TriangleAlert } from "lucide-react";

export const claseEntrada =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-red-500";

export function Campo({
  etiqueta,
  ayuda,
  error,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-foreground">{etiqueta}</span>
      {ayuda && <span className="mt-0.5 block text-xs text-muted-foreground">{ayuda}</span>}
      <span className="mt-1.5 block">{children}</span>
      {error && <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  );
}

export function Seccion({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-background p-5 sm:p-6">
      <h2 className="text-base font-semibold text-foreground">{titulo}</h2>
      {descripcion && <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

/** Lista editable con llave estable para React. */
export function useLista<T>(inicial: T[]) {
  const [items, setItems] = useState(() => inicial.map((valor) => ({ llave: crypto.randomUUID(), valor })));
  return {
    items,
    reiniciar: (nuevos: T[]) => setItems(nuevos.map((valor) => ({ llave: crypto.randomUUID(), valor }))),
    agregar: (valor: T) => setItems((l) => [...l, { llave: crypto.randomUUID(), valor }]),
    quitar: (i: number) => setItems((l) => l.filter((_, j) => j !== i)),
    cambiar: (i: number, parcial: Partial<T>) =>
      setItems((l) => l.map((it, j) => (j === i ? { ...it, valor: { ...it.valor, ...parcial } } : it))),
    reemplazar: (i: number, valor: T) =>
      setItems((l) => l.map((it, j) => (j === i ? { ...it, valor } : it))),
    mover: (i: number, paso: -1 | 1) =>
      setItems((l) => {
        const j = i + paso;
        if (j < 0 || j >= l.length) return l;
        const copia = [...l];
        [copia[i], copia[j]] = [copia[j], copia[i]];
        return copia;
      }),
    valores: () => items.map((it) => it.valor),
  };
}

export function ControlesFila({
  indice,
  total,
  onMover,
  onQuitar,
  quitar = "Quitar",
}: {
  indice: number;
  total: number;
  onMover: (paso: -1 | 1) => void;
  onQuitar: () => void;
  quitar?: string;
}) {
  const boton =
    "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-30";
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={boton} onClick={() => onMover(-1)} disabled={indice === 0} aria-label="Subir">
        <ArrowUp size={15} />
      </button>
      <button type="button" className={boton} onClick={() => onMover(1)} disabled={indice === total - 1} aria-label="Bajar">
        <ArrowDown size={15} />
      </button>
      <button type="button" className={`${boton} hover:text-red-700`} onClick={onQuitar} aria-label={quitar}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function BotonAgregar({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-foreground hover:border-primary/50 hover:text-primary"
    >
      <Plus size={15} /> {children}
    </button>
  );
}

export function BarraGuardar({
  guardando,
  resultado,
}: {
  guardando: boolean;
  resultado: { estado: "guardado" | "error"; mensaje: string } | null;
}) {
  return (
    <div className="sticky bottom-4 z-10 mt-8 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background/95 px-5 py-3 shadow-lg backdrop-blur">
      <button
        type="submit"
        disabled={guardando}
        className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
      >
        {guardando ? "Guardando…" : "Guardar y publicar"}
      </button>
      {resultado && !guardando && (
        <p
          role="status"
          className={`inline-flex items-center gap-1.5 text-sm ${resultado.estado === "guardado" ? "text-green-800" : "text-red-700"}`}
        >
          {resultado.estado === "guardado" ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
          {resultado.mensaje}
        </p>
      )}
    </div>
  );
}
