import { ImageResponse } from "next/og";

// Ícono del Mapa de Baches para la pantalla de inicio (PWA y iPhone): fondo
// azul AATOPBC y un pin rojo de "Bache aquí". Se dibuja en el build, sin
// archivos de imagen. Todo queda dentro del 60 % central para que Android
// pueda recortarlo en círculo o gota ("maskable").

export function iconoBaches(tamano: number): ImageResponse {
  const pin = Math.round(tamano * 0.46);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#1B3A5C",
        }}
      >
        <svg width={pin} height={pin} viewBox="0 0 24 24">
          <path
            d="M12 1.5C7.6 1.5 4.5 4.7 4.5 9c0 5.6 7.5 13.5 7.5 13.5S19.5 14.6 19.5 9c0-4.3-3.1-7.5-7.5-7.5z"
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          <ellipse cx="12" cy="9" rx="3.6" ry="2.4" fill="#111111" />
        </svg>
        <div
          style={{
            marginTop: Math.round(tamano * 0.03),
            color: "#FFFFFF",
            fontSize: Math.round(tamano * 0.11),
            fontWeight: 700,
            letterSpacing: Math.round(tamano * 0.006),
          }}
        >
          BACHES
        </div>
      </div>
    ),
    { width: tamano, height: tamano },
  );
}
