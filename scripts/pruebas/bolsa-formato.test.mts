// Formato y validación de la Bolsa de Tramos Vacíos: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { socios } from "../../src/modulos/socios/datos.ts";
import {
  enlaceGrupo,
  enlaceOferta,
  formatoFecha,
  hoyEnTijuana,
  normalizarWhatsapp,
  precioTexto,
  textoGrupo,
} from "../../src/modulos/bolsa-tramos/formato.ts";
import { esquemaTramo } from "../../src/modulos/bolsa-tramos/validacion.ts";

test("hoy se calcula con la hora de Tijuana, no UTC", () => {
  // 9 dic 2026, 03:00 UTC = 8 dic, 19:00 en Tijuana (UTC-8).
  assert.equal(hoyEnTijuana(new Date("2026-12-09T03:00:00Z")), "2026-12-08");
  assert.equal(hoyEnTijuana(new Date("2026-12-09T08:30:00Z")), "2026-12-09");
  // Horario de verano (UTC-7).
  assert.equal(hoyEnTijuana(new Date("2026-07-01T06:30:00Z")), "2026-06-30");
});

test("WhatsApp: 10 dígitos llevan 52; el formato 521 se corrige; +1 se respeta", () => {
  assert.equal(normalizarWhatsapp("686 201 8837"), "526862018837");
  assert.equal(normalizarWhatsapp("5216862018837"), "526862018837");
  assert.equal(normalizarWhatsapp("+1 (619) 947-3856"), "16199473856");
  assert.equal(normalizarWhatsapp("12345"), null);
  assert.equal(normalizarWhatsapp(""), null);
});

test("todos los WhatsApp del directorio son válidos para wa.me", () => {
  for (const s of socios) {
    if (s.whatsapp) assert.ok(normalizarWhatsapp(s.whatsapp), s.nombre);
  }
});

const tramo = {
  tipo: "regreso" as const,
  origen: "Aeropuerto Tijuana",
  destino: "Mexicali",
  fecha: "2026-12-10",
  hora: "14:00",
  horaHasta: "18:00",
  unidad: "Sprinter" as const,
  capacidad: 14,
  precio: null,
  negociable: true,
  notas: "",
  empresa: "Autobuses Real Ejecutivo",
  whatsapp: "16199473856",
};

test("precio vacío = A convenir; la oferta va al número y con el texto correctos", () => {
  assert.equal(precioTexto(null), "A convenir");
  assert.match(precioTexto(3500), /3,500/);
  // api.whatsapp.com directo: wa.me cambia los emojis por "�" al redirigir.
  const url = new URL(enlaceOferta(tramo));
  assert.equal(url.origin + url.pathname, "https://api.whatsapp.com/send");
  assert.equal(url.searchParams.get("phone"), "16199473856");
  assert.equal(
    url.searchParams.get("text"),
    `Hola, vi tu tramo vacío Aeropuerto Tijuana → Mexicali del ${formatoFecha("2026-12-10")} en la Bolsa de Tramos Vacíos AATOPBC. Me interesa para ___ pasajeros. Te ofrezco $___ MXN. ¿Tenemos un acuerdo? 🤝`,
  );
  const aviso = textoGrupo(tramo);
  assert.match(aviso, /Precio a convenir \(negociable\)/);
  assert.match(aviso, /🕑 Disponible 14:00 a 18:00/);
  assert.match(textoGrupo({ ...tramo, horaHasta: null }), /🕑 Disponible desde 14:00/);
  assert.doesNotMatch(textoGrupo({ ...tramo, hora: null, horaHasta: null }), /🕑/);
  const grupo = new URL(enlaceGrupo(aviso));
  assert.equal(grupo.origin + grupo.pathname, "https://api.whatsapp.com/send");
  assert.equal(grupo.searchParams.get("text"), aviso);
});

const ZONAS = ["Aeropuerto Tijuana", "Mexicali", "Tijuana"];
const formulario = {
  tipo: "regreso",
  origen: "Aeropuerto Tijuana",
  destino: "Mexicali",
  fecha: "2026-12-10",
  hora: "14:00:00",
  hora_hasta: "18:00",
  unidad: "Sprinter",
  capacidad: "14",
  precio: "",
  negociable: true,
  whatsapp: "686 201 8837",
  notas: "",
};

test("validación: acepta el formulario y limpia hora, precio y WhatsApp", () => {
  const r = esquemaTramo("2026-12-08", ZONAS).parse(formulario);
  assert.equal(r.hora, "14:00");
  assert.equal(r.precio, null);
  assert.equal(r.capacidad, 14);
  assert.equal(r.whatsapp, "526862018837");
  assert.equal(r.hora_hasta, "18:00");
  assert.equal(esquemaTramo("2026-12-08", ZONAS).parse({ ...formulario, hora: "", hora_hasta: "" }).hora, null);
});

test("validación: la ventana de tiempo va de una hora a otra posterior", () => {
  const e = esquemaTramo("2026-12-08", ZONAS);
  assert.equal(e.parse({ ...formulario, hora_hasta: "" }).hora_hasta, null);
  assert.equal(e.safeParse({ ...formulario, hora_hasta: "13:00" }).success, false);
  assert.equal(e.safeParse({ ...formulario, hora_hasta: "14:00" }).success, false);
  assert.equal(e.safeParse({ ...formulario, hora: "", hora_hasta: "18:00" }).success, false);
});

test("validación: rechaza fecha pasada, zonas iguales o fuera del catálogo, capacidad y notas", () => {
  const e = esquemaTramo("2026-12-08", ZONAS);
  assert.equal(e.safeParse({ ...formulario, fecha: "2026-12-07" }).success, false);
  assert.equal(e.safeParse({ ...formulario, destino: "Aeropuerto Tijuana" }).success, false);
  assert.equal(e.safeParse({ ...formulario, origen: "Cancún" }).success, false);
  assert.equal(e.safeParse({ ...formulario, capacidad: "0" }).success, false);
  assert.equal(e.safeParse({ ...formulario, capacidad: "61" }).success, false);
  assert.equal(e.safeParse({ ...formulario, notas: "x".repeat(301) }).success, false);
  assert.equal(e.safeParse({ ...formulario, whatsapp: "123" }).success, false);
  assert.equal(e.safeParse({ ...formulario, unidad: "Helicóptero" }).success, false);
});
