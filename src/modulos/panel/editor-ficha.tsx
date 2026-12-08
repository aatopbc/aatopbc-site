"use client";

import { useState, useTransition } from "react";

import type { Diferenciador, GrupoCobertura } from "@/modulos/socios/perfiles";

import {
  BarraGuardar,
  BotonAgregar,
  Campo,
  ControlesFila,
  Seccion,
  claseEntrada,
  useLista,
} from "./campos";
import type { EmpresaEditable } from "./datos-panel";
import { guardarFicha, type ResultadoGuardar } from "./guardar";

const NOMBRES_ICONO: Record<string, string> = {
  truck: "Camión / flotilla",
  handshake: "Apretón de manos",
  "badge-check": "Insignia verificada",
  "graduation-cap": "Birrete / certificación",
  "shield-check": "Escudo / seguridad",
  radar: "Radar / seguimiento",
  navigation: "Navegación / GPS",
  languages: "Idiomas",
  award: "Premio",
  users: "Personas / grupos",
  route: "Ruta",
  compass: "Brújula",
};

interface Texto { texto: string }
interface Grupo { titulo: string; lugares: string }

function camposDe(d: EmpresaEditable) {
  const e = d.empresa;
  return {
    eslogan: e.eslogan ?? "",
    anios_experiencia: e.anios_experiencia ?? "",
    direccion: e.direccion ?? "",
    categorias: e.categorias,
  };
}
const parrafosDe = (d: EmpresaEditable): Texto[] => (d.empresa.bio ?? []).map((texto) => ({ texto }));
const segmentosDe = (d: EmpresaEditable): Texto[] => (d.empresa.segmentos ?? []).map((texto) => ({ texto }));
const diferenciadoresDe = (d: EmpresaEditable): Diferenciador[] => d.empresa.diferenciadores ?? [];
const gruposDe = (d: EmpresaEditable): Grupo[] =>
  (d.empresa.cobertura ?? []).map((g: GrupoCobertura) => ({ titulo: g.titulo, lugares: g.items.join("\n") }));

