import { cargarEmpresaEditable, CIUDADES, EditorContacto, EncabezadoSeccion, requerirSesion } from "@/modulos/panel";

export default async function ContactoPage() {
  const sesion = await requerirSesion();
  const datos = sesion.empresa ? await cargarEmpresaEditable(sesion.empresa.id) : null;

  return (
    <div>
      <EncabezadoSeccion
        titulo="Contacto y logo"
        empresa={sesion.empresa}
        descripcion="Lo que guardes aquí se publica al momento en el directorio y en tu página."
      />
      {datos ? (
        <EditorContacto inicial={datos} ciudades={CIUDADES} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
