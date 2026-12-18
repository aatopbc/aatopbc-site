import { cargarDocumentos, ListaDocumentos } from "@/modulos/cobranza";
import { EncabezadoSeccion, requerirSesion } from "@/modulos/panel";

export default async function DocumentosPage() {
  const sesion = await requerirSesion();
  const documentos = sesion.empresa ? await cargarDocumentos(sesion.empresa.id) : [];

  return (
    <div>
      <EncabezadoSeccion
        titulo="Documentos"
        empresa={null}
        descripcion="Estatutos, Reglamento Interior y Código de Ética de la AATOPBC."
      />
      {sesion.empresa ? (
        <ListaDocumentos documentos={documentos} puedeAceptar={!sesion.comoAdmin && !sesion.esColaborador} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
