"use client";

import { useState, useTransition } from "react";

import { cambiarRecordatorios, enviarPrueba } from "./acciones";
import type { ModoRecordatorios, TipoRecordatorio } from "./recordatorios-reglas";

export interface AvisoEnviado {
  id: number;
  usuario: string;
  tipo: TipoRecordatorio;
  estado: "pendiente" | "enviado" | "error";
  error: string | null;
  prueba: boolean;
  /** Fecha ya escrita con la hora de Tijuana. */
  fecha: string;
}

export interface FilaRecordatorio {
  id: string;
  nombre: string;
  reporto: boolean;
  activos: boolean;
  avisos: AvisoEnviado[];
}

const MODOS: Record<ModoRecordatorios, { texto: string; clase: string }> = {
  apagado: { texto: "Apagados: no sale ningún correo automático.", clase: "bg-amber-50 text-amber-900" },
  prueba: { texto: "En prueba: todo llega solo a secretaria@aatopbc.com.", clase: "bg-amber-50 text-amber-900" },
  activo: { texto: "Activos: lunes y miércoles a las 8:00 am.", clase: "bg-green-50 text-green-900" },
};

const TIPOS: Record<TipoRecordatorio, string> = { lunes: "Lunes", miercoles: "Miércoles" };
const ESTADOS: Record<AvisoEnviado["estado"], string> = {
  enviado: "enviado",
  pendiente: "sin confirmar",
  error: "no salió",
};

/** Quién reportó, a quién se le recordó y la pausa por empresa. */
export function PanelRecordatorios({ modo, filas }: { modo: ModoRecordatorios; filas: FilaRecordatorio[] }) {
  const [activos, setActivos] = useState(() => Object.fromEntries(filas.map((f) => [f.id, f.activos])));
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  function cambiar(id: string, valor: boolean) {
    setActivos((s) => ({ ...s, [id]: valor }));
    setMensaje(null);
    iniciar(async () => {
      const r = await cambiarRecordatorios(id, valor);
      if (!r.ok) {
        setActivos((s) => ({ ...s, [id]: !valor }));
        setMensaje({ ok: false, texto: r.mensaje });
      }
    });
  }

  function probar(tipo: TipoRecordatorio) {
    setMensaje(null);
    iniciar(async () => {
      const r = await enviarPrueba(tipo);
      setMensaje({ ok: r.ok, texto: r.mensaje });
    });
  }

  return (
    <div className="space-y-4">
      <p className={`rounded-lg px-4 py-3 text-sm ${MODOS[modo].clase}`}>{MODOS[modo].texto}</p>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Enviar prueba a secretaria@aatopbc.com:</span>
        {(["lunes", "miercoles"] as const).map((tipo) => (
          <button
            key={tipo}
            type="button"
            disabled={ocupado}
            onClick={() => probar(tipo)}
            className="min-h-10 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40 disabled:opacity-50"
          >
            {TIPOS[tipo]}
          </button>
        ))}
      </div>
      <p role="status" className={`text-sm ${mensaje?.ok === false ? "text-red-700" : "text-green-800"}`}>
        {ocupado ? "Un momento…" : mensaje?.texto}
      </p>

      {filas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay empresas habilitadas.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-background">
          {filas.map((f) => (
            <li key={f.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-sm font-medium text-foreground">
                  {f.nombre}{" "}
                  <span className={`text-xs font-medium ${f.reporto ? "text-green-800" : "text-red-700"}`}>
                    {f.reporto ? "Reportó" : "Pendiente"}
                  </span>
                </p>
                {f.avisos.length === 0 ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">Sin recordatorios esta semana</p>
                ) : (
                  <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                    {f.avisos.map((a) => (
                      <li key={a.id} className="break-words">
                        {a.prueba && "[Prueba] "}
                        {TIPOS[a.tipo]} · {a.usuario} ·{" "}
                        <span className={a.estado === "error" ? "text-red-700" : undefined}>{ESTADOS[a.estado]}</span> ·{" "}
                        {a.fecha}
                        {a.error && <span className="block text-red-700">{a.error}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={`Recordatorios de ${f.nombre}`}
                  checked={activos[f.id] ?? f.activos}
                  disabled={ocupado}
                  onChange={(ev) => cambiar(f.id, ev.target.checked)}
                  className="size-5 shrink-0 accent-primary"
                />
                {(activos[f.id] ?? f.activos) ? "Recordatorios" : "En pausa"}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
