// Módulo Panel: acceso de las empresas socias para editar su información.
// sesion.ts solo se importa desde el servidor (páginas de src/app/panel).
export { obtenerSesion, requerirSesion, type Sesion } from "./sesion";
export { confirmarEntrada, salir } from "./acciones";
export { FormularioEntrar } from "./formulario-entrar";
