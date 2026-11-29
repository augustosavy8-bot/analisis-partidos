import type { CSSProperties } from "react";
import { Mascota } from "@/components/app/Mascota";
import { BotonTema } from "@/components/app/BotonTema";
import Link from "next/link";
import type { Local } from "@/lib/locales";
import { cuandoFuturo, type Movimiento, type Premio } from "@/lib/tarjeta";
import { describirPromo, horaCorta, nombreMultiplicador, type Promo } from "@/lib/promos";
import { formasTermino } from "@/lib/terminos";
import { INSIGNIA_SOCIO } from "@/lib/socios";
import { Icono } from "@/components/Icono";
import { LogoPoint } from "@/components/MarcaPoint";
import { OndasNfc } from "@/components/Animaciones";
import { PointCard } from "@/components/landing/PointCard";
import { PointCard3D } from "@/components/landing/PointCard3D";
import { MotionProvider } from "@/components/landing/MotionProvider";
import { Aviso, Encabezado, Seccion, Lista } from "@/components/app/Superficie";
import { BotonLink } from "@/components/app/Boton";
import { EstadoVacio } from "@/components/app/EstadoVacio";
import { Toasts } from "@/components/app/Toasts";
import { Pestanas } from "./Pestanas";
import { Celebracion } from "./Celebracion";
import { InstalarTarjeta } from "./InstalarTarjeta";
import { LlevalaEnBilletera } from "./LlevalaEnBilletera";
import { FormCumple } from "./FormCumple";
import { ListaPremios } from "./ListaPremios";
import { Historial } from "./Historial";
import { AyudaNfc } from "@/components/app/AyudaNfc";

type DatosCelebracion = {
  /** "socio": se hizo socio con un toque que no sumó (límite de tiempo). */
  tipo: "suma" | "canje" | "socio";
  sumados: number;
  promo: string | null;
  premio: string | null;
  completo: { meta: number; premio: string } | null;
  regalos: { motivo: "bienvenida" | "cumple"; puntos: number }[];
  mensaje: string;
  /** El toque fue con el llavero de socios y recién ahí se hizo socio. */
  nuevoSocio: boolean;
};

/** Socio del club: nombre del club, desde cuándo y las variables de su tarjeta. */
type Socio = { club: string; desde: string; vars: Record<string, string> };

type Props = {
  local: Local;
  nombre: string;
  tarjeta: {
    puntos: number;
    serial: string;
    created_at: string;
    movimientos: Movimiento[];
  };
  premios: Premio[];
  /** Escalera de premios: los ya canjeados en esta vuelta (no se pueden volver a canjear). */
  usados: string[];
  promos: Promo[];
  promoAhora: Promo | null;
  objetivo: Premio | null;
  /** Hubo un toque hace instantes: se puede canjear sin otro toque. */
  alToque: boolean;
  pedirCumple: boolean;
  limite: string | null;
  /** El local no está sumando (dejó de pagar Point): se avisa sin hablar de facturación. */
  pausado?: boolean;
  socio: Socio | null;
  urlPase: string;
  qrPase: string;
  /** Link "Agregar a Google Wallet" (sólo Android con Google Wallet configurado). */
  googleWallet?: string;
  /** Link "Agregar a Apple Wallet" (.pkpass; iPhone o compu con Apple Wallet configurado). */
  appleWallet?: string;
  celebracion: DatosCelebracion | null;
};

