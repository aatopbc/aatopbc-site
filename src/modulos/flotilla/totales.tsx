import { LISTA_TIPOS, TIPOS_UNIDAD } from "./datos";
import type { TotalesFlotilla } from "./publico";

const numero = (n: number) => n.toLocaleString("es-MX");

/** Sección del inicio: la flotilla de todos los socios en conjunto. */
export function FlotillaEnConjunto({ totales }: { totales: TotalesFlotilla | null }) {
  if (!totales) return null;
  const cifras = [
    { valor: totales.unidades, texto: "unidades" },
    { valor: totales.asientos, texto: "asientos" },
    { valor: totales.cruzan, texto: "cruzan a Estados Unidos" },
  ].filter((c) => c.valor > 0);
  const tipos = LISTA_TIPOS.filter((t) => totales.tipos[t]);

  return (
    <section id="flotilla" className="scroll-mt-20 py-section">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="font-heading text-fluid-2xl text-foreground">Nuestra flotilla en conjunto</h2>
        <p className="mt-2 max-w-2xl text-fluid-base text-muted-foreground">
          Las unidades que suman nuestros socios, desde un sedán hasta un autobús.
        </p>

        <dl className="mt-10 grid gap-8 sm:grid-cols-3">
          {cifras.map((c) => (
            <div key={c.texto} className="flex flex-col-reverse border-l-2 border-accent pl-5">
              <dt className="text-fluid-base text-muted-foreground">{c.texto}</dt>
              <dd className="font-heading text-fluid-2xl text-foreground">{numero(c.valor)}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tipos.map((t) => (
            <li key={t} className="rounded-xl border border-border bg-background p-4">
              <p className="text-lg font-semibold text-foreground tabular-nums">{numero(totales.tipos[t]!)}</p>
              <p className="text-sm text-foreground">{t === "otro" ? "Otras unidades" : TIPOS_UNIDAD[t].nombre}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{TIPOS_UNIDAD[t].ejemplos}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
