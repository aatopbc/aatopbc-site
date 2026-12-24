import type { Metadata } from "next";
import Link from "next/link";

import { cargarCaptura, cargarSecretaria, VistaSecretaria, VistaSocio, VISTAS_SOCIO, type Pestana } from "@/modulos/observatorio";
import { requerirSesion } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Observatorio Turístico — AATOPBC",
  robots: { index: false, follow: false },
};

// El envío de prueba de los recordatorios manda varios correos en una acción.
export const maxDuration = 60;

type Params = { vista?: string; semana?: string; mes?: string };

export default async function ObservatorioPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sesion = await requerirSesion();
  const params = await searchParams;

  // Una empresa habilitada, o un administrador que captura por ella.
  if (sesion.empresa && sesion.enObservatorio) {
    const datos = await cargarCaptura(sesion.empresa.id, params);
    const vista = (VISTAS_SOCIO as readonly string[]).includes(params.vista ?? "") ? (params.vista as Pestana) : "semana";
    return <VistaSocio datos={datos} vista={vista} />;
  }

  // La Secretaría (administrador sin empresa elegida).
  if (sesion.esAdmin && !sesion.empresa) {
    const datos = await cargarSecretaria(params).catch((error: unknown) => {
      // Sin la migración en Supabase, las tablas obs_* no existen.
      if (/obs_\w+/.test(String(error))) return null;
      throw error;
    });
    if (datos) return <VistaSecretaria datos={datos} />;
    return (
      <div>
        <h1 className="font-heading text-fluid-2xl text-foreground">Observatorio Turístico</h1>
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Falta activar el Observatorio en Supabase: corre{" "}
          <code>supabase/migrations/20261213000000_observatorio.sql</code> en el SQL Editor (ver{" "}
          <code>supabase/LEEME.md</code>).
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-heading text-fluid-2xl text-foreground">Observatorio Turístico</h1>
      <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        {sesion.comoAdmin
          ? `${sesion.empresa?.nombre} no está habilitada en el Observatorio. Vuelve a administración y habilítala desde el Observatorio.`
          : "Tu empresa todavía no está habilitada en el Observatorio. Si quieres participar, escribe a info@aatopbc.com."}
      </p>
      <Link href="/panel" className="mt-6 inline-block text-sm text-primary hover:underline">
        Volver al panel
      </Link>
    </div>
  );
}