/** La tarjeta del cliente (sólo presentación: los datos los busca la página). */
export function VistaTarjeta(p: Props) {
  const { local, tarjeta } = p;
  const primerNombre = p.nombre.split(" ")[0];
  const termino = formasTermino(local.termino_personal).singular;
  const alcanzaAlguno = p.premios.some((pr) => tarjeta.puntos >= pr.puntos_necesarios && !p.usados.includes(pr.id));
  const faltan = p.objetivo ? Math.max(0, p.objetivo.puntos_necesarios - tarjeta.puntos) : 0;

  const tarjetaPoint = (
    // Socio: la tarjeta con los colores del club (pisa las variables --pt-tarjeta-* del tema).
    <div style={p.socio?.vars as CSSProperties | undefined}>
      <PointCard3D
        modo="app"
        comercio={local.nombre}
        inicial={local.nombre.charAt(0).toUpperCase()}
        logo={local.logo_url}
        puntos={tarjeta.puntos}
        meta={p.objetivo?.puntos_necesarios ?? null}
        premio={p.objetivo?.nombre.toLowerCase()}
        socio={p.socio ? INSIGNIA_SOCIO : undefined}
      />
    </div>
  );

  const pestanaTarjeta = (
    <>
      <Encabezado
        sobre="Hola,"
        titulo={primerNombre}
        accion={
          <span className="flex items-center gap-2">
            <BotonTema />
            <Link
              href="/inicio"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-pt-ink px-3.5 text-[13px] font-semibold text-pt-pure transition-transform duration-150 active:scale-95"
            >
              <Icono nombre="tarjeta" tamaño={16} />
              Mis tarjetas
            </Link>
          </span>
        }
      />

      {p.promoAhora && (
        <Aviso tono="acento" icono="sumar-punto" className="mb-4">
          <strong className="font-semibold">Ahora {nombreMultiplicador(p.promoAhora.puntos)}</strong> · {p.promoAhora.nombre}, hasta las{" "}
          {horaCorta(p.promoAhora.hasta)}
        </Aviso>
      )}

      {tarjetaPoint}
      <p className="mt-3 flex justify-between px-1 pt-app-detalle text-pt-ink-2">
        <span className="truncate">{p.nombre}</span>
        <span className="shrink-0 tabular-nums">
          {p.socio ? "Socio desde" : "Desde"} {formatearMesAnio(p.socio?.desde ?? tarjeta.created_at, local.zona_horaria)}
        </span>
      </p>

      {alcanzaAlguno ? (
        <a
          href="#premios"
          className="pt-subir mt-5 flex items-center gap-2 rounded-pt-card bg-pt-accent-soft py-2 pl-2 pr-4 text-pt-ink transition-colors duration-150 hover:bg-pt-accent/25"
        >
          <Mascota estado={p.alToque ? "festejo" : "premio"} tamaño={64} />
          <span className="min-w-0 flex-1 pt-app-detalle">
            {/* Recién apoyaron el llavero: puede canjear ya mismo (también si el toque no sumó por la regla de horas). */}
            <strong className="block text-[15px] font-semibold">{p.alToque ? "¡Podés canjear ahora!" : "Tenés un premio para canjear"}</strong>
            <span className="text-pt-accent-ink">{p.alToque ? "Elegí tu premio" : "Ver premios"}</span>
          </span>
          <Icono nombre="chevron" tamaño={18} className="text-pt-accent-ink" />
        </a>
      ) : (
        <div className="pt-subir mt-5 flex items-center gap-2 rounded-pt-card bg-pt-surface py-2 pl-2 pr-4 text-pt-ink">
          <Mascota estado={p.objetivo ? "base" : "tranqui"} tamaño={64} />
          <p className="min-w-0 flex-1 pt-app-detalle">
            {p.objetivo ? (
              <>
                <strong className="block text-[15px] font-semibold">
                  {faltan === 1 ? "¡Te falta 1 punto!" : `Te faltan ${faltan} puntos`}
                </strong>
                <span className="text-pt-ink-2">para {p.objetivo.nombre.toLowerCase()}. ¡Te esperamos!</span>
              </>
            ) : (
              <>
                <strong className="block text-[15px] font-semibold">¡Hola, {primerNombre}!</strong>
                <span className="text-pt-ink-2">Sumás puntos cada vez que venís a {local.nombre}.</span>
              </>
            )}
          </p>
        </div>
      )}

      {p.pedirCumple && <FormCumple slug={local.slug} puntos={local.puntos_cumple} />}

      {p.promos.length > 0 && (
        <Seccion titulo="Promos" className="!mt-7">
          <Lista>
            {p.promos.map((promo) => (
              <li key={promo.id} className="flex items-center gap-3.5 px-4 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pt-sm bg-pt-ink font-[family-name:var(--font-pt-display)] text-sm font-bold text-pt-accent">
                  x{promo.puntos}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-pt-ink">{promo.nombre}</p>
                  <p className="pt-app-detalle text-pt-ink-2">{describirPromo(promo)}</p>
                </div>
              </li>
            ))}
          </Lista>
        </Seccion>
      )}

      <LlevalaEnBilletera
        url={p.urlPase}
        qrSvg={p.qrPase}
        googleWallet={p.googleWallet}
        appleWallet={p.appleWallet}
        franja={`/t/${local.slug}/franja?p=${tarjeta.puntos}${p.objetivo ? `&m=${p.objetivo.puntos_necesarios}` : ""}${p.socio ? "&s=1" : ""}`}
      />

      <footer className="mt-10 flex flex-col items-center gap-1.5 pt-app-detalle text-pt-ink-2">
        <span className="inline-flex items-center gap-1.5 opacity-70 grayscale">
          con <LogoPoint alto={14} />
        </span>
        <Link href="/privacidad" className="underline underline-offset-2 hover:text-pt-ink">
          Privacidad
        </Link>
      </footer>
    </>
  );

  const pestanaPremios = (
    <>
      <Encabezado titulo="Premios" detalle={`Tenés ${tarjeta.puntos} ${tarjeta.puntos === 1 ? "punto" : "puntos"}`} />
      {p.premios.length > 0 ? (
        <ListaPremios
          slug={local.slug}
          premios={p.premios}
          usados={p.usados}
          escalera={local.premios_escalera}
          puntos={tarjeta.puntos}
          alToque={p.alToque}
          termino={termino}
        />
      ) : (
        <EstadoVacio
          comercio={local.nombre}
          titulo="Todavía no hay premios"
          texto={`${local.nombre} está armando sus premios. Igual sumás en cada visita: cuando estén, los vas a ver acá.`}
          accion={
            <BotonLink href="#tarjeta" variante="secundario">
              Ver mi tarjeta
            </BotonLink>
          }
        />
      )}
    </>
  );

  const pestanaHistorial = (
    <>
      <Encabezado titulo="Historial" detalle="Tus puntos y canjes en este local" />
      <Historial movimientos={tarjeta.movimientos} zona={local.zona_horaria} comercio={local.nombre} termino={termino} />
    </>
  );

  return (
    <div className="pt-app flex flex-1 flex-col">
      <MotionProvider>
        <main className="mx-auto w-full max-w-md flex-1 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(var(--spacing-pt-tabbar)+env(safe-area-inset-bottom)+2rem)]">
          {p.celebracion && (
            <Celebracion
              {...p.celebracion}
              puntos={tarjeta.puntos}
              comercio={local.nombre}
              logo={local.logo_url}
              socio={
                p.celebracion.nuevoSocio && p.socio
                  ? { club: p.socio.club, vars: p.socio.vars, meta: p.objetivo?.puntos_necesarios ?? null, premio: p.objetivo?.nombre.toLowerCase() }
                  : null
              }
            />
          )}

          {/* Avisos que importan en cualquier pestaña */}
          {p.pausado && (
            <Aviso icono="historial" className="mb-4">
              {local.nombre} pausó su programa de puntos: por ahora no se suman puntos acá. Los que ya tenés siguen siendo tuyos
              y los podés canjear.
            </Aviso>
          )}
          {p.limite && (
            <Aviso icono="historial" className="mb-4">
              Ya sumaste hace poco. Vas a poder sumar de nuevo <strong>{cuandoFuturo(p.limite, local.zona_horaria)}</strong>.
              {p.alToque && alcanzaAlguno && " Pero tus premios los podés canjear ahora."}
            </Aviso>
          )}

          <Pestanas
            pestanas={[
              { clave: "tarjeta", nombre: "Tarjeta", icono: "tarjeta", contenido: pestanaTarjeta },
              { clave: "premios", nombre: "Premios", icono: "premio", contenido: pestanaPremios, marca: alcanzaAlguno },
              { clave: "historial", nombre: "Historial", icono: "historial", contenido: pestanaHistorial },
            ]}
          />
          <InstalarTarjeta />
        </main>
        <Toasts />
      </MotionProvider>
    </div>
  );
}

