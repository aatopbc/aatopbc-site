import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Mapa de baches — AATOPBC",
  description:
    "Baches en carreteras de Baja California reportados por los operadores de la AATOPBC.",
  // Instalable: "Agregar a pantalla de inicio" abre directo el mapa, sin barra del navegador.
  manifest: "/baches/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Baches", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#1B3A5C",
  // El mapa maneja su propio zoom.
  initialScale: 1,
  viewportFit: "cover",
};

// Pantalla completa: sin el menú ni el pie del sitio.
export default function BachesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
