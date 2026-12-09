"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { REGLAS_PILOTO, TIPOS_TRAMO, type EmpresaBolsa, type Tramo, type Zona } from "./datos";
import { enlaceGrupo, estaVencido, textoGrupo } from "./formato";
import { AdministrarSocios, AdministrarZonas } from "./administrar";
import { Dialogo } from "./dialogo";
import { FormularioTramo } from "./formulario";
import { Tarjeta } from "./tarjeta";
import { botonAmarillo, botonBorde, botonClaro, botonVerde, entrada, etiqueta } from "./estilos";

type FiltroEstatus = "activos" | "Disponible" | "todos";
type Ventana = null | "publicar" | "zonas" | "socios" | { compartir: Tramo };

export function TableroBolsa({
  hoy,
  tramos,
  zonas,
  empresa,
  whatsappEmpresa,
  esAdmin,
  empresas,
  verVencidos,
}: {
  hoy: string;
  tramos: Tramo[];
  zonas: Zona[];
  /** La empresa de la sesión; null para la AATOPBC sin empresa. */
  empresa: { id: string; nombre: string } | null;
  whatsappEmpresa: string;
  esAdmin: boolean;
  empresas: EmpresaBolsa[];
  verVencidos: boolean;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const [, refrescar] = useTransition();
  const [ventana, setVentana] = useState<Ventana>(null);
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean } | null>(null);
  const [q, setQ] = useState("");
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [estatus, setEstatus] = useState<FiltroEstatus>("activos");

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const actualizar = (texto: string, error?: boolean) => {
    setAviso({ texto, error });
    refrescar(() => router.refresh());
  };

  const vigentes = tramos.filter((t) => !estaVencido(t.fecha, hoy));
  const contar = (s: Tramo["estatus"]) => vigentes.filter((t) => t.estatus === s).length;
  const opciones = (campo: "origen" | "destino") => [...new Set(tramos.map((t) => t[campo]))].sort();

  const lista = useMemo(() => {
    const buscar = q.trim().toLowerCase();
    return tramos
      .filter((t) => {
        if (!verVencidos && estaVencido(t.fecha, hoy)) return false;
        if (origen && t.origen !== origen) return false;
        if (destino && t.destino !== destino) return false;
        if (estatus === "activos" && t.estatus === "Cerrado") return false;
        if (estatus === "Disponible" && t.estatus !== "Disponible") return false;
        if (
          buscar &&
          ![TIPOS_TRAMO[t.tipo].corto, t.origen, t.destino, t.empresa, t.unidad, t.notas]
            .join(" ")
            .toLowerCase()
            .includes(buscar)
        )
          return false;
        return true;
      })
      .sort((a, b) => (a.fecha + (a.hora ?? "")).localeCompare(b.fecha + (b.hora ?? "")));
  }, [tramos, q, origen, destino, estatus, verVencidos, hoy]);

  const compartir = ventana && typeof ventana === "object" ? ventana.compartir : null;
  const texto = compartir ? textoGrupo(compartir) : "";
  const [copiado, setCopiado] = useState("Copiar texto");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado("Copiado");
    } catch {
      setCopiado("Selecciona y copia el texto");
    }
    setTimeout(() => setCopiado("Copiar texto"), 2000);
  }

  return (
    <div className="bolsa-ancha -mx-6 -my-10 bg-[#eef1ec] text-[#14201a]">
      <header className="border-b-[6px] border-white bg-[#0a6440] px-[max(4vw,16px)] py-[clamp(22px,4vw,40px)] text-white shadow-[0_6px_0_#08502f]">
        <div className="mx-auto max-w-[1240px]">
          <Link href="/panel" className="inline-flex min-h-11 items-center gap-1 text-sm text-[#cfe8da] hover:text-white">
            <ArrowLeft size={14} /> Panel
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div>
              <h1 className="text-[clamp(30px,5vw,46px)] leading-[1.05] font-extrabold text-balance">
                Bolsa de Tramos Vacíos AATOPBC
              </h1>
              <p className="mt-2 max-w-[60ch] text-[#cfe8da]">
                Unidades que van a viajar vacías, de ida a recoger o de regreso. Publica tu tramo o hazle una oferta a quien
                lo publicó.
              </p>
              <div className="mt-3.5 flex gap-6 font-bold">
                {(
                  [
                    ["Disponible", "disponibles"],
                    ["En negociación", "en negociación"],
                    ["Cerrado", "cerrados"],
                  ] as const
                ).map(([s, etiquetaContador]) => (
                  <span key={s}>
                    <b className="block text-[26px] leading-none">{contar(s)}</b>
                    {etiquetaContador}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {esAdmin && (
                <>
                  <button type="button" onClick={() => setVentana("socios")} className={botonClaro}>
                    Empresas del piloto
                  </button>
                  <button type="button" onClick={() => setVentana("zonas")} className={botonClaro}>
                    Administrar zonas
                  </button>
                </>
              )}
              {empresa && (
                <button type="button" onClick={() => setVentana("publicar")} className={botonAmarillo}>
                  + Publicar tramo vacío
                </button>
              )}
            </div>
          </div>
          {!empresa && esAdmin && (
            <p className="mt-3.5 inline-block rounded-lg bg-white/10 px-3 py-2 text-sm">
              Entraste como AATOPBC: puedes ver y eliminar tramos, y administrar zonas y empresas. Publican las empresas.
            </p>
          )}
        </div>
      </header>

      <section aria-label="Filtros" className="mx-auto flex max-w-[1240px] flex-wrap items-end gap-3 px-[max(4vw,16px)] pt-6">
        <label className={`${etiqueta} flex-[2_1_220px]`}>
          Buscar
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Empresa, ciudad, unidad…" className={entrada} />
        </label>
        <label className={`${etiqueta} flex-[1_1_170px]`}>
          Sale de
          <select value={origen} onChange={(e) => setOrigen(e.target.value)} className={entrada}>
            <option value="">Todas</option>
            {opciones("origen").map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className={`${etiqueta} flex-[1_1_170px]`}>
          Llega a
          <select value={destino} onChange={(e) => setDestino(e.target.value)} className={entrada}>
            <option value="">Todas</option>
            {opciones("destino").map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className={`${etiqueta} flex-[1_1_250px]`}>
          Estatus
          <select value={estatus} onChange={(e) => setEstatus(e.target.value as FiltroEstatus)} className={entrada}>
            <option value="activos">Disponibles y en negociación</option>
            <option value="Disponible">Solo disponibles</option>
            <option value="todos">Todos</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input
            type="checkbox"
            checked={verVencidos}
            onChange={(e) => refrescar(() => router.replace(e.target.checked ? `${ruta}?vencidos=1` : ruta, { scroll: false }))}
            className="size-5 accent-[#0a6440]"
          />
          Ver vencidos
        </label>
      </section>

      <main className="mx-auto max-w-[1240px] px-[max(4vw,16px)] pt-6 pb-10">
        {aviso && (
          <p
            role="status"
            className={`mb-4 rounded-lg px-4 py-3 text-sm font-semibold ${aviso.error ? "bg-red-50 text-red-800" : "bg-white text-[#0a6440]"}`}
          >
            {aviso.texto}
          </p>
        )}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-[22px]">
          {lista.length ? (
            lista.map((t) => (
              <Tarjeta
                key={`${t.id}-${t.estatus}`}
                tramo={t}
                hoy={hoy}
                esDueno={t.empresaId === empresa?.id}
                puedeEliminar={t.empresaId === empresa?.id || esAdmin}
                alCompartir={(tr) => setVentana({ compartir: tr })}
                alCambiar={actualizar}
              />
            ))
          ) : (
            <div className="col-span-full rounded-[14px] border-2 border-dashed border-[#d5ddd7] px-4 py-12 text-center text-[#5b6b62]">
              No hay tramos con estos filtros.
              <br />
              ¿Tu unidad va a viajar vacía, de ida o de regreso? Publícala con el botón amarillo.
            </div>
          )}
        </div>
      </main>

      <footer className="bg-[#08502f] px-[max(4vw,16px)] py-[clamp(22px,4vw,40px)] text-[#e3f1e8]">
        <div className="mx-auto max-w-[1240px]">
          <h2 className="mb-3 text-2xl font-bold text-white">Reglas del piloto</h2>
          <ol className="grid max-w-[80ch] list-decimal gap-1.5 pl-6">
            {REGLAS_PILOTO.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </div>
      </footer>

      <Dialogo abierto={ventana === "publicar"} titulo="Publicar tramo vacío" alCerrar={() => setVentana(null)}>
        {empresa && (
          <FormularioTramo
            hoy={hoy}
            zonas={zonas}
            empresa={empresa.nombre}
            whatsapp={whatsappEmpresa}
            alCancelar={() => setVentana(null)}
            alPublicar={(t) => {
              setVentana({ compartir: t });
              actualizar("Listo: tu tramo ya está publicado.");
            }}
          />
        )}
      </Dialogo>

      <Dialogo abierto={!!compartir} titulo="Aviso para el grupo" alCerrar={() => setVentana(null)}>
        <div className="grid gap-3.5 px-5 pt-4 pb-5">
          <p>Este mensaje se abre en WhatsApp ya escrito: elige el grupo de socios y envía.</p>
          <pre className="m-0 rounded-[10px] border border-[#d5ddd7] bg-[#eef1ec] p-3.5 font-[inherit] text-[15px] whitespace-pre-wrap">
            {texto}
          </pre>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button type="button" onClick={copiar} className={botonBorde}>
              {copiado}
            </button>
            <a href={enlaceGrupo(texto)} target="_blank" rel="noopener noreferrer" className={botonVerde}>
              Abrir en WhatsApp
            </a>
          </div>
        </div>
      </Dialogo>

      {esAdmin && (
        <>
          <Dialogo abierto={ventana === "zonas"} titulo="Zonas y ciudades" alCerrar={() => setVentana(null)}>
            <AdministrarZonas
              zonas={zonas}
              alCerrar={() => setVentana(null)}
              alGuardar={(m) => {
                setVentana(null);
                actualizar(m);
              }}
            />
          </Dialogo>
          <Dialogo
            abierto={ventana === "socios"}
            titulo="Empresas del piloto"
            alCerrar={() => {
              setVentana(null);
              refrescar(() => router.refresh());
            }}
          >
            <AdministrarSocios empresas={empresas} />
          </Dialogo>
        </>
      )}
    </div>
  );
}
