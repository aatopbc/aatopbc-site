import { Navbar } from "@/compartido/navbar";
import { Footer } from "@/compartido/footer";

// Layout común de todas las páginas del sitio: navbar arriba y pie abajo.
// Las páginas dentro de app/(sitio)/ solo ponen su propio <main>.
export default function SitioLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
