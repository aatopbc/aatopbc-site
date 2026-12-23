import Link from "next/link";
import {
  BarChart3,
  Building2,
  BusFront,
  ChevronRight,
  ExternalLink,
  FileCheck,
  FileText,
  History,
  Landmark,
  LogOut,
  MapPin,
  Package,
  Phone,
  Receipt,
  ScrollText,
  ShieldCheck,
  Truck,
  Wallet,
} from "lucide-react";

import { requerirSesion, salir } from "@/modulos/panel";

const socio = [
  { href: "/panel/estado-cuenta", icono: Wallet, titulo: "Estado de cuenta", texto: "Tus cuotas y pagos. Sube aquí tu comprobante." },
  { href: "/panel/documentos", icono: FileCheck, titulo: "Documentos", texto: "Estatutos, Reglamento Interior y Código de Ética." },
  { href: "/panel/datos-fiscales", icono: Receipt, titulo: "Datos fiscales", texto: "RFC, razón social y régimen para tus facturas." },
];

const secciones = [
  { href: "/panel/contacto", icono: Phone, titulo: "Contacto y logo", texto: "Teléfono, WhatsApp, redes, equipo y logo." },
  { href: "/panel/ficha", icono: FileText, titulo: "Ficha", texto: "Descripción, diferenciadores, cobertura y categorías." },
  { href: "/panel/productos", icono: Package, titulo: "Productos", texto: "Agregar, cambiar o quitar experiencias y sus fotos." },
  { href: "/panel/flotilla", icono: BusFront, titulo: "Flotilla", texto: "Tus unidades: tipo, capacidad, placas y si cruzan." },
];

const bolsa = {
  href: "/panel/tramos",
  icono: Truck,
  titulo: "Bolsa de tramos vacíos",
  texto: "Publica tus viajes en vacío o hazle una oferta a otro socio.",
};

const observatorio = {
  href: "/panel/observatorio",
  icono: BarChart3,
  titulo: "Observatorio Turístico",
  texto: "Cada lunes, tus servicios y personas atendidas de la semana anterior.",
};

const tesoreria = {
  href: "/panel/tesoreria",
  icono: Landmark,
  titulo: "Tesorería",
  texto: "Estado de cuenta de cada socio, comprobantes por revisar, pagos y cargos.",
};

const reportes = {
  href: "/panel/tesoreria/reportes",
  icono: ScrollText,
  titulo: "Reportes de Tesorería",
  texto: "Lista de voto, informe para la asamblea y pagos para el contador.",
};

const administracion = [
  tesoreria,
  {
    href: "/panel/admin",
    icono: Building2,
    titulo: "Empresas y accesos",
    texto: "Edita cualquier socio, cambia su correo de acceso, agrégalo, ocúltalo o muéstralo.",
  },
  {
    href: "/panel/admin/historial",
    icono: History,
    titulo: "Historial de cambios",
    texto: "Quién cambió qué y cuándo. Deshaz un cambio o recupera algo que se quitó.",
  },
  {
    href: bolsa.href,
    icono: Truck,
    titulo: "Bolsa de tramos vacíos",
    texto: "Zonas, empresas del piloto y moderación.",
  },
  {
    href: observatorio.href,
    icono: BarChart3,
    titulo: "Observatorio Turístico",
    texto: "Participación semanal, cierres del mes, empresas del piloto y descarga de la base.",
  },
  {
    href: "/panel/flotilla",
    icono: BusFront,
    titulo: "Censo de flotilla",
    texto: "Unidades de todas las empresas por tipo, placas y cruce. Descarga para Excel.",
  },
  {
    href: "/panel/baches",
    icono: MapPin,
    titulo: "Mapa de baches",
    texto: "Aprueba operadores, manda su PIN por WhatsApp y limpia baches falsos o duplicados.",
  },
];

export default async function PanelPage() {
  const sesion = await requerirSesion();

  return (
    <div>
      <p className="text-sm text-muted-foreground">Entraste como {sesion.email}</p>
      <h1 className="mt-1 font-heading text-fluid-2xl text-foreground">
        {sesion.empresa?.nombre ?? (sesion.esAdmin ? "Administración AATOPBC" : sesion.esTesoreria ? "Tesorería AATOPBC" : sesion.esConsejo ? "Consejo AATOPBC" : "AATOPBC")}
      </h1>

      <div className="mt-4 flex flex-wrap gap-3">
        {sesion.empresa && (
          <Link
            href={`/socios/${sesion.empresa.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground hover:border-primary/40"
          >
            Ver mi página en el sitio <ExternalLink size={14} />
          </Link>
        )}
        {sesion.esAdmin && (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
            <ShieldCheck size={14} /> Administrador
          </span>
        )}
      </div>

      {sesion.empresa ? (
        <section className="mt-10">
          <h2 className="text-base font-semibold text-foreground">¿Qué quieres actualizar?</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              // Los colaboradores no ven la cobranza: solo Documentos.
              ...(sesion.esColaborador ? socio.filter((s) => s.href === "/panel/documentos") : socio),
              ...(sesion.enObservatorio ? [observatorio] : []),
              ...secciones,
              ...(sesion.enBolsa ? [bolsa] : []),
            ].map(({ href, icono: Icono, titulo, texto }) => {
              const contenido = (
                <>
                  <Icono size={18} className="text-primary" />
                  <p className="mt-2 flex items-center justify-between text-sm font-semibold text-foreground">
                    {titulo} {href && <ChevronRight size={16} className="text-muted-foreground" />}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{texto}</p>
                </>
              );
              return (
                <li key={titulo}>
                  {href ? (
                    <Link
                      href={href}
                      className="block h-full rounded-xl border border-border bg-background p-4 transition-colors hover:border-primary/50"
                    >
                      {contenido}
                    </Link>
                  ) : (
                    <div className="h-full rounded-xl border border-dashed border-border p-4 opacity-70">{contenido}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <>
          {sesion.esAdmin || sesion.esConsejo ? (
            <ul className="mt-8 space-y-3">
              {(sesion.esAdmin ? administracion : sesion.esTesoreria ? [tesoreria] : [reportes]).map(({ href, icono: Icono, titulo, texto }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-4 hover:border-primary/50"
                  >
                    <span className="flex items-start gap-3">
                      <Icono size={18} className="mt-0.5 shrink-0 text-primary" />
                      <span>
                        <span className="block text-sm font-semibold text-foreground">{titulo}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{texto}</span>
                      </span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Tu correo no está ligado a ninguna empresa. Escribe a info@aatopbc.com.
            </p>
          )}
        </>
      )}

      <form action={salir} className="mt-10">
        <button
          type="submit"
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <LogOut size={14} /> Cerrar sesión
        </button>
      </form>
    </div>
  );
}
