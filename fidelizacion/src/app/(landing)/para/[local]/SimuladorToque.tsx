"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { m, useReducedMotion } from "motion/react";
import { IPhoneMockup } from "@/components/landing/IPhoneMockup";
import { PointCard } from "@/components/landing/PointCard";
import { CheckCanje, OndasNfc, SelloAnimado } from "@/components/Animaciones";
import { Confeti } from "@/components/app/Confeti";
import { Icono, type NombreIcono } from "@/components/Icono";

export type PremioDemo = { nombre: string; meta: number };

type Fase = "espera" | "toca" | "suma" | "completa" | "canje";

type Props = {
  comercio: string;
  logo: string | null;
  premio: PremioDemo;
  /** Puntos con los que arranca la demo (cerca del premio, para llegar en pocos toques). */
  inicio: number;
  /** Tema de la app del cliente del local (variables --color-pt-* y --pt-tarjeta-*). */
  vars: Record<string, string>;
};

// Milisegundos: el llavero toca el celular y después se ve el resultado.
const NORMAL = { toca: 600, suma: 1700, completa: 2600, canje: 2000 };
const QUIETA = { toca: 0, suma: 1300, completa: 1900, canje: 1500 };

/** Los tres pasos se marcan mientras pasa el toque. */
const PASOS: { icono: NombreIcono; texto: string; fases: Fase[] }[] = [
  { icono: "nfc", texto: "Apoyás el llavero", fases: ["toca"] },
  { icono: "sumar-punto", texto: "Suma el punto", fases: ["suma"] },
  { icono: "premio", texto: "Vuelve por su premio", fases: ["completa", "canje"] },
];

const faltanTexto = (faltan: number, premio: string) =>
  `${faltan === 1 ? "Te falta 1 punto" : `Te faltan ${faltan} puntos`} para ${premio}`;

/**
 * El toque, simulado: se toca el llavero (o el celular), el llavero sube y toca el
 * celular, y la tarjeta del local suma un sello. Al completarla, el siguiente toque
 * canjea el premio y la tarjeta vuelve a empezar.
 */
