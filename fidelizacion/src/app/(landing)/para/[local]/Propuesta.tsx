/* eslint-disable @next/next/no-img-element -- el logo del local */
import { temaDelLocal } from "@/lib/tema";
import { Icono } from "@/components/Icono";
import { LogoPoint } from "@/components/landing/LogoPoint";
import { Boton } from "@/components/landing/Boton";
import { Footer } from "@/components/landing/Footer";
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
 * Propuesta de venta para un local, al grano: una frase, un toque simulado con SU
 * tarjeta (logo, colores y premio) y un botón a WhatsApp.
 */
export function Propuesta({ local, premio }: { local: LocalPropuesta; premio: PremioDemo }) {
  const vars = Object.fromEntries(Object.entries(temaDelLocal(local).variables).map(([k, v]) => [`--${k}`, v]));
  const whatsapp = linkWhatsappPoint(`¡Hola! Vi la propuesta de Point para ${local.nombre} y quiero sumarlo.`);

  return (
    <>
      <main className="mx-auto grid w-full max-w-[1100px] flex-1 justify-items-center gap-y-7 px-5 pb-20 pt-6 text-center md:pt-12 lg:min-h-[100svh] lg:grid-cols-2 lg:content-center lg:gap-x-16 lg:gap-y-8 lg:py-16 lg:text-left">
        <div className="lg:col-start-1 lg:row-start-1 lg:self-end lg:justify-self-start">
          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <LogoPoint alto={20} />
            <span className="pt-ui text-pt-ink-3" aria-hidden>
              ×
            </span>
            {local.logo_url ? (
              <img src={local.logo_url} alt={local.nombre} className="h-9 w-9 rounded-full object-cover ring-1 ring-pt-border" />
            ) : (
              <span className="pt-ui font-semibold text-pt-ink">{local.nombre}</span>
            )}
          </div>
          <h1 className="pt-h2 mx-auto mt-7 max-w-[560px] text-balance text-pt-ink lg:mx-0">Tus clientes suman con un toque.</h1>
          <p className="pt-body mx-auto mt-3 max-w-[380px] text-pt-ink-2 lg:mx-0">
            Sin app y sin cartón. La tarjeta de {local.nombre} queda en su celular.
          </p>
        </div>

        <div className="w-full lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SimuladorToque comercio={local.nombre} logo={local.logo_url} premio={premio} inicio={Math.max(0, premio.meta - 2)} vars={vars} />
        </div>

        <div className="mt-4 flex flex-col items-center gap-4 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:items-start lg:self-start lg:justify-self-start">
          <p className="pt-h3 text-balance text-pt-ink">¿Lo sumamos a {local.nombre}?</p>
          <Boton href={whatsapp} externo variante="oscuro" className="!h-14 !px-8 !text-[16px]" etiqueta="Escribinos por WhatsApp">
            <Icono nombre="whatsapp" tamaño={20} />
            Quiero Point
          </Boton>
        </div>
      </main>
      <Footer />
    </>
  );
}
