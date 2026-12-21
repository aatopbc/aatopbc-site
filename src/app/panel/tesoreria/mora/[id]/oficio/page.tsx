import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { cargarOficioMora, hoyEnTijuana, VistaOficioMora } from "@/modulos/cobranza";
import { mesaDirectiva } from "@/modulos/mesa-directiva";
import { requerirTesoreria } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Oficio de notificación de adeudo — Panel AATOPBC",
  robots: { index: false, follow: false },
};

export default async function OficioMoraPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirTesoreria();
  const datos = await cargarOficioMora((await params).id);
  if (!datos) notFound();
  const nombre = (cargo: string) => mesaDirectiva.find((m) => m.cargo === cargo)?.nombre ?? "";

  return (
    <VistaOficioMora datos={datos} hoy={hoyEnTijuana()} presidente={nombre("Presidente")} tesorera={nombre("Tesorera")} />
  );
}