export function EditorFicha({
  inicial,
  categorias,
  iconos,
}: {
  inicial: EmpresaEditable;
  categorias: string[];
  iconos: readonly string[];
}) {
  const [campos, setCampos] = useState(() => camposDe(inicial));
  const parrafos = useLista<Texto>(parrafosDe(inicial));
  const segmentos = useLista<Texto>(segmentosDe(inicial));
  const diferenciadores = useLista<Diferenciador>(diferenciadoresDe(inicial));
  const grupos = useLista<Grupo>(gruposDe(inicial));
  const [resultado, setResultado] = useState<ResultadoGuardar | null>(null);
  const [guardando, iniciar] = useTransition();

  const errores = resultado?.estado === "error" ? resultado.errores ?? {} : {};

  function alternarCategoria(c: string) {
    setCampos((v) => ({
      ...v,
      categorias: v.categorias.includes(c) ? v.categorias.filter((x) => x !== c) : [...v.categorias, c],
    }));
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData();
    datos.set(
      "datos",
      JSON.stringify({
        ...campos,
        // Las categorías se guardan en el orden de la lista del sitio.
        categorias: categorias.filter((c) => campos.categorias.includes(c)),
        bio: parrafos.valores().map((p) => p.texto.trim()).filter(Boolean),
        segmentos: segmentos.valores().map((s) => s.texto.trim()).filter(Boolean),
        diferenciadores: diferenciadores.valores(),
        cobertura: grupos.valores().map((g) => ({
          titulo: g.titulo,
          items: g.lugares.split("\n").map((l) => l.trim()).filter(Boolean),
        })),
      }),
    );

    iniciar(async () => {
      const r = await guardarFicha(datos);
      setResultado(r);
      if (r.estado === "guardado" && r.datos) {
        setCampos(camposDe(r.datos));
        parrafos.reiniciar(parrafosDe(r.datos));
        segmentos.reiniciar(segmentosDe(r.datos));
        diferenciadores.reiniciar(diferenciadoresDe(r.datos));
        grupos.reiniciar(gruposDe(r.datos));
      }
    });
  }

  const texto = (nombre: "eslogan" | "anios_experiencia" | "direccion", etiqueta: string, ayuda?: string) => (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={errores[nombre]}>
      <input
        className={claseEntrada}
        value={campos[nombre]}
        onChange={(e) => setCampos((v) => ({ ...v, [nombre]: e.target.value }))}
        aria-invalid={Boolean(errores[nombre])}
      />
    </Campo>
  );

  return (
    <form onSubmit={enviar} className="space-y-6" noValidate>
      <Seccion titulo="Presentación">
        {texto("eslogan", "Eslogan", "Una frase corta que aparece bajo tu nombre.")}
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("anios_experiencia", "Años de experiencia", "Por ejemplo: 10+ años")}
          {texto("direccion", "Dirección")}
        </div>
      </Seccion>

      <Seccion titulo="Descripción" descripcion="Cada recuadro es un párrafo de la sección «Acerca de» de tu página.">
        {parrafos.items.map(({ llave, valor }, i) => (
          <div key={llave} className="flex gap-2">
            <textarea
              className={`${claseEntrada} min-h-28`}
              value={valor.texto}
              onChange={(e) => parrafos.cambiar(i, { texto: e.target.value })}
              aria-invalid={Boolean(errores[`bio.${i}`])}
            />
            <ControlesFila indice={i} total={parrafos.items.length} onMover={(p) => parrafos.mover(i, p)} onQuitar={() => parrafos.quitar(i)} />
          </div>
        ))}
        {errores.bio && <p className="text-xs text-red-700">{errores.bio}</p>}
        <BotonAgregar onClick={() => parrafos.agregar({ texto: "" })}>Agregar párrafo</BotonAgregar>
      </Seccion>

      <Seccion titulo="Segmentos" descripcion="A quién atiendes, por ejemplo: «MICE — Eventos de 1 a 5 días».">
        {segmentos.items.map(({ llave, valor }, i) => (
          <div key={llave} className="flex items-center gap-2">
            <input
              className={claseEntrada}
              value={valor.texto}
              onChange={(e) => segmentos.cambiar(i, { texto: e.target.value })}
              aria-invalid={Boolean(errores[`segmentos.${i}`])}
            />
            <ControlesFila indice={i} total={segmentos.items.length} onMover={(p) => segmentos.mover(i, p)} onQuitar={() => segmentos.quitar(i)} />
          </div>
        ))}
        <BotonAgregar onClick={() => segmentos.agregar({ texto: "" })}>Agregar segmento</BotonAgregar>
      </Seccion>

      <Seccion titulo="Diferenciadores" descripcion="Lo que distingue a tu empresa. Cada uno se muestra con un ícono.">
        {diferenciadores.items.map(({ llave, valor }, i) => (
          <div key={llave} className="rounded-lg border border-border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Diferenciador {i + 1}</span>
              <ControlesFila indice={i} total={diferenciadores.items.length} onMover={(p) => diferenciadores.mover(i, p)} onQuitar={() => diferenciadores.quitar(i)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
              <Campo etiqueta="Ícono">
                <select
                  className={claseEntrada}
                  value={valor.icono}
                  onChange={(e) => diferenciadores.cambiar(i, { icono: e.target.value })}
                >
                  {iconos.map((ic) => (
                    <option key={ic} value={ic}>{NOMBRES_ICONO[ic] ?? ic}</option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Título" error={errores[`diferenciadores.${i}.titulo`]}>
                <input
                  className={claseEntrada}
                  value={valor.titulo}
                  onChange={(e) => diferenciadores.cambiar(i, { titulo: e.target.value })}
                  aria-invalid={Boolean(errores[`diferenciadores.${i}.titulo`])}
                />
              </Campo>
            </div>
            <div className="mt-3">
              <Campo etiqueta="Texto" error={errores[`diferenciadores.${i}.texto`]}>
                <textarea
                  className={`${claseEntrada} min-h-20`}
                  value={valor.texto}
                  onChange={(e) => diferenciadores.cambiar(i, { texto: e.target.value })}
                  aria-invalid={Boolean(errores[`diferenciadores.${i}.texto`])}
                />
              </Campo>
            </div>
          </div>
        ))}
        <BotonAgregar onClick={() => diferenciadores.agregar({ icono: iconos[0], titulo: "", texto: "" })}>
          Agregar diferenciador
        </BotonAgregar>
      </Seccion>

      <Seccion titulo="Cobertura" descripcion="Grupos de lugares donde operas. Escribe un lugar por renglón.">
        {grupos.items.map(({ llave, valor }, i) => (
          <div key={llave} className="rounded-lg border border-border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Grupo {i + 1}</span>
              <ControlesFila indice={i} total={grupos.items.length} onMover={(p) => grupos.mover(i, p)} onQuitar={() => grupos.quitar(i)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
              <Campo etiqueta="Título" error={errores[`cobertura.${i}.titulo`]}>
                <input
                  className={claseEntrada}
                  value={valor.titulo}
                  placeholder="Aeropuertos"
                  onChange={(e) => grupos.cambiar(i, { titulo: e.target.value })}
                  aria-invalid={Boolean(errores[`cobertura.${i}.titulo`])}
                />
              </Campo>
              <Campo etiqueta="Lugares" error={errores[`cobertura.${i}.items`]}>
                <textarea
                  className={`${claseEntrada} min-h-24`}
                  value={valor.lugares}
                  placeholder={"Mexicali (MXL)\nTijuana (TIJ)"}
                  onChange={(e) => grupos.cambiar(i, { lugares: e.target.value })}
                  aria-invalid={Boolean(errores[`cobertura.${i}.items`])}
                />
              </Campo>
            </div>
          </div>
        ))}
        <BotonAgregar onClick={() => grupos.agregar({ titulo: "", lugares: "" })}>Agregar grupo</BotonAgregar>
      </Seccion>

      <Seccion titulo="Categorías" descripcion="Tu empresa aparece en la página de cada categoría que elijas.">
        <div className="grid gap-2 sm:grid-cols-2">
          {categorias.map((c) => (
            <label key={c} className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-primary/40">
              <input
                type="checkbox"
                checked={campos.categorias.includes(c)}
                onChange={() => alternarCategoria(c)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              {c}
            </label>
          ))}
        </div>
        {errores.categorias && <p role="alert" className="text-xs text-red-700">{errores.categorias}</p>}
      </Seccion>

      <BarraGuardar guardando={guardando} resultado={resultado} />
    </form>
  );
}
