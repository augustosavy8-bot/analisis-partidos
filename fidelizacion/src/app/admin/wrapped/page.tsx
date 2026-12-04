import { requerirSuperadmin } from "@/lib/admin";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { fechaHora } from "@/lib/panel";
import { Tarjeta, Titulo } from "@/components/Panel";

export const metadata = { title: "Wrapped" };

type Vista = { local_id: string; email: string; primera_vez: string; ultima_vez: string; veces: number; historias: number; vio_hasta: number };

const ZONA = "America/Argentina/Buenos_Aires";

/** Quién abrió el Wrapped 2026 de cada local y hasta dónde llegó (las visitas de superadmin no cuentan). */
export default async function WrappedAdmin() {
  await requerirSuperadmin();
  const db = crearClienteAdmin();
  const [{ data, error }, { data: locales }] = await Promise.all([
    db.rpc("admin_wrapped_vistas"),
    db.from("locales").select("id, nombre").eq("activo", true).order("nombre"),
  ]);
  if (error) throw new Error(error.message);
  const vistas = (data ?? []) as Vista[];
  const porLocal = new Map<string, Vista[]>();
  for (const v of vistas) porLocal.set(v.local_id, [...(porLocal.get(v.local_id) ?? []), v]);
  const lista = locales ?? [];
  const abrieron = lista.filter((l) => porLocal.has(l.id)).length;
  const enteros = lista.filter((l) => porLocal.get(l.id)?.some((v) => v.vio_hasta >= v.historias)).length;
  // Primero los que lo abrieron (el más reciente arriba), después los que no.
  const orden = [...lista].sort((a, b) => ultima(porLocal.get(b.id)).localeCompare(ultima(porLocal.get(a.id))));

  return (
    <>
      <Titulo>Wrapped 2026</Titulo>
      <p className="-mt-3 mb-5 text-sm text-stone-500">
        Quién abrió su Wrapped y hasta qué historia llegó. Tus visitas como superadmin no cuentan.
      </p>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span className="text-4xl font-bold tabular-nums">
          {abrieron}
          <span className="text-xl text-stone-400">/{lista.length}</span>
        </span>
        <span className="text-sm text-stone-500">
          locales lo abrieron · {enteros} lo {enteros === 1 ? "vio" : "vieron"} entero
        </span>
      </div>
      <Tarjeta className="!p-0 overflow-hidden">
        <ul className="divide-y divide-stone-100">
          {orden.map((l) => {
            const vs = porLocal.get(l.id);
            return (
              <li key={l.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{l.nombre}</p>
                  {vs?.map((v) => (
                    <p key={v.email} className="mt-0.5 text-xs text-stone-500">
                      {v.email} · lo abrió {v.veces === 1 ? "1 vez" : `${v.veces} veces`} · primera {fechaHora(v.primera_vez, ZONA)}
                      {v.veces > 1 && ` · última ${fechaHora(v.ultima_vez, ZONA)}`}
                    </p>
                  ))}
                </div>
                <Estado vistas={vs} />
              </li>
            );
          })}
        </ul>
      </Tarjeta>
    </>
  );
}

const ultima = (vs?: Vista[]) => (vs ?? []).reduce((m, v) => (v.ultima_vez > m ? v.ultima_vez : m), "");

function Estado({ vistas }: { vistas?: Vista[] }) {
  if (!vistas?.length) return <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-500">No lo abrió</span>;
  const mejor = vistas.reduce((a, b) => (b.vio_hasta / b.historias > a.vio_hasta / a.historias ? b : a));
  if (mejor.vio_hasta >= mejor.historias) {
    return <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Lo vio entero</span>;
  }
  return (
    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
      Llegó a la {mejor.vio_hasta} de {mejor.historias}
    </span>
  );
}
