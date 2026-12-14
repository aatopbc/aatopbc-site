// Íconos del manifest de /baches: /baches/iconos/192.png y /baches/iconos/512.png.
// Se generan una vez en el build (generateStaticParams).

import { iconoBaches } from "@/modulos/baches/icono";

const TAMANOS: Record<string, number> = { "192.png": 192, "512.png": 512 };

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(TAMANOS).map((archivo) => ({ archivo }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await params;
  const tamano = TAMANOS[archivo];
  if (!tamano) return new Response("No encontrado", { status: 404 });
  return iconoBaches(tamano);
}
