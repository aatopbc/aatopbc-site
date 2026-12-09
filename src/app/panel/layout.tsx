import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Panel de socios — AATOPBC",
  robots: { index: false, follow: false },
};

// El panel no lleva el menú ni el pie del sitio público.
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-muted/30">
      <header className="border-b border-border bg-background">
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
      {/* La Bolsa de Tramos (.bolsa-ancha) ocupa todo el ancho. */}
      <main className="mx-auto max-w-3xl px-6 py-10 has-[.bolsa-ancha]:max-w-none">{children}</main>
    </div>
  );
}
