import type { Metadata } from "next";

import {
  cargarAdminBaches,
  cargarBachesCsv,
  cargarOficioGuardado,
  leerMes,
  mesAnterior,
  VistaOficio,
} from "@/modulos/baches/admin";
import { armarOficio } from "@/modulos/baches/oficio";
import { mesaDirectiva } from "@/modulos/mesa-directiva";
import { requerirAdmin } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Oficio de baches — Panel AATOPBC",
  robots: { index: false, follow: false },
};

// Oficio mensual de baches para la Secretaría de Turismo (solo administradores).
export default async function OficioBachesPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  await requerirAdmin();
  const mes = leerMes((await searchParams).mes) ?? mesAnterior();

  const [baches, guardado, admin] = await Promise.all([cargarBachesCsv(), cargarOficioGuardado(), cargarAdminBaches()]);
  const oficio = armarOficio(baches, mes);
  const presidente = mesaDirectiva.find((m) => m.cargo === "Presidente");

  return (
    <VistaOficio
      oficio={oficio}
      guardado={guardado}
      firmante={{ nombre: presidente?.nombre ?? "", cargo: presidente?.cargo ?? "Presidente" }}
      // La sección de reparados sale con la opción encendida o si hubo alguno ese mes.
      mostrarReparados={admin?.reparadosActivo === true || oficio.reparados.length > 0}
    />
  );
}
