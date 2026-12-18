import { cargarDatosFiscales, FormularioFiscal } from "@/modulos/cobranza";
import { EncabezadoSeccion, requerirTitular } from "@/modulos/panel";

export default async function DatosFiscalesPage() {
  // Los colaboradores no ven la cobranza (la base tampoco se la muestra).
  const sesion = await requerirTitular();
  const datos = sesion.empresa ? await cargarDatosFiscales(sesion.empresa.id) : null;

  return (
    <div>
      <EncabezadoSeccion
        titulo="Datos fiscales"
        empresa={null}
        descripcion="Con estos datos la Tesorería emite tus facturas (CFDI 4.0). Cópialos de tu Constancia de Situación Fiscal."
      />
      {sesion.empresa ? (
        <FormularioFiscal inicial={datos} correoSugerido={sesion.comoAdmin ? "" : sesion.email} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
