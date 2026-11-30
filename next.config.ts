import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Micrositio estático de preorden navideña (public/navidad/index.html)
      { source: "/navidad", destination: "/navidad/index.html" },
    ];
  },
};

export default nextConfig;
