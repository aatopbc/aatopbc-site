import type { Metadata } from "next";

import { cargarCenso, cargarFlotilla, VistaAatopbc, VistaEmpresa } from "@/modulos/flotilla";
import { EncabezadoSeccion, requerirSesion } from "@/modulos/panel";

export const metadata: Metadata = {
  title: "Flotilla — AATOPBC",
  robots: { index: false, follow: false },
};

export default async function FlotillaPage() {
  const { empresa, esAdmin } = await requerirSesion();

  // La AATOPBC (administrador sin empresa elegida) ve el censo completo.
  if (esAdmin && !empresa) {
    return (
      <div>
        <EncabezadoSeccion
          titulo="Censo de flotilla"
          empresa={null}
          descripcion="Las unidades de todas las empresas. El detalle por empresa es interno: en el sitio público solo salen los totales en conjunto."
        />
        <VistaAatopbc empresas={await cargarCenso()} />
      </div>
    );
  }

  return (
    <div>
      {/* Sin el enlace a la página pública: ahí no sale la flotilla de cada empresa. */}
      <EncabezadoSeccion
        titulo="Flotilla"
        empresa={null}
        descripcion="Tus unidades, para el censo de la AATOPBC. El detalle solo lo ven tu empresa y la asociación; en el sitio público solo salen los totales de todas las empresas juntas."
      />
      {empresa ? (
        <VistaEmpresa key={empresa.id} unidades={await cargarFlotilla(empresa.id)} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
