// Administración del Mapa de Baches (/panel/baches). Solo para páginas del
// servidor: no se exporta desde index.ts para que la pantalla pública no
// cargue nada del panel.
export { cargarAdminBaches, cargarBachesCsv } from "./admin-datos";
export { PESTANAS, VistaAdminBaches, type PestanaBaches } from "./vista-admin";
