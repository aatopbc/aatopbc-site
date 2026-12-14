import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Logos y fotos del panel de socios: hasta 4 MB por imagen.
      bodySizeLimit: "5mb",
    },
  },
  async redirects() {
    return [
      // La administración del Mapa de Baches vive en el panel (misma sesión).
      { source: "/baches/admin", destination: "/panel/baches", permanent: false },
    ];
  },
  async rewrites() {
    return [
      // Micrositio estático de preorden navideña (public/navidad/index.html)
      { source: "/navidad", destination: "/navidad/index.html" },
    ];
  },
};

export default nextConfig;
