type Valor = string | number | null | undefined;

const celda = (v: Valor) => {
  const t = v == null ? "" : String(v);
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** CSV con BOM para que Excel abra bien los acentos. */
export function aCsv(filas: Valor[][], archivo: string): Response {
  const cuerpo = "\uFEFF" + filas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";
  return new Response(cuerpo, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${archivo}"`,
      "cache-control": "no-store",
    },
  });
}
