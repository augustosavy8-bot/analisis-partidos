import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { premiosPara } from "@/lib/socios";
import { Propuesta } from "./Propuesta";
import type { PremioDemo } from "./SimuladorToque";

/** Premio de ejemplo cuando el local todavía no cargó los suyos. */
const PREMIO_EJEMPLO: PremioDemo = { nombre: "tu regalo", meta: 5 };

/** Lo público de un local (lo mismo que muestra su tarjeta) para armarle la propuesta. */
const propuestaDe = cache(async (slug: string) => {
  const db = crearClienteAdmin();
  const { data: local } = await db
    .from("locales")
    .select("id, slug, nombre, rubro, logo_url, color_primario, color_secundario, color_texto, color_etiqueta, termino_personal")
    .eq("slug", slug)
    .eq("activo", true)
    .maybeSingle();
  if (!local) return null;
  const { data: premios } = await db
    .from("premios")
    .select("nombre, puntos_necesarios, para")
    .eq("local_id", local.id)
    .eq("activo", true)
    .order("puntos_necesarios");
  const propio = premiosPara(premios ?? [], false).find((p) => p.puntos_necesarios >= 2 && p.puntos_necesarios <= 12);
  const premio: PremioDemo = propio ? { nombre: propio.nombre, meta: propio.puntos_necesarios } : PREMIO_EJEMPLO;
  return { local, premio };
});

export async function generateMetadata({ params }: PageProps<"/para/[local]">): Promise<Metadata> {
  const { local: slug } = await params;
  const p = await propuestaDe(slug);
  if (!p) return { title: { absolute: "POINT" }, robots: { index: false } };
  return {
    title: { absolute: `POINT para ${p.local.nombre}` },
    description: `Así funcionaría la tarjeta de puntos de ${p.local.nombre}: un toque del llavero y tus clientes suman, sin bajar ninguna app.`,
    robots: { index: false, follow: false },
  };
}

/** pointclub.app/para/<local>: la propuesta de venta con la tarjeta del local. */
export default async function PaginaPropuesta({ params }: PageProps<"/para/[local]">) {
  const { local: slug } = await params;
  const p = await propuestaDe(slug);
  if (!p) notFound();
  return <Propuesta local={p.local} premio={p.premio} />;
}
