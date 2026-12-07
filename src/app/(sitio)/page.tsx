import { Hero, PorQueAatopbc, Contacto } from "@/modulos/inicio";
import { Destinos } from "@/modulos/destinos";
import { Categorias } from "@/modulos/categorias";
import { Catalogo } from "@/modulos/catalogo";
import { MesaDirectiva } from "@/modulos/mesa-directiva";
import { Directorio } from "@/modulos/socios";
import { obtenerDatos, slugsPorNombre } from "@/compartido/datos-sitio";

// Página de inicio: el orden de las secciones se controla aquí.
export default async function Home() {
  const datos = await obtenerDatos();
  const slugs = slugsPorNombre(datos);

  return (
    <main>
      <Hero />
      <Destinos />
      <Categorias />
      <Catalogo productos={datos.productos} slugs={slugs} />
      <PorQueAatopbc />
      <MesaDirectiva />
      <Directorio socios={datos.socios} slugs={slugs} />
      <Contacto />
    </main>
  );
}
