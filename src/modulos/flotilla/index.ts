// Módulo Censo de flotilla (/panel/flotilla). servidor.ts solo se usa desde el
// servidor; las reglas de acceso viven en Supabase
// (supabase/migrations/20261224000000_flotilla.sql).
export { cargarCenso, cargarFlotilla } from "./servidor";
export { obtenerTotalesFlotilla } from "./publico";
export { FlotillaEnConjunto } from "./totales";
export { VistaAatopbc } from "./vista-aatopbc";
export { VistaEmpresa } from "./vista-empresa";
export { TIPOS_UNIDAD } from "./datos";
