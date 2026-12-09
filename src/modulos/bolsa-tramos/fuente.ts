import localFont from "next/font/local";

// Overpass (familia Highway Gothic, la de los letreros de carretera).
export const overpass = localFont({
  src: [
    { path: "../../../public/fonts/overpass-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../../public/fonts/overpass-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../../public/fonts/overpass-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../../public/fonts/overpass-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  display: "swap",
});
