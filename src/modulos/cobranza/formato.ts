const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const pesos = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export const dinero = (n: number | string) => pesos.format(Number(n));

/** "2027-01-10" → "10 de enero de 2027". Las fechas de Postgres no llevan hora. */
export function fecha(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES[m - 1].slice(0, 3)} ${a}`;
}

export function concepto(c: { concepto: "inscripcion" | "mensualidad"; periodo: string }): string {
  if (c.concepto === "inscripcion") return "Cuota de inscripción";
  const [a, m] = c.periodo.split("-").map(Number);
  return `Cuota de ${MESES[m - 1]} ${a}`;
}

/** Días entre dos fechas "AAAA-MM-DD" (b − a). */
export function diasEntre(a: string, b: string): number {
  return Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86_400_000);
}
