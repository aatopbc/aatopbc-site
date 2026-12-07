export type Categoria =
  | "Enoturismo"
  | "Corporativo / Incentivos"
  | "Reuniones / Congresos"
  | "Cultural / Histórico"
  | "Turismo de Lujo"
  | "Agencias de Viajes"
  | "Wellness"
  | "Bodas Destino"
  | "Aventura / Naturaleza"
  | "Transporte";

export const categorias: { id: Categoria; icono: string; color: string; imagen?: string }[] = [
  { id: "Enoturismo", icono: "wine", color: "#722F37", imagen: "/images/categorias/enoturismo.jpg" },
  { id: "Corporativo / Incentivos", icono: "briefcase", color: "#1B3A5C", imagen: "/images/categorias/corporativo-incentivos.jpg" },
  { id: "Reuniones / Congresos", icono: "mic", color: "#3D5A80", imagen: "/images/categorias/reuniones-congresos.jpg" },
  { id: "Cultural / Histórico", icono: "landmark", color: "#8B6914", imagen: "/images/categorias/cultural-historico.jpg" },
  { id: "Turismo de Lujo", icono: "gem", color: "#4A4A4A", imagen: "/images/categorias/turismo-de-lujo.jpg" },
  { id: "Agencias de Viajes", icono: "plane", color: "#2E86AB", imagen: "/images/categorias/agencias-de-viajes.jpg" },
  { id: "Wellness", icono: "heart", color: "#5C6B3C", imagen: "/images/categorias/wellness.jpg" },
  { id: "Bodas Destino", icono: "heart-handshake", color: "#B5838D", imagen: "/images/categorias/bodas-destino.jpg" },
  { id: "Aventura / Naturaleza", icono: "mountain", color: "#6B8F3C", imagen: "/images/categorias/aventura-naturaleza.jpg" },
  { id: "Transporte", icono: "bus", color: "#555555", imagen: "/images/categorias/transporte.jpg" },
];
