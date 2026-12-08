import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Logos y fotos del panel de socios: hasta 4 MB por imagen.
      bodySizeLimit: "5mb",
    },
  },
  async rewrites() {
    return [
      // Micrositio estático de preorden navideña (public/navidad/index.html)
      { source: "/navidad", destination: "/navidad/index.html" },
    ];
  },
};

export default nextConfig;
