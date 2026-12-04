"use server";

import { requerirLocal } from "@/lib/panel";

/**
 * Registra que alguien del local abrió su Wrapped (apertura) o llegó a la historia
 * `historia` (1 = la primera). Lo ve el superadmin en /admin/wrapped; sus propias
 * visitas no se registran. Nunca lanza: si falla, el Wrapped sigue igual.
 */
export async function registrarVista(slug: string, historia: number, historias: number, apertura: boolean) {
  if (!Number.isInteger(historia) || !Number.isInteger(historias) || historias < 1 || historias > 30) return;
  try {
    const { admin, local, userId } = await requerirLocal(slug);
    const { data: superadmin } = await admin.from("superadmins").select("user_id").eq("user_id", userId).maybeSingle();
    if (superadmin) return;
    const { error } = await admin.rpc("registrar_wrapped", {
      p_local_id: local.id,
      p_user_id: userId,
      p_historias: historias,
      p_historia: historia,
      p_apertura: apertura,
    });
    if (error) console.error("Wrapped: no se pudo registrar la vista", error.message);
  } catch (e) {
    // requerirLocal redirige o da 404 si no hay sesión: acá no importa.
    if (e instanceof Error && /NEXT_(REDIRECT|HTTP_ERROR)/.test(e.message)) return;
    console.error("Wrapped: no se pudo registrar la vista", e instanceof Error ? e.message : e);
  }
}
