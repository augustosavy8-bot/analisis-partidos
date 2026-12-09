import "server-only";
import type { crearClienteAdmin } from "@/lib/supabase/admin";

/**
 * Saludos personales del equipo de Point a un comercio (p. ej. un cumpleaños): se cargan como
 * `avisos_comercio` de este tipo y aparecen en el Resumen del panel hasta que el dueño toca
 * "¡Gracias!" (eso queda en `leido_en`) o pasan unos días.
 */
export const TIPO_SALUDO = "saludo";
export const DIAS_SALUDO = 3;

type Admin = ReturnType<typeof crearClienteAdmin>;

/**
 * El comercio del local si el usuario es del local (miembro o dueño del comercio). Null si no:
 * así el superadmin que mira un panel ajeno no ve ni cierra el saludo de otro.
 */
export async function comercioDelMiembro(admin: Admin, localId: string, userId: string): Promise<string | null> {
  const [{ data: miembro }, { data: local }] = await Promise.all([
    admin.from("miembros_local").select("user_id").eq("user_id", userId).eq("local_id", localId).maybeSingle(),
    admin.from("locales").select("comercio_id, comercios(owner_user_id)").eq("id", localId).maybeSingle(),
  ]);
  if (!local?.comercio_id) return null;
  const comercio = local.comercios as unknown as { owner_user_id: string | null } | null;
  return miembro || comercio?.owner_user_id === userId ? (local.comercio_id as string) : null;
}

/** El saludo sin leer más reciente para el usuario en este local (sólo los de los últimos días). */
export async function saludoPendiente(admin: Admin, localId: string, userId: string) {
  const comercioId = await comercioDelMiembro(admin, localId, userId);
  if (!comercioId) return null;
  const { data } = await admin
    .from("avisos_comercio")
    .select("id, titulo, texto")
    .eq("comercio_id", comercioId)
    .eq("tipo", TIPO_SALUDO)
    .is("leido_en", null)
    .gte("created_at", new Date(Date.now() - DIAS_SALUDO * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as { id: number; titulo: string; texto: string } | null;
}
