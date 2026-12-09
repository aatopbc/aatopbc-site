// Clases compartidas de la Bolsa: letreros verdes de carretera federal,
// amarillo de señal preventiva y objetivos táctiles de 44 px.

export const boton =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border-2 px-4 py-2 font-bold no-underline transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#f5c400] disabled:cursor-not-allowed disabled:opacity-60";

export const botonVerde = `${boton} border-transparent bg-[#0a6440] text-white hover:bg-[#08502f]`;
export const botonAmarillo = `${boton} border-transparent bg-[#f5c400] text-[#1b1a00] hover:brightness-105`;
/** Botón con borde sobre la banda verde. */
export const botonClaro = `${boton} border-white/40 bg-transparent text-white hover:border-white`;
export const botonBorde =`${boton} border-[#d5ddd7] bg-transparent text-[#14201a] hover:border-[#0a6440]`;

export const entrada =
  "min-h-11 w-full rounded-[10px] border-2 border-[#d5ddd7] bg-white px-3 py-2 text-base text-[#14201a] outline-none focus-visible:border-[#0a6440] focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-[#f5c400] aria-[invalid=true]:border-red-600";

export const etiqueta = "grid gap-1 text-sm font-semibold text-[#5b6b62]";