export function SimuladorToque({ comercio, logo, premio, inicio, vars }: Props) {
  const quieta = useReducedMotion();
  const [puntos, setPuntos] = useState(inicio);
  const [fase, setFase] = useState<Fase>("espera");
  // El sello que se acaba de llenar (hace "pop"); -1 = ninguno.
  const [recien, setRecien] = useState(-1);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const despues = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const meta = premio.meta;
  const nombrePremio = premio.nombre.toLowerCase();
  const completa = puntos >= meta;
  const tocando = fase === "toca";

  function apoyar() {
    if (fase !== "espera") return;
    const d = quieta ? QUIETA : NORMAL;
    const canje = puntos >= meta;
    const completara = !canje && puntos + 1 >= meta;
    setRecien(-1);
    setFase("toca");
    despues(d.toca, () => {
      if (canje) {
        setPuntos((p) => p - meta);
        setFase("canje");
      } else {
        setPuntos((p) => p + 1);
        setRecien(puntos);
        setFase(completara ? "completa" : "suma");
      }
    });
    despues(d.toca + (canje ? d.canje : completara ? d.completa : d.suma), () => setFase("espera"));
  }

  const anuncio =
    fase === "suma" ? `¡Sumó un punto! Tiene ${puntos}.` : fase === "completa" ? `¡Completó la tarjeta! Ganó ${nombrePremio}.` : fase === "canje" ? "Premio canjeado." : "";

  return (
    <div className="flex w-full flex-col items-center">
      <div className="flex items-center justify-center gap-3">
        {/* El celular: tocarlo también apoya el llavero */}
        <m.div
          className="w-[min(52vw,250px)] cursor-pointer"
          style={vars as CSSProperties}
          onClick={apoyar}
          animate={tocando && !quieta ? { x: [0, -4, 4, -3, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.35, delay: 0.3 }}
        >
          <IPhoneMockup>
            <Pantalla fase={fase} puntos={puntos} meta={meta} premio={nombrePremio} comercio={comercio} logo={logo} recien={recien} />
          </IPhoneMockup>
        </m.div>

        {/* El llavero, al costado: late hasta que lo tocan y se apoya en el celular */}
        <div className="relative flex w-[76px] flex-col items-center">
          {tocando && (
            <span aria-hidden className="pointer-events-none absolute -left-12 top-[22%] -scale-x-100">
              <OndasNfc punto="#36D477" ondas="#111311" tamaño={44} />
            </span>
          )}
          <m.button
            type="button"
            onClick={apoyar}
            disabled={fase !== "espera"}
            aria-label={completa ? "Apoyar el llavero para canjear el premio" : "Apoyar el llavero en el celular"}
            className="relative w-[72px] cursor-pointer disabled:cursor-default"
            animate={tocando ? { x: -36, y: -4, rotate: -14 } : { x: 0, y: 0, rotate: 0 }}
            transition={quieta ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 22 }}
          >
            {fase === "espera" && (
              <span aria-hidden className="absolute left-1/2 top-[60%] h-[64px] w-[64px] -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-[#36D477]/35" />
            )}
            <Llavero />
          </m.button>
          <p
            className={`mt-2 min-h-10 text-center pt-ui !text-[15px] font-semibold leading-tight text-pt-ink transition-opacity duration-200 ${fase === "espera" ? "opacity-100" : "opacity-0"}`}
          >
            {completa ? "Tocá para canjear" : "Tocá el llavero"}
          </p>
        </div>
      </div>

      {/* Cómo funciona: el paso que está pasando se marca */}
      <ol className="mt-8 grid w-full max-w-[440px] grid-cols-3 gap-3">
        {PASOS.map((paso) => {
          const activo = paso.fases.includes(fase);
          return (
            <li key={paso.texto} className="flex flex-col items-center gap-2 text-center">
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-300 ${activo ? "bg-pt-ink text-white" : "bg-pt-surface text-pt-ink-3"}`}
              >
                <Icono nombre={paso.icono} tamaño={20} />
              </span>
              <span className={`pt-ui leading-tight transition-colors duration-300 ${activo ? "font-semibold text-pt-ink" : "text-pt-ink-2"}`}>{paso.texto}</span>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}

/** La pantalla del celular: la tarjeta del local y sus sellos; encima, el resultado del toque. */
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
  recien: number;
}) {
  const inicial = comercio.charAt(0).toUpperCase();
  return (
    // Los márgenes van en % (del ancho de la pantalla): las unidades cq del propio contenedor medirían la ventana.
    <div className="@container relative flex h-full flex-col justify-center bg-pt-bg px-[6%] pb-[10%] text-left">
      <div className="rounded-pt-lg shadow-pt-card-app">
        <PointCard comercio={comercio} inicial={inicial} logo={logo} puntos={Math.min(puntos, meta)} meta={meta} premio={premio} destacarUltimo={recien >= 0} reflejo={false} />
      </div>
      <Sellos puntos={puntos} meta={meta} recien={recien} />
      <p className="mt-[6cqw] text-center font-medium text-pt-ink-2" style={{ fontSize: "4.8cqw" }}>
        {puntos >= meta ? `¡Ganaste ${premio}!` : `${faltanTexto(meta - puntos, premio)}.`}
      </p>

      {fase === "suma" && (
        <Resultado>
          <div className="relative w-[46cqw] [&_svg]:h-auto [&_svg]:w-full">
            <SelloAnimado aro="var(--color-pt-accent)" ondas="#fff" tamaño={176} />
            <span
              className="anim-subir absolute -bottom-[1cqw] left-1/2 -translate-x-1/2 rounded-full bg-pt-accent px-[4.5cqw] py-[1.4cqw] font-[family-name:var(--font-pt-display)] font-bold tabular-nums text-pt-sobre-acento"
              style={{ fontSize: "7cqw", animationDelay: "400ms" }}
            >
              +1
            </span>
          </div>
          <Titulo>¡Sumaste un punto!</Titulo>
        </Resultado>
      )}

      {fase === "completa" && (
        <Resultado>
          <div className="relative w-full">
            <Confeti />
            <div className="anim-pop relative rounded-pt-lg shadow-pt-card-app ring-2 ring-pt-accent">
              <PointCard comercio={comercio} inicial={inicial} logo={logo} puntos={meta} meta={meta} premio={premio} destacarUltimo reflejo={false} />
            </div>
          </div>
          <Titulo>¡Completaste la tarjeta!</Titulo>
          <p className="anim-subir mt-[3cqw] rounded-full bg-white/10 px-[5cqw] py-[2.2cqw] font-semibold ring-1 ring-white/15" style={{ fontSize: "5cqw", animationDelay: "500ms" }}>
            Ganaste {premio}
          </p>
        </Resultado>
      )}

      {fase === "canje" && (
        <Resultado>
          <div className="w-[42cqw] [&_svg]:h-auto [&_svg]:w-full">
            <CheckCanje color="var(--color-pt-accent)" tamaño={160} />
          </div>
          <Titulo>¡Premio canjeado!</Titulo>
        </Resultado>
      )}
    </div>
  );
}

/** Los sellos de la tarjeta (el isotipo de Point): llenos con el color del local. */
function Sellos({ puntos, meta, recien }: { puntos: number; meta: number; recien: number }) {
  return (
    <div className="mx-auto mt-[9cqw] grid w-[82%] grid-cols-5 gap-[3.5cqw]">
      {Array.from({ length: Math.min(meta, 15) }, (_, i) => {
        const color = i < puntos ? "var(--pt-tarjeta-acento)" : "var(--color-pt-border)";
        return (
          <svg key={i} viewBox="-4 46 454 454" className={`aspect-square w-full ${i === recien ? "pt-pop" : ""}`} aria-hidden>
            <g fill="none" strokeLinecap="round" style={{ stroke: color }}>
              <path d="M126 107 A180 180 0 1 0 372 340" strokeWidth="56" />
              <path d="M300 90 A168 168 0 0 1 418 208" strokeWidth="38" />
              <path d="M295 145 A112 112 0 0 1 364 214" strokeWidth="38" />
            </g>
            <circle cx="242" cy="252" r="60" style={{ fill: color }} />
          </svg>
        );
      })}
    </div>
  );
}

/** Lo que ve el cliente después del toque (con los colores del local, como en la app). */
function Resultado({ children }: { children: ReactNode }) {
  return (
    <div
      className="anim-aparecer absolute inset-0 z-10 flex flex-col items-center justify-center bg-pt-card px-[8cqw] text-center text-white"
      style={{ backgroundImage: "radial-gradient(80% 50% at 50% 35%, color-mix(in oklab, var(--color-pt-accent) 22%, transparent), transparent 70%)" }}
    >
      {children}
    </div>
  );
}

function Titulo({ children }: { children: ReactNode }) {
  return (
    <p className="anim-subir mt-[8cqw] font-[family-name:var(--font-pt-display)] font-bold leading-tight tracking-[-0.02em]" style={{ fontSize: "8cqw", animationDelay: "300ms" }}>
      {children}
    </p>
  );
}

/** El llavero Point: argolla y ficha negra con el isotipo. */
function Llavero() {
  return (
    <svg viewBox="0 0 120 170" className="relative w-full drop-shadow-[0_12px_18px_rgba(0,0,0,.25)]" aria-hidden>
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
