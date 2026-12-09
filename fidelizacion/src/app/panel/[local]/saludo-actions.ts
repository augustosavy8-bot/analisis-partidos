"use server";

import { refresh } from "next/cache";
import { requerirLocal } from "@/lib/panel";
import { comercioDelMiembro, TIPO_SALUDO } from "@/lib/saludos";

/** El dueño tocó "¡Gracias!": el saludo queda leído y deja de mostrarse. */
export async function cerrarSaludo(slug: string, id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return;
  const { admin, local, userId } = await requerirLocal(slug);
  const comercioId = await comercioDelMiembro(admin, local.id, userId);
  if (!comercioId) return;
  await admin
    .from("avisos_comercio")
    .update({ leido_en: new Date().toISOString() })
    .eq("id", id)
    .eq("comercio_id", comercioId)
    .eq("tipo", TIPO_SALUDO)
    .is("leido_en", null);
  refresh();
}
