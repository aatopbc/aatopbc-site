// Censo de flotilla en CSV: una fila por unidad. Solo para la AATOPBC; la base
// además solo le entrega las unidades de todas a un administrador.
import { aCsv, hoyEnTijuana } from "@/modulos/cobranza";
import { cargarCenso, TIPOS_UNIDAD } from "@/modulos/flotilla";
import { obtenerSesion } from "@/modulos/panel";

const siNo = (v: boolean) => (v ? "Sí" : "No");
/** Lo escribe la empresa: con apóstrofo Excel no lo toma como fórmula. */
const textoSeguro = (t: string) => (/^[=+\-@]/.test(t) ? `'${t}` : t);

export async function GET() {
  const sesion = await obtenerSesion();
  if (!sesion?.esAdmin) return new Response("Solo para la AATOPBC.", { status: 403 });

  const filas = (await cargarCenso()).flatMap((e) =>
    e.unidades.map((u) => [
      e.nombre,
      TIPOS_UNIDAD[u.tipo].nombre,
      textoSeguro(u.otroTipo),
      u.capacidad,
      siNo(u.placas.includes("americanas")),
      siNo(u.placas.includes("estatales")),
      siNo(u.placas.includes("federales")),
      siNo(u.cruza),
    ]),
  );
  return aCsv(
    [
      ["Empresa", "Tipo", "Cuál (si es Otro)", "Pasajeros", "Placas americanas", "Placas estatales", "Placas federales", "Cruza a EE. UU."],
      ...filas,
    ],
    `flotilla-aatopbc-${hoyEnTijuana()}.csv`,
  );
}
