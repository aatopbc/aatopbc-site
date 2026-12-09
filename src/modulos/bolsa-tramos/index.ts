// Módulo Bolsa de Tramos Vacíos (/panel/tramos). servidor.ts solo se usa
// desde el servidor; las reglas de acceso viven en Supabase
// (supabase/migrations/20261210000000_bolsa_tramos.sql).
export { cargarBolsa } from "./servidor";
export { TableroBolsa } from "./tablero";
export { overpass } from "./fuente";
