"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { IPhoneMockup } from "@/components/landing/IPhoneMockup";
import { WalletScreen } from "@/components/landing/WalletScreen";
import { PointCard } from "@/components/landing/PointCard";
import { Etiqueta } from "@/components/landing/Section";
import { Reveal } from "@/components/landing/Reveal";
import { CheckCanje, OndasNfc, SelloAnimado } from "@/components/Animaciones";
import { Confeti } from "@/components/app/Confeti";

export type PremioDemo = { nombre: string; meta: number };

type Fase = "espera" | "acercando" | "aviso" | "suma" | "completa" | "canje";

type Props = {
  comercio: string;
  logo: string | null;
  /** Cómo llama el local a su personal ("vendedor"). */
  vendedor: string;
  premio: PremioDemo;
  /** Puntos con los que arranca la demo (cerca del premio, para llegar en pocos toques). */
  inicio: number;
  /** Tema de la app del cliente del local (variables --color-pt-* y --pt-tarjeta-*). */
  vars: Record<string, string>;
};

// Milisegundos de cada paso: el llavero se acerca, aparece el aviso y después la pantalla del resultado.
const NORMAL = { acercar: 650, aviso: 950, suma: 2600, completa: 3800, canje: 3200 };
const QUIETA = { acercar: 0, aviso: 600, suma: 1800, completa: 2400, canje: 2200 };

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const faltanTexto = (faltan: number, premio: string) =>
  `${faltan === 1 ? "Te falta 1 punto" : `Te faltan ${faltan} puntos`} para ${premio}`;

/**
 * Un toque simulado: el llavero se apoya en el celular, aparece el aviso y la tarjeta
 * del local suma (con la misma celebración que ve el cliente). Al completar la
 * tarjeta, el siguiente toque canjea el premio y la tarjeta vuelve a empezar.
 */
