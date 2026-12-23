/** Recuadro con un total. */
export function Cifra({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="rounded-xl border border-border bg-background px-4 py-3">
      <p className="text-xl font-semibold text-foreground tabular-nums">{valor.toLocaleString("es-MX")}</p>
      <p className="text-xs text-muted-foreground">{texto}</p>
    </div>
  );
}
