import { Hero, PorQueAatopbc, Contacto } from "@/modulos/inicio";
import { Destinos } from "@/modulos/destinos";
import { Categorias } from "@/modulos/categorias";
import { Catalogo } from "@/modulos/catalogo";
import { MesaDirectiva } from "@/modulos/mesa-directiva";
import { Directorio } from "@/modulos/socios";

// Página de inicio: el orden de las secciones se controla aquí.
export default function Home() {
  return (
    <main>
      <Hero />
      <Destinos />
      <Categorias />
      <Catalogo />
      <PorQueAatopbc />
      <MesaDirectiva />
      <Directorio />
      <Contacto />
    </main>
  );
}
