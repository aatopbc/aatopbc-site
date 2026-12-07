import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Solo corre en /panel. Renueva la sesión de Supabase (cookies) y manda a
// /panel/entrar a quien no tenga sesión. Es una revisión rápida: cada página
// y cada acción del panel vuelve a comprobar la sesión (src/modulos/panel/sesion.ts).

const PUBLICAS = ["/panel/entrar", "/panel/auth"];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const llave = process.env.NEXT_PUBLIC_SUPABASE_KEY;
  if (!url || !llave) return NextResponse.next();

  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(url, llave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (porGuardar) => {
        for (const { name, value } of porGuardar) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of porGuardar) {
          respuesta.cookies.set(name, value, options);
        }
      },
    },
  });

  // getUser() valida el token con Supabase y lo renueva si hace falta.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ruta = request.nextUrl.pathname;
  const esPublica = PUBLICAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));

  if (!user && !esPublica) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/panel/entrar";
    destino.search = "";
    const redireccion = NextResponse.redirect(destino);
    for (const c of respuesta.cookies.getAll()) redireccion.cookies.set(c);
    return redireccion;
  }

  respuesta.headers.set("X-Robots-Tag", "noindex, nofollow");
  return respuesta;
}

export const config = {
  matcher: ["/panel", "/panel/:path*"],
};