export function SimuladorToque({ comercio, logo, vendedor, premio, inicio, vars }: Props) {
  const quieta = useReducedMotion();
  const [puntos, setPuntos] = useState(inicio);
  const [fase, setFase] = useState<Fase>("espera");
  // Al volver a la tarjeta, el número hace "pop" (sólo después de sumar).
  const [recien, setRecien] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const despues = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const limpiar = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const meta = premio.meta;
  const nombrePremio = premio.nombre.toLowerCase();
  const completa = puntos >= meta;
  const ocupado = fase !== "espera";
  const enResultado = fase === "suma" || fase === "completa" || fase === "canje";
  const cerca = fase === "acercando" || fase === "aviso";

  function apoyar() {
    if (ocupado) return;
    const d = quieta ? QUIETA : NORMAL;
    const canje = puntos >= meta;
    const completara = !canje && puntos + 1 >= meta;
    setRecien(false);
    setFase("acercando");
    despues(d.acercar, () => setFase("aviso"));
    despues(d.acercar + d.aviso, () => {
      if (canje) {
        setPuntos((p) => p - meta);
        setFase("canje");
      } else {
        setPuntos((p) => p + 1);
        setFase(completara ? "completa" : "suma");
      }
    });
    despues(d.acercar + d.aviso + (canje ? d.canje : completara ? d.completa : d.suma), () => {
      setFase("espera");
      setRecien(!canje);
    });
  }

  /** Tocar el celular durante el resultado lo cierra, como en la app; si no, apoya el llavero. */
  function tocarCelular() {
    if (!enResultado) return apoyar();
    limpiar();
    setRecien(fase !== "canje");
    setFase("espera");
  }

  function reiniciar() {
    limpiar();
    setPuntos(inicio);
    setRecien(false);
    setFase("espera");
  }

  const estado = completa
    ? `Completó la tarjeta: con el próximo toque canjea ${nombrePremio}.`
    : `${faltanTexto(meta - puntos, nombrePremio).replace("Te ", "Le ")}.`;
  const anuncio =
    fase === "suma"
      ? `¡Sumó un punto! Tiene ${puntos}.`
      : fase === "completa"
        ? `¡Completó la tarjeta! Desbloqueó ${nombrePremio}.`
        : fase === "canje"
          ? `Premio canjeado: ${nombrePremio}.`
          : "";

  return (
    <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-24 md:px-8 md:py-36 lg:grid-cols-2 lg:gap-x-24 lg:gap-y-8">
      <Reveal className="lg:col-start-1 lg:row-start-1 lg:self-end">
        <Etiqueta>Probalo</Etiqueta>
        <h2 className="pt-display mt-4 text-pt-ink">Así lo vive tu cliente.</h2>
        <p className="pt-lead mt-4 max-w-[480px] text-pt-ink-2">
          Tocá el botón: el {vendedor} apoya el llavero en el celular y la tarjeta de {comercio} suma el punto.
        </p>
      </Reveal>

      <div className="flex justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="relative w-[min(68vw,300px)]">
          {/* El llavero: espera al costado y se apoya en el celular */}
          <div
            aria-hidden
            className="pointer-events-none absolute z-30 w-[34%] transition-transform duration-[650ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
            style={{ right: "-20%", top: "16%", transform: cerca ? "translate(-62%, 6%) rotate(-10deg)" : "translate(0, 110%) rotate(14deg)" }}
          >
            <Llavero />
          </div>
          {cerca && (
            <div aria-hidden className="pointer-events-none absolute z-30 -scale-x-100" style={{ right: "31%", top: "23%" }}>
              <OndasNfc punto="#36D477" ondas="#111311" tamaño={52} />
            </div>
          )}
          <button
            type="button"
            onClick={tocarCelular}
            aria-label={enResultado ? "Volver a la tarjeta" : "Apoyar el llavero en el celular"}
            className="block w-full cursor-pointer rounded-[15%/7%] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pt-ink"
            style={vars as CSSProperties}
          >
            <IPhoneMockup>
              <Pantalla fase={fase} puntos={puntos} meta={meta} premio={nombrePremio} comercio={comercio} logo={logo} recien={recien} />
            </IPhoneMockup>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center text-center lg:col-start-1 lg:row-start-2 lg:items-start lg:self-start lg:text-left">
        <button
          type="button"
          onClick={apoyar}
          disabled={ocupado}
          className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-pt-ink px-8 pt-ui !text-[16px] text-white transition-[background-color,transform,opacity] duration-200 ease-[var(--ease-pt)] hover:bg-black active:scale-[0.98] disabled:opacity-60"
        >
          <OndasNfc punto="#36D477" ondas="#ffffff" tamaño={26} />
          {completa ? "Canjear el premio" : "Apoyar el llavero"}
        </button>
        <p className="pt-ui mt-4 text-pt-ink-2">
          <strong className="font-semibold text-pt-ink">
            {Math.min(puntos, meta)} de {meta}
          </strong>{" "}
          puntos · {estado}
        </p>
        {puntos !== inicio && !ocupado && (
          <button type="button" onClick={reiniciar} className="pt-ui mt-2 text-pt-ink-3 underline decoration-pt-border underline-offset-4 hover:text-pt-ink">
            Empezar de nuevo
          </button>
        )}
        <p className="sr-only" aria-live="polite">
          {anuncio}
        </p>
      </div>
    </div>
  );
}

