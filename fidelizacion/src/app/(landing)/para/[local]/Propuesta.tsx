import type { CSSProperties } from "react";
import { temaDelLocal } from "@/lib/tema";
import { formasTermino } from "@/lib/terminos";
import { Icono, type NombreIcono } from "@/components/Icono";
import { LogoPoint } from "@/components/landing/LogoPoint";
import { Boton } from "@/components/landing/Boton";
import { Etiqueta } from "@/components/landing/Section";
import { Reveal } from "@/components/landing/Reveal";
import { Footer } from "@/components/landing/Footer";
import { PointCard3D } from "@/components/landing/PointCard3D";
import { linkWhatsappPoint } from "@/components/landing/contacto";
import { SimuladorToque, type PremioDemo } from "./SimuladorToque";

/** Lo público de un local que usa la propuesta (lo mismo que muestra su tarjeta). */
export type LocalPropuesta = {
  nombre: string;
  logo_url: string | null;
  color_primario: string;
  color_secundario: string;
  color_texto: string | null;
  color_etiqueta: string | null;
  termino_personal: string | null;
};

/**
 * Propuesta de venta para un local: cómo funciona Point y un toque simulado con
 * SU tarjeta (logo, colores y premios). Se comparte como pointclub.app/para/<local>.
 */
export function Propuesta({ local, premio }: { local: LocalPropuesta; premio: PremioDemo }) {
  const vendedor = formasTermino(local.termino_personal);
  const tema = temaDelLocal(local).variables;
  const vars = Object.fromEntries(Object.entries(tema).map(([k, v]) => [`--${k}`, v]));
  const varsTarjeta = Object.fromEntries(Object.entries(vars).filter(([k]) => k.startsWith("--pt-tarjeta-"))) as CSSProperties;
  const inicio = Math.max(0, premio.meta - 2);
  const whatsapp = linkWhatsappPoint(`¡Hola! Vi la propuesta de Point para ${local.nombre} y quiero saber más.`);

  const pasos: { icono: NombreIcono; titulo: string; texto: string }[] = [
    {
      icono: "nfc",
      titulo: `Tu ${vendedor.singular} apoya el llavero`,
      texto: `En cada compra, apoya el llavero Point en el celular del cliente. Funciona en iPhone y Android, sin bajar nada. Si un celular no tiene NFC, escanea el QR de respaldo.`,
    },
    {
      icono: "tarjeta",
      titulo: `Se abre la tarjeta de ${local.nombre}`,
      texto: "Suma el punto al instante. La primera vez deja su nombre y su WhatsApp, y guarda la tarjeta en Apple Wallet o Google Wallet.",
    },
    {
      icono: "premio",
      titulo: "Vuelve por su premio",
      texto: "Vos elegís los premios y cuántos puntos valen. Cuando junta los puntos, lo canjea con otro toque del llavero.",
    },
  ];

  const panel: { icono: NombreIcono; titulo: string; texto: string }[] = [
    { icono: "estadisticas", titulo: "Quién vuelve", texto: "Visitas, clientes nuevos y cuántos vuelven, día por día." },
    { icono: "whatsapp", titulo: "Los que no vienen", texto: "Te muestra quién hace rato que no pasa, con un botón para escribirle por WhatsApp." },
    { icono: "notificacion", titulo: "Mensajes al celular", texto: "Mandás una novedad y les llega a la pantalla del celular, desde su tarjeta." },
    { icono: "mozo", titulo: "Tu equipo", texto: `Cada ${vendedor.singular} con su llavero: sabés quién sumó cada punto.` },
  ];

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-40">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 md:px-8">
          <LogoPoint />
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-full bg-pt-ink px-4 pt-ui text-white transition-colors hover:bg-black">
            Hablemos
          </a>
        </div>
      </header>

      <main>
        {/* Hero: su tarjeta, con su logo y sus colores */}
        <section className="relative overflow-hidden bg-pt-bg pt-28 md:pt-36">
          <div className="mx-auto flex max-w-[1280px] flex-col items-center px-5 text-center md:px-8">
            <p className="pt-entrada pt-label uppercase text-pt-ink-3">Propuesta para {local.nombre}</p>
            <h1 className="pt-display-xl mt-4 max-w-[900px] text-balance text-pt-ink">Que vuelvan a {local.nombre}.</h1>
            <p className="pt-entrada pt-lead mt-6 max-w-[600px] text-pt-ink-2" style={{ animationDelay: "80ms" }}>
              Tu tarjeta de puntos, sin cartón y sin apps: tus clientes suman con un toque del llavero y la llevan en el celular.
            </p>
            <div className="pt-entrada mt-9 flex flex-wrap justify-center gap-3" style={{ animationDelay: "160ms" }}>
              <Boton href="#probar">Probá un toque</Boton>
              <Boton href="#como-funciona" variante="secundario">
                Cómo funciona
              </Boton>
            </div>
            <div className="pt-entrada-objeto mt-14 w-[88vw] max-w-[540px] pb-24 md:mt-20 md:pb-32" style={varsTarjeta}>
              <PointCard3D
                comercio={local.nombre}
                inicial={local.nombre.charAt(0).toUpperCase()}
                logo={local.logo_url}
                puntos={inicio}
                meta={premio.meta}
                premio={premio.nombre.toLowerCase()}
              />
            </div>
          </div>
        </section>

        {/* Cómo funciona, en tres pasos */}
        <section id="como-funciona" className="scroll-mt-16 bg-pt-pure">
          <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-36">
            <Reveal>
              <Etiqueta>Cómo funciona</Etiqueta>
              <h2 className="pt-display mt-4 max-w-[760px] text-pt-ink">Un toque y suma.</h2>
            </Reveal>
            <ol className="mt-14 grid gap-5 md:mt-20 md:grid-cols-3">
              {pasos.map((paso, i) => (
                <Reveal key={paso.titulo} as="li" orden={i} className="rounded-pt-lg bg-pt-bg p-7 md:p-8">
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-pt-ink text-white">
                      <Icono nombre={paso.icono} tamaño={22} />
                    </span>
                    <span className="pt-label text-pt-ink-3">0{i + 1}</span>
                  </div>
                  <h3 className="pt-h3 mt-8 text-pt-ink">{paso.titulo}</h3>
                  <p className="pt-body mt-3 text-pt-ink-2">{paso.texto}</p>
                </Reveal>
              ))}
            </ol>
            <Reveal className="mt-10 max-w-[760px]">
              <p className="pt-lead text-pt-ink-2">
                Y la tarjeta trabaja sola: le avisa al cliente cuando le falta un punto para el premio y aparece en su pantalla cuando pasa cerca del local.
              </p>
            </Reveal>
          </div>
        </section>

        {/* El toque, simulado con su tarjeta */}
        <section id="probar" className="scroll-mt-16 bg-pt-bg">
          <SimuladorToque
            comercio={local.nombre}
            logo={local.logo_url}
            vendedor={vendedor.singular}
            premio={premio}
            inicio={inicio}
            vars={vars}
          />
        </section>

        {/* Lo que ve el dueño */}
        <section className="bg-pt-ink text-white">
          <div className="mx-auto max-w-[1280px] px-5 py-24 md:px-8 md:py-36">
            <Reveal>
              <Etiqueta oscuro>Tu panel</Etiqueta>
              <h2 className="pt-display mt-4 max-w-[760px]">Y vos lo ves todo.</h2>
              <p className="pt-lead mt-4 max-w-[560px] text-white/60">Desde el celular o la compu, con el panel de {local.nombre}.</p>
            </Reveal>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {panel.map((f, i) => (
                <Reveal key={f.titulo} orden={i} className="rounded-pt-lg bg-white/[0.06] p-6 ring-1 ring-white/10">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pt-accent text-pt-ink">
                    <Icono nombre={f.icono} tamaño={20} />
                  </span>
                  <h3 className="mt-6 text-[19px] font-semibold tracking-[-0.01em]">{f.titulo}</h3>
                  <p className="pt-body mt-2 text-white/60">{f.texto}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Cierre */}
        <section className="flex flex-col items-center bg-pt-pure px-5 py-28 text-center md:py-40">
          <Reveal as="h2" className="pt-display-xl max-w-[900px] text-balance text-pt-ink">
            Sumá Point a {local.nombre}.
          </Reveal>
          <Reveal orden={1} className="mt-10 flex flex-col items-center gap-4">
            <Boton href={whatsapp} externo variante="oscuro" className="!h-14 !px-8 !text-[16px]" etiqueta="Escribinos por WhatsApp">
              <Icono nombre="whatsapp" tamaño={20} />
              Quiero Point
            </Boton>
            <p className="pt-ui text-pt-ink-3">Sin app para tus clientes.</p>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
