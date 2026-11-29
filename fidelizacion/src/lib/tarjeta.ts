import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import type { MotivoMovimiento, TipoMovimiento } from "@/lib/movimientos";
import type { Promo } from "@/lib/promos";
import type { ParaPremio } from "@/lib/socios";

export type Premio = { id: string; nombre: string; descripcion: string | null; puntos_necesarios: number; para: ParaPremio };
export type Movimiento = {
  id: string;
  tipo: TipoMovimiento;
  puntos: number;
  motivo: MotivoMovimiento;
  detalle: string | null;
  /** Nombre del premio, si es un canje. */
  premio: string | null;
  origen: "nfc" | "qr";
  created_at: string;
  mozo: string | null;
};

/** Todos los premios activos del local. La tarjeta de un cliente usa premiosPara (los de su grupo). */
export async function premiosDelLocal(localId: string): Promise<Premio[]> {
  const db = crearClienteAdmin();
  const { data } = await db
    .from("premios")
    .select("id, nombre, descripcion, puntos_necesarios, para")
    .eq("local_id", localId)
    .eq("activo", true)
    .order("puntos_necesarios")
    .order("orden");
  return data ?? [];
}

export async function promosDelLocal(localId: string): Promise<Promo[]> {
  const db = crearClienteAdmin();
  const { data } = await db
    .from("promos")
    .select("id, nombre, dias, desde, hasta, puntos, activa")
    .eq("local_id", localId)
    .eq("activa", true)
    .order("created_at");
  return data ?? [];
}

export async function tarjetaDelCliente(clienteId: string, localId: string) {
  const db = crearClienteAdmin();
  // Una sola consulta (tarjeta + últimos movimientos): es el camino del toque, cada ida a la base suma.
  const { data } = await db
    .from("tarjetas")
    .select(
      "id, puntos, serial, wallet_auth_token, created_at, ultimo_toque_en, socio_desde, vuelta_desde, movimientos(id, tipo, puntos, motivo, detalle, origen, created_at, mozos(nombre), canjes(premios(nombre)))",
    )
    .eq("cliente_id", clienteId)
    .eq("local_id", localId)
    .order("created_at", { referencedTable: "movimientos", ascending: false })
    .limit(20, { referencedTable: "movimientos" })
    .maybeSingle();
  if (!data) return null;
  const { movimientos: movs, ...tarjeta } = data;

  const movimientos: Movimiento[] = (movs ?? []).map((m) => ({
    id: m.id,
    tipo: m.tipo,
    puntos: m.puntos,
    motivo: m.motivo,
    detalle: m.detalle,
    premio: (m.canjes as unknown as { premios: { nombre: string } | null } | null)?.premios?.nombre ?? null,
    origen: m.origen,
    created_at: m.created_at,
    mozo: (m.mozos as unknown as { nombre: string } | null)?.nombre ?? null,
  }));

  return { ...tarjeta, movimientos };
}

/**
 * Escalera de premios: los que la tarjeta ya canjeó en esta vuelta (no se vuelven a
 * canjear hasta que cierre la vuelta con el más alto). Con la escalera los puntos no
 * bajan al canjear, así que el próximo premio sigue siendo el primero por encima.
 */
export async function premiosUsados(tarjetaId: string, vueltaDesde: string | null): Promise<string[]> {
  let q = crearClienteAdmin().from("canjes").select("premio_id").eq("tarjeta_id", tarjetaId).eq("estado", "confirmado");
  if (vueltaDesde) q = q.gt("created_at", vueltaDesde);
  const { data } = await q;
  return [...new Set((data ?? []).map((c) => c.premio_id as string))];
}

/** El próximo premio a alcanzar (o el más caro si ya alcanzó todos). */
export function proximoPremio(premios: Premio[], puntos: number): Premio | null {
  if (!premios.length) return null;
  return premios.find((p) => p.puntos_necesarios > puntos) ?? premios[premios.length - 1];
}

function formatearHora(iso: string, zona: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

export function formatearFecha(iso: string, zona: string) {
  const d = new Date(iso);
  const hoy = new Date();
  const fmt = (x: Date) => new Intl.DateTimeFormat("es-AR", { timeZone: zona, dateStyle: "short" }).format(x);
  const ayer = new Date(hoy.getTime() - 86400000);
  const dia = fmt(d) === fmt(hoy) ? "Hoy" : fmt(d) === fmt(ayer) ? "Ayer" : new Intl.DateTimeFormat("es-AR", { timeZone: zona, day: "numeric", month: "short" }).format(d);
  return `${dia}, ${formatearHora(iso, zona)}`;
}

/** Para un momento futuro: "hoy a las 14:00", "mañana a las 14:00" o "el 5 oct. a las 14:00". */
export function cuandoFuturo(iso: string, zona: string) {
  const d = new Date(iso);
  const fmt = (x: Date) => new Intl.DateTimeFormat("es-AR", { timeZone: zona, dateStyle: "short" }).format(x);
  const hoy = new Date();
  const manana = new Date(hoy.getTime() + 86400000);
  const hora = formatearHora(iso, zona);
  if (fmt(d) === fmt(hoy)) return `hoy a las ${hora}`;
  if (fmt(d) === fmt(manana)) return `mañana a las ${hora}`;
  return `el ${new Intl.DateTimeFormat("es-AR", { timeZone: zona, weekday: "long", day: "numeric", month: "short" }).format(d)} a las ${hora}`;
}

/** Minutos después de un toque en los que se puede canjear sin otro toque. */
export const MINUTOS_CANJE_AL_TOQUE = 5;

/** Hasta cuándo se puede canjear sin otro toque (ISO), o null si no hubo toque reciente. */
export function canjeAlToqueHasta(ultimoToque: string | null): string | null {
  if (!ultimoToque) return null;
  const hasta = new Date(ultimoToque).getTime() + MINUTOS_CANJE_AL_TOQUE * 60_000;
  return hasta > Date.now() ? new Date(hasta).toISOString() : null;
}

/** ¿El movimiento ocurrió en los últimos `minutos`? */
export function esReciente(iso: string, minutos = 5) {
  return Date.now() - new Date(iso).getTime() < minutos * 60_000;
}

/** Guarda el cumple del cliente. Sólo se puede cargar una vez (evita cambiarlo para cobrar el regalo). */
export async function guardarCumpleCliente(clienteId: string, dia: number, mes: number): Promise<boolean> {
  const db = crearClienteAdmin();
  const { data, error } = await db
    .from("clientes")
    .update({ cumple_dia: dia, cumple_mes: mes, cumple_cargado_en: new Date().toISOString() })
    .eq("id", clienteId)
    .is("cumple_mes", null)
    .select("id");
  return !error && (data?.length ?? 0) > 0;
}
