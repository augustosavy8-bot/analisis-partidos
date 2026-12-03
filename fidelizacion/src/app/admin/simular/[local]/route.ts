import { NextResponse, type NextRequest } from "next/server";
import { requerirSuperadmin } from "@/lib/admin";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { COOKIE_DISPOSITIVO, COOKIE_TOQUE, clienteDesdeToken, opcionesCookie } from "@/lib/dispositivo";
import { DURACION_TOQUE_PENDIENTE, aplicarToque, firmarToquePendiente, urlResultado, type Toque } from "@/lib/toque";

export const dynamic = "force-dynamic";

/**
 * Simulador de toque, sólo para el superadmin: /admin/simular/<local> hace en este
 * celular lo mismo que apoyar el llavero del local (suma un punto, o confirma un canje
 * pendiente, y habilita el canje al toque). Sirve para probar sin el chip en producción,
 * donde los links fijos (modo prueba) están apagados. Usa a la primera persona activa
 * del equipo del local.
 */
export async function GET(req: NextRequest, { params }: RouteContext<"/admin/simular/[local]">) {
  await requerirSuperadmin();
  const { local: slug } = await params;
  const ir = (ruta: string) => NextResponse.redirect(new URL(ruta, req.url), 303);

  const { data } = await crearClienteAdmin()
    .from("locales")
    .select("id, slug, activo, mozos(id, activo, created_at)")
    .eq("slug", slug)
    .maybeSingle();
  const local = data as { id: string; slug: string; activo: boolean; mozos: { id: string; activo: boolean; created_at: string }[] } | null;
  if (!local?.activo) return ir("/aviso?m=local_inactivo");
  const mozo = local.mozos.filter((m) => m.activo).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  if (!mozo) return ir("/aviso?m=chip_sin_mozo");

  const toque: Toque = { localId: local.id, localSlug: local.slug, mozoId: mozo.id, chipId: null, origen: "qr" };
  const cliente = await clienteDesdeToken(req.cookies.get(COOKIE_DISPOSITIVO)?.value);
  if (!cliente) {
    // Este celular todavía no tiene tarjetas: como en el primer toque real, al registro.
    const res = ir(`/registro?l=${local.slug}`);
    res.cookies.set(COOKIE_TOQUE, firmarToquePendiente(toque), opcionesCookie(DURACION_TOQUE_PENDIENTE));
    return res;
  }
  return ir(urlResultado(local.slug, await aplicarToque(cliente.clienteId, toque)));
}
