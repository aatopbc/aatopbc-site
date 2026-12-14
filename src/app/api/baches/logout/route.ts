import { json, peticionValida } from "@/modulos/baches/servidor";
import { cerrarSesion } from "@/modulos/baches/sesion";

export async function POST(request: Request) {
  if (!peticionValida(request)) return json({ error: "Petición no válida." }, 400);
  await cerrarSesion();
  return json({ ok: true });
}
