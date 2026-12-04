import type { Metadata, Viewport } from "next";
import { Anton } from "next/font/google";
import { redirect } from "next/navigation";
import { requerirLocal } from "@/lib/panel";
import { wrappedDe } from "@/lib/wrapped";
import { Wrapped } from "./Wrapped";

// La tipografía de las cifras grandes: sólo se carga en esta pantalla.
const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton", display: "swap" });

export const metadata: Metadata = { title: "Tu 2026 en Point" };
export const viewport: Viewport = { themeColor: "#111311" };

/** Point Wrapped 2026: las historias del año del local, para el dueño. */
export default async function PaginaWrapped({ params }: PageProps<"/panel/[local]/wrapped">) {
  const { local: slug } = await params;
  const { local } = await requerirLocal(slug);
  const placas = await wrappedDe(slug);
  if (!placas) redirect(`/panel/${slug}`);
  return (
    <Wrapped
      fuente={anton.variable}
      slug={slug}
      nombre={local.nombre}
      logo={local.logo_url}
      colorLogo={local.color_primario}
      placas={placas}
    />
  );
}
