// Pruebas del PIN y de la validación del Mapa de Baches: npm run test:datos

import assert from "node:assert/strict";
import { test } from "node:test";

import { generarPin, hashPin, verificarPin } from "../../src/modulos/baches/pin.ts";
import { esquemaLogin, esquemaRegistro, normalizarWhatsapp } from "../../src/modulos/baches/validacion.ts";

test("el PIN son 6 dígitos y su hash entra en la base (scrypt$…)", async () => {
  for (let i = 0; i < 50; i++) assert.match(generarPin(), /^[0-9]{6}$/);
  const h = await hashPin("012345");
  assert.match(h, /^scrypt\$/);
  assert.equal(await verificarPin("012345", h), true);
  assert.equal(await verificarPin("012346", h), false);
  assert.notEqual(await hashPin("012345"), h); // cada hash lleva su propia sal
});

test("sin hash guardado el PIN nunca es válido", async () => {
  assert.equal(await verificarPin("123456", null), false);
  assert.equal(await verificarPin("123456", "otra-cosa"), false);
});

test("el WhatsApp se normaliza a 10 dígitos", () => {
  assert.equal(normalizarWhatsapp("664 123-4567"), "6641234567");
  assert.equal(normalizarWhatsapp("+52 664 123 4567"), "6641234567");
  assert.equal(normalizarWhatsapp("521 664 123 4567"), "6641234567");
  assert.equal(esquemaLogin.safeParse({ whatsapp: "66412345", pin: "123456" }).success, false);
  assert.equal(esquemaLogin.safeParse({ whatsapp: "6641234567", pin: "12345" }).success, false);
});

test("el registro limpia espacios y pide nombre y empresa", () => {
  const r = esquemaRegistro.parse({ nombre: "  Juan   Pérez ", empresa: "Border Tours", whatsapp: "6641234567" });
  assert.equal(r.nombre, "Juan Pérez");
  assert.equal(esquemaRegistro.safeParse({ nombre: "J", empresa: "X Y", whatsapp: "6641234567" }).success, false);
  assert.equal(esquemaRegistro.safeParse({ nombre: "Juan", whatsapp: "6641234567" }).success, false);
});
