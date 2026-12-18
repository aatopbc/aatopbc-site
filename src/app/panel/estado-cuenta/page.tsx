import { cargarEstadoCuenta, hoyEnTijuana, VistaEstadoCuenta } from "@/modulos/cobranza";
import { EncabezadoSeccion, requerirSesion } from "@/modulos/panel";

export default async function EstadoCuentaPage() {
  const sesion = await requerirSesion();
  const datos = sesion.empresa ? await cargarEstadoCuenta(sesion.empresa.id) : null;

  return (
    <div>
      <EncabezadoSeccion
        titulo="Estado de cuenta"
        empresa={null}
        descripcion="Tus cuotas, tus pagos y tu situación como socio."
      />
      {datos ? (
        <VistaEstadoCuenta datos={datos} hoy={hoyEnTijuana()} puedeSubir={!sesion.comoAdmin} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
