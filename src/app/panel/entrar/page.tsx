import { redirect } from "next/navigation";

import { FormularioEntrar, obtenerSesion } from "@/modulos/panel";

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await obtenerSesion()) redirect("/panel");
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-md">
      <h1 className="font-heading text-fluid-2xl text-foreground">Entrar al panel</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Aquí cada empresa socia actualiza sus datos de contacto, su ficha y sus productos en
        aatopbc.com. No necesitas contraseña: te enviamos un enlace a tu correo.
      </p>
      {error === "navegador" && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          No pudimos abrir tu sesión. Abre el enlace en el mismo navegador donde lo pediste, o
          pide uno nuevo.
        </p>
      )}
      {error === "enlace" && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          El enlace ya se usó o venció. Pide uno nuevo.
        </p>
      )}
      <div className="mt-6">
        <FormularioEntrar />
      </div>
    </div>
  );
}