function formatearMesAnio(iso: string, zona: string) {
  return new Intl.DateTimeFormat("es-AR", { month: "2-digit", year: "2-digit", timeZone: zona }).format(new Date(iso));
}

/** Sin tarjeta en este celular: la tarjeta en cero + cómo sumar + recuperar. */
export function SinTarjeta({ local }: { local: Local }) {
  const termino = formasTermino(local.termino_personal).singular;
  return (
    <div className="pt-app flex flex-1 flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
        <div className="mx-auto w-full max-w-[340px] -rotate-3 rounded-pt-lg shadow-pt-card-app">
          <PointCard
            comercio={local.nombre}
            inicial={local.nombre.charAt(0).toUpperCase()}
            logo={local.logo_url}
            puntos={0}
            meta={null}
            leyenda="Tu primer punto te espera"
            reflejo={false}
          />
        </div>
        <h1 className="pt-app-titulo mt-10 text-center text-pt-ink">Todavía no tenés tarjeta en este celular</h1>
        <p className="mt-2 text-center pt-app-texto text-pt-ink-2">
          Pedile al {termino} que apoye su llavero en tu teléfono y sumás tu primer punto.
        </p>
        <div className="mt-6 flex items-center gap-3 rounded-pt-card bg-pt-pure px-4 py-3.5 text-left pt-app-detalle text-pt-ink-2 shadow-pt-ui ring-1 ring-pt-border/60">
          <span className="shrink-0">
            <OndasNfc punto="var(--color-pt-accent)" ondas="var(--color-pt-ink)" tamaño={40} />
          </span>
          <p>En iPhone, cuando aparezca el aviso arriba de la pantalla, tocalo para abrir tu tarjeta.</p>
        </div>
        <AyudaNfc className="mt-3" />
        <BotonLink href={`/recuperar?l=${local.slug}`} variante="primario" tamaño="lg" className="mt-6">
          Ya tengo tarjeta: recuperarla
        </BotonLink>
        <p className="mt-2 text-center pt-app-detalle text-pt-ink-2">Con el WhatsApp que usaste al crearla.</p>
      </main>
    </div>
  );
}
