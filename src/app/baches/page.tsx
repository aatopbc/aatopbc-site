import { obtenerDatos } from "@/compartido/datos-sitio";
import { PantallaBaches } from "@/modulos/baches";

export default async function BachesPage() {
  // Empresas socias para el formulario de registro. Si Supabase falla, el
  // mapa se muestra igual y el formulario queda solo con "Otra".
  const empresas = await obtenerDatos()
    .then((d) => d.socios.map((s) => s.nombre))
    .catch(() => [] as string[]);

  // WhatsApp de la AATOPBC para dudas (10 dígitos). Sin él, no se muestra.
  const contacto = /^[0-9]{10}$/.test(process.env.ADMIN_WHATSAPP ?? "") ? process.env.ADMIN_WHATSAPP! : null;

  return (
    <main>
      <PantallaBaches empresas={empresas} contacto={contacto} />
    </main>
  );
}
