import { CATEGORIAS, cargarEmpresaEditable, EditorFicha, EncabezadoSeccion, ICONOS, requerirSesion } from "@/modulos/panel";

export default async function FichaPage() {
  const sesion = await requerirSesion();
  const datos = sesion.empresa ? await cargarEmpresaEditable(sesion.empresa.id) : null;

  return (
    <div>
      <EncabezadoSeccion
        titulo="Ficha"
        empresa={sesion.empresa}
        descripcion="Tu presentación, lo que te distingue, dónde operas y en qué categorías apareces."
      />
      {datos ? (
        <EditorFicha inicial={datos} categorias={CATEGORIAS} iconos={ICONOS} />
      ) : (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Tu correo no está ligado a ninguna empresa.
        </p>
      )}
    </div>
  );
}
