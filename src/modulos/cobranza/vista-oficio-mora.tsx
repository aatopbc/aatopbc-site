import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { BotonImprimir } from "@/modulos/baches/boton-imprimir";

import { concepto, dinero, fecha } from "./formato";
import type { DatosOficioMora } from "./servidor-mora";

/** Oficio de notificación de adeudo (Art. 20), tamaño carta, para firmar. */
export function VistaOficioMora({
  datos,
  hoy,
  presidente,
  tesorera,
}: {
  datos: DatosOficioMora;
  hoy: string;
  presidente: string;
  tesorera: string;
}) {
  const { proceso: p, cargos } = datos;
  const total = cargos.filter((c) => c.vence_el < hoy).reduce((s, c) => s + c.pendiente, 0);
  const limite = p.fecha_limite
    ? `a más tardar el ${fecha(p.fecha_limite)}`
    : `dentro de los ${datos.plazoLiquidar} días naturales siguientes a la recepción de este oficio`;

  return (
    <div>
      <style>{`@page { size: letter; margin: 20mm 22mm; }`}</style>
      <div className="mb-8 print:hidden">
        <Link href="/panel/tesoreria/mora" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={14} /> Mora
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-heading text-fluid-2xl text-foreground">Oficio de notificación</h1>
            <p className="mt-1 text-sm text-muted-foreground">Revisa, imprime o guarda como PDF y recaba las firmas.</p>
          </div>
          <BotonImprimir />
        </div>
      </div>

      <article className="mx-auto max-w-[720px] bg-white p-10 text-[13px] leading-relaxed text-black shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-neutral-300 pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-aatopbc.png" alt="AATOPBC" className="h-14 w-auto" />
          <p className="text-right text-xs">
            Asociación de Anfitriones y Tour Operadores
            <br />
            de Baja California, A.C.
          </p>
        </header>

        <p className="mt-6 text-right">Baja California, a {fecha(p.notificado_el ?? hoy)}</p>
        <p className="mt-1 text-right font-semibold">Asunto: Notificación de adeudo — Estatutos Sociales, Art. 20</p>

        <p className="mt-6 font-semibold uppercase">{p.empresa}</p>
        {datos.contacto && <p>Atención: {datos.contacto}</p>}
        {datos.ciudad && <p>{datos.ciudad}, Baja California</p>}
        <p className="mt-1">P r e s e n t e</p>

        <p className="mt-6 text-justify">
          Por medio del presente, y con fundamento en el artículo 20 de los Estatutos Sociales de la Asociación, le
          notificamos que la Tesorería informó a esta Presidencia que su empresa presenta un adeudo en sus cuotas con más
          de dos meses de atraso, conforme al siguiente detalle:
        </p>

        <table className="mt-4 w-full border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="py-1.5">Concepto</th>
              <th className="py-1.5">Vencimiento</th>
              <th className="py-1.5 text-right">Importe pendiente</th>
            </tr>
          </thead>
          <tbody>
            {cargos
              .filter((c) => c.vence_el < hoy)
              .map((c) => (
                <tr key={`${c.concepto}-${c.periodo}`} className="border-b border-neutral-300">
                  <td className="py-1.5">{concepto(c)}</td>
                  <td className="py-1.5">{fecha(c.vence_el)}</td>
                  <td className="py-1.5 text-right">{dinero(c.pendiente)}</td>
                </tr>
              ))}
            <tr className="font-semibold">
              <td className="py-2" colSpan={2}>
                Total vencido
              </td>
              <td className="py-2 text-right">{dinero(total)}</td>
            </tr>
          </tbody>
        </table>

        <p className="mt-4 text-justify">
          Le solicitamos liquidar el adeudo {limite}. En caso de no hacerlo, el Consejo Directivo podrá acordar su baja
          como asociado, lo cual se anotará en el Libro de Registro de la Asociación. Para su reingreso deberá cubrir el
          adeudo más la cuota de admisión vigente.
        </p>
        <p className="mt-3 text-justify">
          Le recordamos que, conforme al Reglamento Interior, para ejercer su voto y participar en beneficios,
          convocatorias y eventos es necesario estar al corriente en sus cuotas. Si ya realizó el pago, le pedimos subir
          su comprobante en el panel de socios (aatopbc.com/panel) o enviarlo a tesoreria@aatopbc.com.
        </p>

        <p className="mt-6">Atentamente,</p>
        <div className="mt-16 grid grid-cols-2 gap-10 text-center">
          <div>
            <div className="border-t border-black pt-1.5 font-semibold">{presidente}</div>
            <div className="text-xs">Presidente</div>
          </div>
          <div>
            <div className="border-t border-black pt-1.5 font-semibold">{tesorera}</div>
            <div className="text-xs">Tesorera</div>
          </div>
        </div>

        <div className="mt-14 border-t border-dashed border-neutral-400 pt-3 text-xs">
          Recibí original: ______________________________ Nombre y firma · Fecha: ______________
        </div>
      </article>
    </div>
  );
}
