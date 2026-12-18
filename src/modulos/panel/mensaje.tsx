/** Aviso verde (listo) o rojo (error) arriba de una sección del panel. */
export function Mensaje({ texto, error = false }: { texto: string; error?: boolean }) {
  return (
    <p
      role="status"
      className={`mb-4 rounded-lg px-4 py-3 text-sm ${error ? "bg-red-50 text-red-800" : "bg-green-50 text-green-900"}`}
    >
      {texto}
    </p>
  );
}

const LISTOS: Record<string, string> = {
  acceso: "Listo: el correo de acceso quedó cambiado. El correo anterior ya no puede entrar.",
  "sin-cambios": "Ese ya era su correo de acceso.",
  colaborador: "Listo: el colaborador ya puede pedir su enlace en aatopbc.com/panel.",
  "colaborador-quitado": "Listo: ese colaborador ya no puede entrar al panel.",
  empresa: "Listo: los cambios ya están publicados.",
  nueva: "Empresa agregada. Está oculta: complétala con «Editar su información» y después hazla visible.",
  deshecho: "Listo: el cambio se deshizo y el sitio ya se actualizó.",
};

const ERRORES: Record<string, string> = {
  correo: "Escribe un correo válido.",
  "correo-usado": "Ese correo ya tiene acceso al panel: lo usa otra empresa o un administrador.",
  acceso: "No se pudo cambiar el correo de acceso. Inténtalo de nuevo en un momento.",
  "colaboradores-limite": "Cada empresa puede tener hasta 3 colaboradores. Quita uno para agregar otro.",
  colaborador: "No se pudo guardar el colaborador. Inténtalo de nuevo en un momento.",
  nombre: "Escribe el nombre completo de la empresa.",
  "nombre-usado": "Ya existe una empresa con ese nombre.",
  empresa: "No se pudo guardar. Inténtalo de nuevo en un momento.",
  deshacer: "No se pudo deshacer este cambio. Inténtalo de nuevo o revisa si ya se había deshecho.",
};

/** Mensaje según ?ok=… o ?error=… en la dirección de una página de administración. */
export function MensajeAdmin({ ok, error }: { ok?: string; error?: string }) {
  if (error && ERRORES[error]) return <Mensaje texto={ERRORES[error]} error />;
  if (ok && LISTOS[ok]) return <Mensaje texto={LISTOS[ok]} />;
  return null;
}
