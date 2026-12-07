import { ConfirmarDesdeFragmento } from "@/modulos/panel/confirmar-fragmento";

import { confirmarEntrada } from "@/modulos/panel";

// El enlace del correo llega aquí. No se inicia sesión al abrir la página,
// sino al presionar el botón: algunos correos (Outlook, antivirus) abren los
// enlaces solos para revisarlos y gastarían el enlace antes que la persona.
//
// Acepta los dos formatos de enlace de Supabase:
//   ?token_hash=…&type=email  (plantilla propia, requiere SMTP propio)
//   ?code=…                   (plantilla estándar, flujo PKCE)
//   #access_token=…          (plantilla estándar, flujo implicit: el que usamos)
export default async function ConfirmarPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; code?: string }>;
}) {
  const { token_hash, type, code } = await searchParams;
  const valido = Boolean(token_hash || code);

  return (
    <div className="mx-auto max-w-md rounded-xl border border-border bg-background p-6 text-center">
      <h1 className="font-heading text-fluid-xl text-foreground">Bienvenido al panel</h1>
      {valido ? (
        <form action={confirmarEntrada} className="mt-6">
          {token_hash && <input type="hidden" name="token_hash" value={token_hash} />}
          {token_hash && <input type="hidden" name="type" value={type ?? "email"} />}
          {code && <input type="hidden" name="code" value={code} />}
          <button
            type="submit"
            className="w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Entrar al panel
          </button>
        </form>
      ) : (
        // Plantilla estándar con flujo implicit: la sesión viene en #access_token=…
        <ConfirmarDesdeFragmento />
      )}
    </div>
  );
}
