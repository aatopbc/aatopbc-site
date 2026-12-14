import type { Metadata } from "next";

import { cargarAdminBaches, PESTANAS, VistaAdminBaches, type PestanaBaches } from "@/modulos/baches/admin";
import { requerirAdmin } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Mapa de baches — Panel AATOPBC",
  robots: { index: false, follow: false },
};

export default async function AdminBachesPage({ searchParams }: { searchParams: Promise<{ pestana?: string }> }) {
  await requerirAdmin();
  const { pestana } = await searchParams;
  const datos = await cargarAdminBaches();
  // Si hay solicitudes, se abre en Solicitudes; si no, en Baches.
  const elegida: PestanaBaches = (PESTANAS as readonly string[]).includes(pestana ?? "")
    ? (pestana as PestanaBaches)
    : datos?.solicitudes.length
      ? "solicitudes"
      : "baches";

  return <VistaAdminBaches datos={datos} pestana={elegida} />;
}
