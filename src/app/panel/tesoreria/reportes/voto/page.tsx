import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { BotonImprimir, cargarListaVoto, fecha, hoyEnTijuana } from "@/modulos/cobranza";
import { requerirConsejo } from "@/modulos/panel";

export const metadata: Metadata = { title: "Lista de voto — Panel AATOPBC", robots: { index: false } };

export default async function VotoPage() {
  await requerirConsejo();
  const hoy = hoyEnTijuana();
  const lista = await cargarListaVoto();
  const conVoto = lista.filter((f) => f.conVoto);
  const sinVoto = lista.filter((f) => !f.conVoto);

  return (
    <div>
      <style>{`@page { size: letter; margin: 18mm 20mm; }`}</style>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <Link href="/panel/tesoreria/reportes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft size={14} /> Reportes
        </Link>
        <BotonImprimir />
      </div>

      <article className="mx-auto max-w-[720px] bg-white p-10 text-[13px] text-black shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="border-b border-neutral-300 pb-3">
          <p className="text-base font-semibold">Lista de asistencia y derecho a voto</p>
          <p className="text-xs">
            Asamblea de la AATOPBC · Corte de Tesorería al {fecha(hoy)} · {conVoto.length} de {lista.length} empresas con
            derecho a voto (Reglamento Interior, punto 2)
          </p>
          <p className="mt-2 text-xs">Fecha de la asamblea: ____________________</p>
        </header>

        <table className="mt-4 w-full border-collapse">
          <thead>
            <tr className="border-b border-black text-left">
              <th className="w-8 py-1.5">#</th>
              <th className="py-1.5">Empresa</th>
              <th className="py-1.5">Representante</th>
              <th className="w-40 py-1.5">Firma</th>
            </tr>
          </thead>
          <tbody>
            {conVoto.map((f, i) => (
              <tr key={f.nombre} className="h-10 border-b border-neutral-300">
                <td>{i + 1}</td>
                <td>{f.nombre}</td>
                <td />
                <td />
              </tr>
            ))}
          </tbody>
        </table>

        {sinVoto.length > 0 && (
          <>
            <p className="mt-6 text-xs font-semibold">Sin derecho a voto al corte (adeudo o mora):</p>
            <p className="mt-1 text-xs">{sinVoto.map((f) => f.nombre).join(" · ")}</p>
          </>
        )}
      </article>
    </div>
  );
}
