"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";

import { EMPRESA_OTRA } from "./datos";
import { Dialogo, estilos } from "./dialogo";

/** Formulario "Quiero reportar baches": queda pendiente hasta que la AATOPBC lo aprueba. */
export function ModalRegistro({
  abierto,
  empresas,
  contacto,
  alCerrar,
  alQuererEntrar,
}: {
  abierto: boolean;
  empresas: string[];
  /** WhatsApp de la AATOPBC para dudas, o null. */
  contacto: string | null;
  alCerrar: () => void;
  alQuererEntrar: () => void;
}) {
  const [empresa, setEmpresa] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const elegida = String(f.get("empresa") ?? "");
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/baches/registro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: f.get("nombre"),
          empresa: elegida === EMPRESA_OTRA ? f.get("empresa_otra") : elegida,
          whatsapp: f.get("whatsapp"),
          sitio: f.get("sitio"),
        }),
      });
      const datos = await r.json().catch(() => ({}));
      if (!r.ok) setError(datos.error ?? "No se pudo enviar. Intenta de nuevo.");
      else setListo(true);
    } catch {
      setError("Sin conexión. Intenta de nuevo cuando tengas señal.");
    } finally {
      setEnviando(false);
    }
  }

  const cerrar = () => {
    alCerrar();
    setListo(false);
    setError("");
  };

  return (
    <Dialogo abierto={abierto} titulo="Quiero reportar baches" alCerrar={cerrar}>
      {listo ? (
        <div className="text-center">
          <CircleCheck className="mx-auto text-green-700" size={44} />
          <p className="mt-3 text-lg font-bold">Recibimos tu solicitud.</p>
          <p className="mt-1 text-base">Te enviaremos tu PIN por WhatsApp.</p>
          <button type="button" onClick={cerrar} className={`${estilos.boton} mt-5`}>
            Listo
          </button>
        </div>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <p className="text-sm text-[#333]">
            Para operadores de las empresas de la AATOPBC. Cuando aprobemos tu solicitud te mandamos un
            PIN por WhatsApp para registrar baches con un toque.
          </p>
          <div>
            <label htmlFor="reg-nombre" className={estilos.etiqueta}>
              Tu nombre
            </label>
            <input id="reg-nombre" name="nombre" required maxLength={80} autoComplete="name" className={estilos.campo} />
          </div>
          <div>
            <label htmlFor="reg-empresa" className={estilos.etiqueta}>
              Empresa
            </label>
            <select
              id="reg-empresa"
              name="empresa"
              required
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              className={estilos.campo}
            >
              <option value="" disabled>
                Elige tu empresa
              </option>
              {empresas.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
              <option value={EMPRESA_OTRA}>Otra</option>
            </select>
            {empresa === EMPRESA_OTRA && (
              <input
                name="empresa_otra"
                required
                maxLength={120}
                placeholder="Nombre de tu empresa"
                aria-label="Nombre de tu empresa"
                className={estilos.campo}
              />
            )}
          </div>
          <div>
            <label htmlFor="reg-whatsapp" className={estilos.etiqueta}>
              WhatsApp (10 dígitos)
            </label>
            <input
              id="reg-whatsapp"
              name="whatsapp"
              type="tel"
              inputMode="numeric"
              required
              autoComplete="tel-national"
              placeholder="664 123 4567"
              className={estilos.campo}
            />
          </div>
          {/* Campo trampa para robots: oculto para las personas. */}
          <input name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          {error && (
            <p role="alert" className={estilos.error}>
              {error}
            </p>
          )}
          <button type="submit" disabled={enviando} className={estilos.boton}>
            {enviando ? "Enviando…" : "Enviar solicitud"}
          </button>
          <p className="text-center text-sm">
            ¿Ya tienes tu PIN?{" "}
            <button type="button" onClick={alQuererEntrar} className={estilos.enlace}>
              Entrar
            </button>
          </p>
          {contacto && (
            <p className="text-center text-sm">
              ¿Dudas?{" "}
              <a
                href={`https://wa.me/52${contacto}`}
                target="_blank"
                rel="noopener noreferrer"
                className={estilos.enlace}
              >
                Escríbenos por WhatsApp
              </a>
            </p>
          )}
        </form>
      )}
    </Dialogo>
  );
}
