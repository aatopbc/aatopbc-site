import type { Metadata } from "next";

import { PantallaBoton } from "@/modulos/baches";

export const metadata: Metadata = {
  title: "Botón de baches — AATOPBC",
  description: "Reporta baches con un toque, junto a Google Maps.",
  // Se instala como su propio ícono y abre directo el botón.
  manifest: "/baches/boton.webmanifest",
  appleWebApp: { capable: true, title: "Bache aquí", statusBarStyle: "default" },
};

export default function BotonPage() {
  return (
    <main>
      <PantallaBoton />
    </main>
  );
}
