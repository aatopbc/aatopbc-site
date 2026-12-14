// ¿Quién es el operador de este celular? Solo nombre y empresa.

import type { OperadorPublico } from "@/modulos/baches/datos";
import { json } from "@/modulos/baches/servidor";
import { operadorActual } from "@/modulos/baches/sesion";

export async function GET() {
  const op = await operadorActual();
  const operador: OperadorPublico | null = op ? { nombre: op.nombre, empresa: op.empresa } : null;
  return json({ operador });
}
