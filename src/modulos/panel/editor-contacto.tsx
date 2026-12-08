"use client";

import { useRef, useState, useTransition } from "react";
import { ImageIcon } from "lucide-react";

import type { FilaContacto } from "@/compartido/supabase/mapeo";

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
import { guardarContacto, type ResultadoGuardar } from "./guardar";

interface Persona { id?: string; nombre: string; puesto: string; telefono: string; email: string }
interface Canal { id?: string; etiqueta: string; valor: string; href: string }

const aPersona = (c: FilaContacto): Persona => ({
  id: c.id, nombre: c.nombre ?? "", puesto: c.puesto ?? "", telefono: c.telefono ?? "", email: c.email ?? "",
});
const aCanal = (c: FilaContacto): Canal => ({
  id: c.id, etiqueta: c.etiqueta ?? "", valor: c.valor ?? "", href: c.href ?? "",
});

function generalesDe(d: EmpresaEditable) {
  const e = d.empresa;
  return {
    contacto_principal: e.contacto_principal,
    ciudad: e.ciudad,
    telefono: e.telefono,
    whatsapp: e.whatsapp,
    email: e.email ?? "",
    web: e.web ?? "",
    facebook: e.facebook ?? "",
    instagram: e.instagram ?? "",
  };
}

export function EditorContacto({ inicial, ciudades }: { inicial: EmpresaEditable; ciudades: string[] }) {
  const [generales, setGenerales] = useState(() => generalesDe(inicial));
  const [logoActual, setLogoActual] = useState(inicial.empresa.logo);
  const [logoNuevo, setLogoNuevo] = useState<{ archivo: File; vista: string } | null>(null);
  const entradaLogo = useRef<HTMLInputElement>(null);
  const equipo = useLista<Persona>(inicial.equipo.map(aPersona));
  const canales = useLista<Canal>(inicial.canales.map(aCanal));
  const [resultado, setResultado] = useState<ResultadoGuardar | null>(null);
  const [guardando, iniciar] = useTransition();

  const errores = resultado?.estado === "error" ? resultado.errores ?? {} : {};
  const cambiarGeneral = (campo: keyof typeof generales) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setGenerales((g) => ({ ...g, [campo]: e.target.value }));

  function elegirLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (logoNuevo) URL.revokeObjectURL(logoNuevo.vista);
    setLogoNuevo(archivo ? { archivo, vista: URL.createObjectURL(archivo) } : null);
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData();
    datos.set("datos", JSON.stringify({ ...generales, equipo: equipo.valores(), canales: canales.valores() }));
    if (logoNuevo) datos.set("logo", logoNuevo.archivo);

    iniciar(async () => {
      const r = await guardarContacto(datos);
      setResultado(r);
      if (r.estado === "guardado" && r.datos) {
        setGenerales(generalesDe(r.datos));
        setLogoActual(r.datos.empresa.logo);
        equipo.reiniciar(r.datos.equipo.map(aPersona));
        canales.reiniciar(r.datos.canales.map(aCanal));
        if (logoNuevo) URL.revokeObjectURL(logoNuevo.vista);
        setLogoNuevo(null);
        if (entradaLogo.current) entradaLogo.current.value = "";
      }
    });
  }

  const campo = (nombre: keyof typeof generales, etiqueta: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, ayuda?: string) => (
    <Campo etiqueta={etiqueta} ayuda={ayuda} error={errores[nombre]}>
      <input
        className={claseEntrada}
        value={generales[nombre]}
        onChange={cambiarGeneral(nombre)}
        aria-invalid={Boolean(errores[nombre])}
        {...extra}
      />
    </Campo>
  );

  const logoVisible = logoNuevo?.vista ?? logoActual;

  return (
    <form onSubmit={enviar} className="space-y-6" noValidate>
      <Seccion titulo="Datos generales" descripcion="Aparecen en el directorio de socios y en tu página.">
        <div className="grid gap-4 sm:grid-cols-2">
          {campo("contacto_principal", "Persona de contacto", { autoComplete: "name" })}
          <Campo etiqueta="Ciudad" error={errores.ciudad}>
            <select className={claseEntrada} value={generales.ciudad} onChange={cambiarGeneral("ciudad")}>
              {!ciudades.includes(generales.ciudad) && <option value={generales.ciudad}>{generales.ciudad}</option>}
              {ciudades.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Campo>
          {campo("telefono", "Teléfono", { type: "tel", autoComplete: "tel" }, "Como quieres que se vea, por ejemplo 52 (686) 123 4567.")}
          {campo("whatsapp", "WhatsApp", { type: "tel", inputMode: "numeric" }, "Con código de país, sin espacios: 5216861234567.")}
          {campo("email", "Correo público", { type: "email", autoComplete: "email" })}
          {campo("web", "Sitio web", { type: "url", placeholder: "https://…" })}
          {campo("facebook", "Facebook", { type: "url", placeholder: "https://facebook.com/…" })}
          {campo("instagram", "Instagram", { type: "url", placeholder: "https://instagram.com/…" })}
        </div>
      </Seccion>

      <Seccion titulo="Logo" descripcion="JPG, PNG o WebP de hasta 4 MB. De preferencia con fondo blanco o transparente.">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-24 w-52 items-center justify-center rounded-xl border border-border bg-white p-3">
            {logoVisible ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoVisible} alt="Logo" className="h-full w-full object-contain" />
            ) : (
              <ImageIcon className="text-muted-foreground" />
            )}
          </div>
          <div>
            <input
              ref={entradaLogo}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={elegirLogo}
              className="text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary"
            />
            {logoNuevo && <p className="mt-2 text-xs text-muted-foreground">Vista previa: se publica al guardar.</p>}
            {errores.logo && <p role="alert" className="mt-2 text-xs text-red-700">{errores.logo}</p>}
          </div>
        </div>
      </Seccion>

      <Seccion titulo="Equipo" descripcion="Personas que aparecen en tu página, con su puesto.">
        {equipo.items.map(({ llave, valor }, i) => (
          <div key={llave} className="rounded-lg border border-border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Persona {i + 1}</span>
              <ControlesFila indice={i} total={equipo.items.length} onMover={(p) => equipo.mover(i, p)} onQuitar={() => equipo.quitar(i)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["nombre", "puesto", "telefono", "email"] as const).map((k) => (
                <Campo
                  key={k}
                  etiqueta={{ nombre: "Nombre", puesto: "Puesto", telefono: "Teléfono (opcional)", email: "Correo (opcional)" }[k]}
                  error={errores[`equipo.${i}.${k}`]}
                >
                  <input
                    className={claseEntrada}
                    value={valor[k]}
                    type={k === "email" ? "email" : k === "telefono" ? "tel" : "text"}
                    onChange={(e) => equipo.cambiar(i, { [k]: e.target.value })}
                    aria-invalid={Boolean(errores[`equipo.${i}.${k}`])}
                  />
                </Campo>
              ))}
            </div>
          </div>
        ))}
        <BotonAgregar onClick={() => equipo.agregar({ nombre: "", puesto: "", telefono: "", email: "" })}>
          Agregar persona
        </BotonAgregar>
      </Seccion>

      <Seccion
        titulo="Contactos extra"
        descripcion="Oficinas, ventas, horarios u otros canales. El enlace es opcional: https://…, tel:+52… o mailto:…"
      >
        {canales.items.map(({ llave, valor }, i) => (
          <div key={llave} className="rounded-lg border border-border p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Contacto {i + 1}</span>
              <ControlesFila indice={i} total={canales.items.length} onMover={(p) => canales.mover(i, p)} onQuitar={() => canales.quitar(i)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["etiqueta", "valor", "href"] as const).map((k) => (
                <Campo
                  key={k}
                  etiqueta={{ etiqueta: "Etiqueta", valor: "Dato", href: "Enlace (opcional)" }[k]}
                  error={errores[`canales.${i}.${k}`]}
                >
                  <input
                    className={claseEntrada}
                    value={valor[k]}
                    placeholder={{ etiqueta: "Oficina", valor: "52 (686) 123 4567", href: "tel:+526861234567" }[k]}
                    onChange={(e) => canales.cambiar(i, { [k]: e.target.value })}
                    aria-invalid={Boolean(errores[`canales.${i}.${k}`])}
                  />
                </Campo>
              ))}
            </div>
          </div>
        ))}
        <BotonAgregar onClick={() => canales.agregar({ etiqueta: "", valor: "", href: "" })}>
          Agregar contacto
        </BotonAgregar>
      </Seccion>

      <BarraGuardar guardando={guardando} resultado={resultado} />
    </form>
  );
}
