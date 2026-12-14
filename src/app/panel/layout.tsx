import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { dejarDeAdministrar, obtenerSesion } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Panel de socios — AATOPBC",
  robots: { index: false, follow: false },
};

// El panel no lleva el menú ni el pie del sitio público.
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const sesion = await obtenerSesion();

  return (
    <div className="min-h-dvh bg-muted/30 print:bg-white">
      {/* Al imprimir (oficio de baches) solo sale el contenido. */}
      <header className="border-b border-border bg-background print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/panel" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-aatopbc.png" alt="AATOPBC" className="h-9 w-auto" />
            <span className="text-sm font-semibold text-foreground">Panel de socios</span>
          </Link>
          <Link href="/" className="text-sm text-muted-foreground hover:text-primary">
            Ir al sitio
          </Link>
        </div>
      </header>
      {sesion?.comoAdmin && sesion.empresa && (
        <div className="border-b border-amber-200 bg-amber-50 print:hidden">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-6 py-2.5 text-sm text-amber-900">
            <p className="flex items-center gap-1.5">
              <ShieldCheck size={15} className="shrink-0" />
              Estás editando <strong>{sesion.empresa.nombre}</strong> como administrador.
            </p>
            <form action={dejarDeAdministrar}>
              <button type="submit" className="cursor-pointer font-semibold underline-offset-2 hover:underline">
                Volver a administración
              </button>
            </form>
          </div>
        </div>
      )}
      {/* La Bolsa de Tramos (.bolsa-ancha) ocupa todo el ancho. */}
      <main className="mx-auto max-w-3xl px-6 py-10 has-[.bolsa-ancha]:max-w-none print:max-w-none print:p-0">
        {children}
      </main>
    </div>
  );
}
