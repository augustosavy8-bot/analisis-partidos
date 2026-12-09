import { Mascota } from "@/components/app/Mascota";
import { claseBoton } from "@/components/app/Boton";
import type { requerirLocal } from "@/lib/panel";
import { saludoPendiente } from "@/lib/saludos";
import { cerrarSaludo } from "./saludo-actions";

type Admin = Awaited<ReturnType<typeof requerirLocal>>["admin"];

/** El saludo del equipo de Point para este comercio, si hay uno sin leer (ver lib/saludos). */
export async function Saludo({ admin, localId, userId, slug }: { admin: Admin; localId: string; userId: string; slug: string }) {
  const saludo = await saludoPendiente(admin, localId, userId);
  if (!saludo) return null;
  return <TarjetaSaludo titulo={saludo.titulo} texto={saludo.texto} accion={cerrarSaludo.bind(null, slug, saludo.id)} />;
}

export function TarjetaSaludo({ titulo, texto, accion }: { titulo: string; texto: string; accion: () => Promise<void> }) {
  return (
    <section className="relative mb-4 overflow-hidden rounded-pt-card bg-pt-accent-soft p-4 shadow-pt-ui ring-1 ring-pt-accent/25">
      <span aria-hidden className="pointer-events-none absolute -right-8 -top-10 size-24 rounded-full bg-pt-accent/20" />
      <span aria-hidden className="pointer-events-none absolute right-3 top-3 size-2 rounded-full bg-[#FF5FA2]" />
      <span aria-hidden className="pointer-events-none absolute right-9 top-2 size-1.5 rounded-full bg-[#E6633A]" />
      <span aria-hidden className="pointer-events-none absolute right-5 top-8 size-1.5 rounded-full bg-[#3B82F6]" />
      <div className="relative flex items-start gap-3">
        <Mascota estado="cumple" tamaño={76} className="-my-1" />
        <div className="min-w-0 flex-1">
          <h2 className="pt-app-seccion pr-6 text-pt-ink">{titulo}</h2>
          <p className="mt-1 whitespace-pre-line pt-app-texto text-pt-ink-2">{texto}</p>
          <form action={accion}>
            <button type="submit" className={claseBoton("primario", "sm", "mt-3")}>
              ¡Gracias!
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
