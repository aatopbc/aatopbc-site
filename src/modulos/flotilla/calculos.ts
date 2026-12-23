// Sumas del censo de flotilla. Sin base de datos ni diseño.

import { LISTA_PLACAS, LISTA_TIPOS, type Placa, type TipoUnidad, type Unidad } from "./datos.ts";

export interface Suma {
  unidades: number;
  asientos: number;
  cruzan: number;
}

export function sumar(unidades: Unidad[]): Suma {
  return {
    unidades: unidades.length,
    asientos: unidades.reduce((n, u) => n + u.capacidad, 0),
    cruzan: unidades.filter((u) => u.cruza).length,
  };
}

/** Solo los tipos que tienen unidades, en el orden de la lista. */
export function porTipo(unidades: Unidad[]): ({ tipo: TipoUnidad } & Suma)[] {
  return LISTA_TIPOS.map((tipo) => ({ tipo, ...sumar(unidades.filter((u) => u.tipo === tipo)) })).filter(
    (f) => f.unidades > 0,
  );
}

/** Una unidad con varias placas cuenta en cada una: la suma puede pasar del total. */
export function porPlacas(unidades: Unidad[]): { placa: Placa; unidades: number }[] {
  return LISTA_PLACAS.map((placa) => ({ placa, unidades: unidades.filter((u) => u.placas.includes(placa)).length }));
}

/** Junta las unidades idénticas para no repetir renglones. */
export function agruparIguales(unidades: Unidad[]): { unidad: Unidad; cuantas: number }[] {
  const grupos = new Map<string, { unidad: Unidad; cuantas: number }>();
  for (const u of unidades) {
    const llave = JSON.stringify([u.tipo, u.otroTipo, u.capacidad, u.placas, u.cruza]);
    const grupo = grupos.get(llave);
    if (grupo) grupo.cuantas++;
    else grupos.set(llave, { unidad: u, cuantas: 1 });
  }
  return [...grupos.values()];
}
