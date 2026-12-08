// Las validaciones del panel aceptan los datos actuales de las 17 empresas:
// ninguna debe toparse con errores al abrir su formulario y guardar sin cambios.

import assert from "node:assert/strict";
import { test } from "node:test";

import { socios } from "../../src/modulos/socios/datos.ts";
import { perfilesSocios } from "../../src/modulos/socios/perfiles.ts";
import { productos } from "../../src/modulos/catalogo/datos.ts";
import { datosContacto, datosFicha, datosProducto, erroresPorCampo } from "../../src/modulos/panel/validacion.ts";

const vacio = (v: string | undefined | null) => v ?? "";

for (const socio of socios) {
  const perfil = perfilesSocios.find((p) => p.nombre === socio.nombre)!;

  test(`${socio.nombre}: su contacto actual es válido`, () => {
    // Igual que lo arma editor-contacto.tsx
    const r = datosContacto.safeParse({
      contacto_principal: socio.contacto,
      ciudad: socio.ciudad,
      telefono: socio.telefono,
      whatsapp: socio.whatsapp,
      email: vacio(socio.email),
      web: vacio(socio.web),
      facebook: vacio(socio.facebook),
      instagram: vacio(socio.instagram),
      equipo: (perfil.equipo ?? []).map((m) => ({ ...m, telefono: vacio(m.telefono), email: vacio(m.email) })),
      canales: (perfil.contactos ?? []).map((c) => ({ ...c, href: vacio(c.href) })),
    });
    assert.ok(r.success, JSON.stringify(r.success ? null : erroresPorCampo(r.error)));
    // Guardar sin cambios no altera los datos.
    assert.equal(r.data.telefono, socio.telefono);
    assert.equal(r.data.whatsapp, socio.whatsapp);
    assert.equal(r.data.web, socio.web ?? null);
  });

  test(`${socio.nombre}: su ficha actual es válida`, () => {
    // Igual que lo arma editor-ficha.tsx
    const r = datosFicha.safeParse({
      eslogan: vacio(perfil.eslogan),
      anios_experiencia: vacio(perfil.aniosExperiencia),
      direccion: vacio(perfil.direccion),
      categorias: socio.categorias,
      bio: perfil.bio ?? [],
      segmentos: perfil.segmentos ?? [],
      diferenciadores: perfil.diferenciadores ?? [],
      cobertura: perfil.cobertura ?? [],
    });
    assert.ok(r.success, JSON.stringify(r.success ? null : erroresPorCampo(r.error)));
  });
}

for (const p of productos) {
  test(`Producto «${p.nombre}»: es válido y no cambia al guardarlo`, () => {
    // Igual que lo arma editor-producto.tsx
    const r = datosProducto.safeParse({
      nombre: p.nombre,
      descripcion: p.descripcion,
      categorias: p.categorias,
      capacidad: vacio(p.capacidad),
      cobertura: vacio(p.cobertura),
      duracion: vacio(p.duracion),
      precio: vacio(p.precio),
      incluye: vacio(p.incluye),
    });
    assert.ok(r.success, JSON.stringify(r.success ? null : erroresPorCampo(r.error)));
    assert.equal(r.data.descripcion, p.descripcion);
    assert.equal(r.data.incluye, p.incluye ?? null);
  });
}

test("rechaza datos peligrosos o mal formados", () => {
  const base = {
    contacto_principal: "Ana", ciudad: "Mexicali", telefono: "686 123 4567", whatsapp: "5216861234567",
    email: "", web: "", facebook: "", instagram: "", equipo: [], canales: [],
  };
  const errores = (cambio: object) => {
    const r = datosContacto.safeParse({ ...base, ...cambio });
    return r.success ? {} : erroresPorCampo(r.error);
  };
  assert.ok(errores({ web: "javascript:alert(1)" }).web);
  assert.ok(errores({ ciudad: "Narnia" }).ciudad);
  assert.ok(errores({ whatsapp: "123" }).whatsapp);
  assert.ok(errores({ email: "no-es-correo" }).email);
  assert.ok(errores({ canales: [{ etiqueta: "X", valor: "Y", href: "javascript:alert(1)" }] })["canales.0.href"]);
  assert.ok(errores({ contacto_principal: "x".repeat(81) }).contacto_principal);
  assert.deepEqual(errores({ whatsapp: "+52 1 686 123 4567" }), {}, "acepta el WhatsApp con espacios y lo limpia");

  const ficha = datosFicha.safeParse({
    eslogan: "", anios_experiencia: "", direccion: "", categorias: ["Inventada"],
    bio: [], segmentos: [], diferenciadores: [{ icono: "bomba", titulo: "x", texto: "y" }], cobertura: [],
  });
  assert.ok(!ficha.success);
  const e = erroresPorCampo(ficha.error);
  assert.ok(e["categorias.0"]);
  assert.ok(e["diferenciadores.0.icono"]);
});
