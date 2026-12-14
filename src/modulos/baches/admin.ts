// Administración del Mapa de Baches (/panel/baches). Solo para páginas del
// servidor: no se exporta desde index.ts para que la pantalla pública no
// cargue nada del panel.
export { cargarAdminBaches, cargarBachesCsv, cargarOficioGuardado } from "./admin-datos";
export { VistaOficio } from "./vista-oficio";
export { leerMes, mesAnterior } from "./oficio";
export { PESTANAS, VistaAdminBaches, type PestanaBaches } from "./vista-admin";