/** La pantalla del celular: la tarjeta en la Wallet y, encima, el aviso o la celebración. */
function Pantalla({
  fase,
  puntos,
  meta,
  premio,
  comercio,
  logo,
  recien,
}: {
  fase: Fase;
  puntos: number;
  meta: number;
  premio: string;
  comercio: string;
  logo: string | null;
  recien: boolean;
}) {
  const inicial = comercio.charAt(0).toUpperCase();
  const tarjeta = (p: number, destacar: boolean) => (
    <PointCard comercio={comercio} inicial={inicial} logo={logo} puntos={p} meta={meta} premio={premio} destacarUltimo={destacar} reflejo={false} />
  );
  return (
    <div className="@container relative h-full text-left">
      <WalletScreen
        pie={
          <p className="text-center font-medium text-pt-ink-2" style={{ fontSize: "4.2cqw" }}>
            {puntos >= meta ? `¡Completaste la tarjeta! Canjeá ${premio}.` : `${faltanTexto(meta - puntos, premio)}.`}
          </p>
        }
      >
        <div className="rounded-pt-lg shadow-pt-product">{tarjeta(puntos, recien)}</div>
      </WalletScreen>

      {fase === "aviso" && <Aviso comercio={comercio} />}

      {fase === "suma" && (
        <Celebracion>
          <div className="relative w-[44cqw] [&_svg]:h-auto [&_svg]:w-full">
            <SelloAnimado aro="var(--color-pt-accent)" ondas="#fff" tamaño={176} />
            <span
              className="anim-subir absolute -bottom-[1cqw] left-1/2 -translate-x-1/2 rounded-full bg-pt-accent px-[4cqw] py-[1.2cqw] font-[family-name:var(--font-pt-display)] font-bold tabular-nums text-pt-sobre-acento"
              style={{ fontSize: "6.4cqw", animationDelay: "450ms" }}
            >
              +1
            </span>
          </div>
          <Titulo retardo={350}>¡Sumaste un punto!</Titulo>
          <p className="anim-subir mt-[2.5cqw] text-white/85" style={{ fontSize: "4.6cqw", animationDelay: "450ms" }}>
            {faltanTexto(meta - puntos, premio)}
          </p>
          <p className="anim-subir mt-[1cqw] text-white/70" style={{ fontSize: "4.2cqw", animationDelay: "500ms" }}>
            Tenés {puntos} {puntos === 1 ? "punto" : "puntos"}
          </p>
        </Celebracion>
      )}

      {fase === "completa" && (
        <Celebracion>
          <div className="relative w-full">
            <Confeti />
            <div className="anim-pop relative rounded-pt-lg shadow-pt-card-app ring-2 ring-pt-accent">{tarjeta(meta, true)}</div>
          </div>
          <Titulo retardo={500}>¡Completaste tu tarjeta!</Titulo>
          <p className="anim-subir mt-[2cqw] text-white/80" style={{ fontSize: "4.4cqw", animationDelay: "600ms" }}>
            Desbloqueaste
          </p>
          <p
            className="anim-subir mt-[1.6cqw] inline-flex items-center gap-[2cqw] rounded-full bg-white/10 px-[4cqw] py-[2cqw] font-semibold ring-1 ring-white/15"
            style={{ fontSize: "4.8cqw", animationDelay: "650ms" }}
          >
            <span className="h-[2cqw] w-[2cqw] rounded-full bg-pt-accent" aria-hidden />
            {mayuscula(premio)}
          </p>
          <p className="anim-subir mt-[4cqw] text-white/70" style={{ fontSize: "4cqw", animationDelay: "750ms" }}>
            Lo canjeás con otro toque del llavero.
          </p>
        </Celebracion>
      )}

      {fase === "canje" && (
        <Celebracion>
          <div className="w-[40cqw] [&_svg]:h-auto [&_svg]:w-full">
            <CheckCanje color="var(--color-pt-accent)" tamaño={160} />
          </div>
          <Titulo retardo={350}>¡Premio canjeado!</Titulo>
          <div className="anim-subir mt-[4cqw] rounded-[4cqw] bg-pt-accent px-[6cqw] py-[3cqw] text-pt-sobre-acento" style={{ animationDelay: "400ms" }}>
            <p className="font-semibold uppercase tracking-[0.08em]" style={{ fontSize: "3.2cqw" }}>
              Premio
            </p>
            <p className="font-[family-name:var(--font-pt-display)] font-bold" style={{ fontSize: "6cqw" }}>
              {mayuscula(premio)}
            </p>
          </div>
          <p className="anim-subir mt-[4cqw] font-medium" style={{ fontSize: "4.2cqw", animationDelay: "450ms" }}>
            Mostrale esta pantalla a quien te atiende.
          </p>
        </Celebracion>
      )}
    </div>
  );
}

