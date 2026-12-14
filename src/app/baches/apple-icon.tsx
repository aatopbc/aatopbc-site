// Ícono de "Agregar a pantalla de inicio" en iPhone para /baches (el resto del
// sitio conserva src/app/apple-icon.png).

import { iconoBaches } from "@/modulos/baches/icono";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return iconoBaches(180);
}
