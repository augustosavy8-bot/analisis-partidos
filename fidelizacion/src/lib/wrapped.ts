import "server-only";
import { cache } from "react";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { PERIODO_2026, placasDe, type FilaWrapped, type Placa } from "@/lib/wrapped-textos";

/** Métricas del año de todos los locales activos: el reconocimiento de cada uno sale de compararlo con la red. */
const redWrapped = cache(async (): Promise<FilaWrapped[]> => {
  const { data, error } = await crearClienteAdmin().rpc("wrapped_locales", { p_desde: PERIODO_2026.desde, p_hasta: PERIODO_2026.hasta });
  if (error) throw new Error(error.message);
  return (data ?? []) as FilaWrapped[];
});

/** Las historias del Wrapped de un local, con sus números en vivo. null si no está activo o todavía no tiene clientes. */
export async function wrappedDe(slug: string): Promise<Placa[] | null> {
  const red = await redWrapped();
  const fila = red.find((r) => r.slug === slug);
  if (!fila || fila.tarjetas === 0) return null;
  const hasta = new Date(Math.min(Date.now(), Date.parse(PERIODO_2026.hasta)));
  return placasDe(fila, red, hasta);
}