/** La pantalla que ve el cliente después del toque (los colores del local, como en la app). */
function Celebracion({ children }: { children: ReactNode }) {
  return (
    <div
      className="anim-aparecer absolute inset-0 z-10 flex flex-col items-center justify-center bg-pt-card px-[8cqw] text-center text-white"
      style={{ backgroundImage: "radial-gradient(80% 50% at 50% 35%, color-mix(in oklab, var(--color-pt-accent) 22%, transparent), transparent 70%)" }}
    >
      {children}
    </div>
  );
}

function Titulo({ children, retardo }: { children: ReactNode; retardo: number }) {
  return (
    <p className="anim-subir mt-[8cqw] font-[family-name:var(--font-pt-display)] font-bold leading-tight tracking-[-0.02em]" style={{ fontSize: "7.8cqw", animationDelay: `${retardo}ms` }}>
      {children}
    </p>
  );
}

/** El aviso del iPhone al apoyar el llavero. */
function Aviso({ comercio }: { comercio: string }) {
  return (
    <div
      className="pt-notif-entra absolute inset-x-[3.5cqw] top-[12cqw] z-10 flex items-center gap-[3cqw] rounded-[6cqw] bg-white/85 p-[3.4cqw] text-[#111311] shadow-[0_10px_30px_rgba(0,0,0,.18)] backdrop-blur-xl"
      aria-hidden
    >
      <span className="flex shrink-0 items-center justify-center rounded-[2.6cqw] bg-[#111311]" style={{ width: "10cqw", height: "10cqw" }}>
        <MarcaPoint className="h-[6.4cqw] w-[6.4cqw]" />
      </span>
      <span className="min-w-0 flex-1" style={{ fontSize: "4cqw", lineHeight: 1.3 }}>
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">Point</span>
          <span className="text-[#656a65]" style={{ fontSize: "3.2cqw" }}>
            ahora
          </span>
        </span>
        <span className="block text-[#3b3f3b]">Tocá para sumar tu punto en {comercio}</span>
      </span>
    </div>
  );
}

/** Isotipo de Point (blanco y verde) para el aviso y el llavero. */
function MarcaPoint({ className }: { className?: string }) {
  return (
    <svg viewBox="-4 46 454 454" className={className} aria-hidden>
      <g fill="none" strokeLinecap="round">
        <path d="M126 107 A180 180 0 1 0 372 340" stroke="#F7F8F6" strokeWidth="56" />
        <path d="M300 90 A168 168 0 0 1 418 208" stroke="#36D477" strokeWidth="38" />
        <path d="M295 145 A112 112 0 0 1 364 214" stroke="#36D477" strokeWidth="38" />
      </g>
      <circle cx="242" cy="252" r="60" fill="#F7F8F6" />
    </svg>
  );
}

/** El llavero Point: argolla y ficha negra con el isotipo. */
function Llavero() {
  return (
    <svg viewBox="0 0 120 170" className="w-full drop-shadow-[0_14px_22px_rgba(0,0,0,.28)]" aria-hidden>
      <defs>
        <linearGradient id="llavero-cuerpo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f3430" />
          <stop offset="1" stopColor="#0d0f0d" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="20" r="16" fill="none" stroke="#c3c7c2" strokeWidth="5" />
      <rect x="14" y="32" width="92" height="132" rx="30" fill="url(#llavero-cuerpo)" />
      <rect x="14.5" y="32.5" width="91" height="131" rx="29.5" fill="none" stroke="#ffffff" strokeOpacity=".12" />
      <circle cx="60" cy="47" r="6.5" fill="#f2f3f1" />
      <svg x="31" y="82" width="58" height="58" viewBox="-4 46 454 454">
        <g fill="none" strokeLinecap="round">
          <path d="M126 107 A180 180 0 1 0 372 340" stroke="#F7F8F6" strokeWidth="56" />
          <path d="M300 90 A168 168 0 0 1 418 208" stroke="#36D477" strokeWidth="38" />
          <path d="M295 145 A112 112 0 0 1 364 214" stroke="#36D477" strokeWidth="38" />
        </g>
        <circle cx="242" cy="252" r="60" fill="#F7F8F6" />
      </svg>
    </svg>
  );
}
