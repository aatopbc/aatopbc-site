import type { Metadata } from "next";
import Link from "next/link";

import { cargarBolsa, overpass, TableroBolsa } from "@/modulos/bolsa-tramos";
import { requerirSesion } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Bolsa de Tramos Vacíos — AATOPBC",
  robots: { index: false, follow: false },
};

export default async function TramosPage({
  searchParams,
}: {
  searchParams: Promise<{ vencidos?: string }>;
}) {
  const sesion = await requerirSesion();
  const participa = !!sesion.empresa && sesion.enBolsa;

  if (!participa && !sesion.esAdmin) {
    return (
      <div>
        <h1 className="font-heading text-fluid-2xl text-foreground">Bolsa de Tramos Vacíos</h1>
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu empresa todavía no está habilitada en el piloto de la Bolsa. Si quieres participar, escribe a
          info@aatopbc.com.
        </p>
        <Link href="/panel" className="mt-6 inline-block text-sm text-primary hover:underline">
          Volver al panel
        </Link>
      </div>
    );
  }

  const verVencidos = (await searchParams).vencidos === "1";
  const datos = await cargarBolsa(sesion, verVencidos);

  return (
    <div className={overpass.className}>
      <TableroBolsa
        hoy={datos.hoy}
        tramos={datos.tramos}
        zonas={datos.zonas}
        empresa={participa && sesion.empresa ? { id: sesion.empresa.id, nombre: sesion.empresa.nombre } : null}
        whatsappEmpresa={datos.whatsappEmpresa}
        esAdmin={sesion.esAdmin}
        empresas={datos.empresas}
        verVencidos={verVencidos}
      />
    </div>
  );
}
