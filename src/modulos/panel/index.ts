// Módulo Panel: acceso de las empresas socias para editar su información.
// sesion.ts y datos-panel.ts solo se usan desde el servidor (páginas de src/app/panel).
export { obtenerSesion, requerirAdmin, requerirConsejo, requerirSesion, requerirTesoreria, requerirTitular, type Sesion } from "./sesion";
export { cargarEmpresaEditable } from "./datos-panel";
export { confirmarEntrada, salir } from "./acciones";
export { CATEGORIAS, CIUDADES, ICONOS } from "./validacion";
export { FormularioEntrar } from "./formulario-entrar";
export { EncabezadoSeccion } from "./encabezado";
export { EditorContacto } from "./editor-contacto";
export { EditorFicha } from "./editor-ficha";
export { cargarProducto, cargarProductos } from "./datos-panel";
export { EditorProducto } from "./editor-producto";
export { ListaProductos } from "./lista-productos";
// Administración (/panel/admin)
export { cargarEmpresaAdmin, cargarEmpresasAdmin, cargarAccesos, cargarHistorial } from "./datos-admin";
export {
  administrarEmpresa,
  agregarColaborador,
  dejarDeAdministrar,
  guardarAcceso,
  guardarEmpresaAdmin,
  quitarColaborador,
} from "./admin";
export { ListaHistorial } from "./lista-historial";
export { FormularioEmpresaNueva } from "./formulario-empresa-nueva";
export { Mensaje, MensajeAdmin } from "./mensaje";
