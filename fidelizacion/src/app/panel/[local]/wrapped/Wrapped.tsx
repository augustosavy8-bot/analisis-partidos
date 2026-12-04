"use client";

/* eslint-disable @next/next/no-img-element -- el logo del local viene de Storage */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { luminancia } from "@/lib/diseno-billetera";
import { tamCifra, type Placa, type TemaPlaca } from "@/lib/wrapped-textos";
import s from "./wrapped.module.css";
import { registrarVista } from "./actions";

const TINTA = "#111311";
const CREMA = "#F4EFE6";
const NARANJA = "#E6633A";
const LIMA = "#C8F031";
const CORAZON = "M50 88C20 66 2 50 2 28 2 13 14 2 28 2c10 0 18 6 22 14 4-8 12-14 22-14 14 0 26 11 26 26 0 22-18 38-48 60z";

type Colores = { fondo: string; texto: string; kicker?: string; marca?: string };
type TemaPremio = { fondo: string; texto: string; acento: string; logo?: string; cinta?: [string, string] };
type LogoLocal = { src: string | null; fondo: string; inicial: string };

/** Colores de las historias con números (los de las placas aprobadas). */
const TEMAS: Record<TemaPlaca, Colores> = {
  naranja: { fondo: NARANJA, texto: TINTA },
  // La marca de Point queda sobre el círculo lima: en tinta para que se lea.
  azul: { fondo: "#2E2BFF", texto: CREMA, kicker: "#C8F031", marca: TINTA },
  lima: { fondo: "#C8F031", texto: TINTA },
  violeta: { fondo: "#6C4DFF", texto: CREMA, kicker: "#C8F031" },
};

/** La placa del premio de cada local, con sus colores. Los locales nuevos usan la crema. */
const PREMIOS: Record<string, TemaPremio> = {
  nucia: { fondo: CREMA, texto: TINTA, acento: NARANJA, logo: "#000000" },
  fairplay: { fondo: "#C8F031", texto: TINTA, acento: TINTA },
  "zairo-studio": { fondo: "#2E2BFF", texto: CREMA, acento: "#C8F031", logo: CREMA },
  "di-vinee": { fondo: "#7A3E4A", texto: "#FBF3EC", acento: "#E9B949", logo: "#FBF3EC" },
  catalina: { fondo: "#F6D9DE", texto: "#4A1F2A", acento: "#B8344F", logo: "#FFFFFF" },
  "bull-suplementos": { fondo: TINTA, texto: CREMA, acento: "#9CF814", logo: "#000000" },
  oxigeno: { fondo: "#6C4DFF", texto: CREMA, acento: "#C8F031", logo: "#000000" },
  "core-active": { fondo: NARANJA, texto: TINTA, acento: TINTA, logo: "#F5F2EE", cinta: [TINTA, "#3A3A38"] },
  "denim-site": { fondo: "#1F3A6B", texto: CREMA, acento: "#8EC5FF", logo: CREMA },
  mym: { fondo: "#F59E0B", texto: TINTA, acento: TINTA, logo: TINTA, cinta: [TINTA, "#3A3A38"] },
};
const PREMIO_POR_DEFECTO: TemaPremio = { fondo: CREMA, texto: TINTA, acento: NARANJA };

const FORMAS: Record<TemaPlaca | "intro" | "momento" | "gracias" | "cierre", string[]> = {
  intro: [s.introA, s.introB, s.introC],
  naranja: [s.naranjaA, s.naranjaB],
  azul: [s.azulA, s.azulB],
  lima: [s.limaA, s.raya1, s.raya2, s.raya3],
  momento: [s.rosaA, s.rosaB],
  violeta: [s.violetaA, s.violetaB, s.violetaC],
  gracias: [s.graciasA, s.graciasB, s.graciasC],
  cierre: [s.cierreA, s.cierreB],
};

const CONFETI: [string, number, number, number][] = [
  [NARANJA, 140, 420, 20],
  ["#2E2BFF", 880, 380, -15],
  ["#FF5FA2", 210, 980, 40],
  ["#C8F031", 860, 900, 10],
  ["#E9B949", 120, 700, -30],
  [NARANJA, 930, 640, 55],
];

const u = (n: number) => `calc(${n} * var(--u))`;

function colores(p: Placa, premio: TemaPremio): Colores {
  switch (p.tipo) {
    case "numero":
      return TEMAS[p.tema];
    case "momento":
      return { fondo: "#FF5FA2", texto: TINTA };
    case "premio":
      return premio;
    case "dedicatoria":
      return { fondo: "#FF5FA2", texto: TINTA };
    default:
      return { fondo: TINTA, texto: CREMA };
  }
}

type Props = { fuente: string; slug: string; nombre: string; logo: string | null; colorLogo: string; placas: Placa[] };

/**
 * El Wrapped como historias de Instagram: avanza solo, tocar a la izquierda vuelve,
 * a la derecha sigue y mantener apretado pausa (y esconde las barras para la captura).
 */
export function Wrapped({ fuente, slug, nombre, logo, colorLogo, placas }: Props) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const inicio = useRef<number | null>(null);
  const mantuvo = useRef(false);
  const ultima = placas.length - 1;
  const panel = `/panel/${slug}`;
  const premio = PREMIOS[slug] ?? PREMIO_POR_DEFECTO;
  const logoLocal: LogoLocal = { src: logo, fondo: premio.logo ?? colorLogo, inicial: nombre.charAt(0).toUpperCase() };

  const ir = useCallback((d: number) => setI((x) => Math.max(0, Math.min(ultima, x + d))), [ultima]);

  // Para el admin: que lo abrió y hasta qué historia llegó (sólo cuando llega a una nueva).
  const vista = useRef(0);
  useEffect(() => {
    const n = i + 1;
    if (n <= vista.current) return;
    const apertura = vista.current === 0;
    vista.current = n;
    registrarVista(slug, n, placas.length, apertura).catch(() => {});
  }, [i, slug, placas.length]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") ir(1);
      else if (e.key === "ArrowLeft") ir(-1);
      else if (e.key === "Escape") router.push(panel);
    };
    window.addEventListener("keydown", tecla);
    // Mientras se ven las historias, la página de atrás no se mueve (ni "tirar para recargar").
    const html = document.documentElement;
    const antes = [html.style.overflow, html.style.overscrollBehavior];
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    return () => {
      window.removeEventListener("keydown", tecla);
      [html.style.overflow, html.style.overscrollBehavior] = antes;
    };
  }, [ir, router, panel]);

  const apretar = (e: PointerEvent) => {
    inicio.current = e.timeStamp;
    mantuvo.current = false;
    setPausa(true);
  };
  const soltar = (e: PointerEvent) => {
    if (inicio.current === null) return;
    mantuvo.current = e.timeStamp - inicio.current > 300;
    inicio.current = null;
    setPausa(false);
  };
  // Un toque corto cambia de historia; soltar después de mantener sólo saca la pausa.
  const tocar = (d: number) => {
    if (mantuvo.current) {
      mantuvo.current = false;
      return;
    }
    ir(d);
  };

  const placa = placas[i];
  const c = colores(placa, premio);

  return (
    <div className={`${s.fondo} ${fuente}`}>
      <div className={s.escenario} role="group" aria-roledescription="historia" aria-label={`Historia ${i + 1} de ${placas.length}`}>
        <Escena key={i} placa={placa} c={c} nombre={nombre} logo={logoLocal} premio={premio} />

        <div
          className={s.toques}
          onPointerDown={apretar}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onPointerLeave={soltar}
          onContextMenu={(e) => e.preventDefault()}
        >
          <button type="button" className={s.atras} aria-label="Historia anterior" onClick={() => tocar(-1)} />
          <button type="button" className={s.adelante} aria-label="Historia siguiente" onClick={() => tocar(1)} />
        </div>

        <div className={`${s.cromo} ${pausa ? s.oculto : ""}`} style={{ color: c.texto }}>
          <div className={s.barras} aria-hidden>
            {placas.map((_, n) => (
              <span key={n} className={s.barra}>
                <span
                  className={`${s.lleno} ${n < i ? s.completa : n === i ? s.activa : ""}`}
                  style={n === i && pausa ? { animationPlayState: "paused" } : undefined}
                  onAnimationEnd={n === i && n < ultima ? () => ir(1) : undefined}
                />
              </span>
            ))}
          </div>
          <Link href={panel} className={s.cerrar} aria-label="Cerrar y volver al panel">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Link>
        </div>

        {i === ultima && (
          <div className={s.acciones}>
            <Link href={panel} className={s.volver}>
              Volver al panel
            </Link>
            <button type="button" className={s.otraVez} onClick={() => setI(0)}>
              Ver de nuevo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Escena({ placa, c, nombre, logo, premio }: { placa: Placa; c: Colores; nombre: string; logo: LogoLocal; premio: TemaPremio }) {
  switch (placa.tipo) {
    case "intro":
      return (
        <Lamina c={c} nombre={nombre} formas={<Formas clases={FORMAS.intro} />}>
          <div className={s.centro}>
            <Logo logo={logo} borde={NARANJA} />
            <p className={s.kicker} style={{ color: NARANJA }}>
              TU 2026 EN POINT
            </p>
            <h1 className={s.h}>{placa.titulo}</h1>
            <p className={s.p}>{placa.texto}</p>
          </div>
        </Lamina>
      );
    case "numero":
      return (
        <Lamina c={c} nombre={nombre} formas={<Formas clases={FORMAS[placa.tema]} />}>
          <div className={`${s.bloque} ${placa.tema === "lima" ? s.alto : ""}`}>
            <p className={s.kicker} style={c.kicker ? { color: c.kicker } : undefined}>
              {placa.kicker}
            </p>
            <p className={s.num} style={tam(placa.numero, placa.tema === "lima" ? 400 : 470)}>
              <Cifra valor={placa.numero} />
            </p>
            <h2 className={s.h}>{placa.titulo}</h2>
            <p className={s.p}>{placa.texto}</p>
          </div>
        </Lamina>
      );
    case "momento":
      return (
        <Lamina c={c} nombre={nombre} formas={<Formas clases={FORMAS.momento} />}>
          <div className={s.bloque}>
            <p className={s.kicker}>TU MOMENTO</p>
            <p className={`${s.num} ${/[ÁÉ]/.test(placa.dia) ? s.conTilde : ""}`} style={tam(placa.dia, 300)}>
              {placa.dia}
            </p>
            <p className={s.num} style={{ ...tam(placa.hora, 300), color: CREMA }}>
              {placa.hora}
            </p>
            <h2 className={s.h}>{placa.titulo}</h2>
            <p className={s.p}>{placa.texto}</p>
          </div>
        </Lamina>
      );
    case "premio":
      return (
        <Lamina
          c={c}
          nombre={nombre}
          formas={
            <div className={s.formas} aria-hidden>
              <span className={s.brillo} />
              {CONFETI.map(([color, x, y, r], n) => (
                <span key={n} className={s.confeti} style={{ background: color, left: u(x), top: u(y), transform: `rotate(${r}deg)` }} />
              ))}
            </div>
          }
        >
          <div className={s.centro}>
            <Medalla cinta={premio.cinta} />
            <p className={s.kicker} style={{ color: premio.acento, marginTop: u(40) }}>
              PREMIO POINT 2026
            </p>
            <h1 className={`${s.h} ${s.grande}`}>{placa.titulo}</h1>
            <p className={s.p}>{placa.texto}</p>
            <div className={s.logoPremio}>
              <Logo logo={logo} borde={premio.acento} chico />
            </div>
          </div>
        </Lamina>
      );
    case "gracias":
      return (
        <Lamina c={c} nombre={nombre} formas={<Formas clases={FORMAS.gracias} />}>
          <div className={s.centro}>
            <Logo logo={logo} borde={LIMA} />
            <p className={s.kicker} style={{ color: LIMA }}>
              {placa.kicker}
            </p>
            <h1 className={`${s.h} ${s.grande}`}>{placa.titulo}</h1>
            <p className={s.p}>{placa.texto}</p>
          </div>
        </Lamina>
      );
    case "dedicatoria": {
      // Las dos líneas del mismo tamaño: el que entra para la más larga.
      const t = Math.min(...placa.lineas.map((l) => tamCifra(l, 300)));
      return (
        <Lamina
          c={c}
          nombre={nombre}
          formas={
            <div className={s.formas} aria-hidden>
              {[s.corazonGrande, s.corazonA, s.corazonB].map((clase, n) => (
                <svg key={n} className={clase} viewBox="0 0 100 90">
                  <path d={CORAZON} fill={[NARANJA, TINTA, CREMA][n]} />
                </svg>
              ))}
            </div>
          }
        >
          <div className={s.bloque}>
            <p className={s.kicker}>{placa.kicker}</p>
            <p className={s.num} style={{ "--tam": t } as CSSProperties}>
              {placa.lineas[0]}
            </p>
            <p className={s.num} style={{ "--tam": t, color: CREMA } as CSSProperties}>
              {placa.lineas[1]}
            </p>
            <p className={s.firma}>{placa.firma}</p>
          </div>
        </Lamina>
      );
    }
    case "cierre":
      return (
        <Lamina c={c} nombre={nombre} formas={<Formas clases={FORMAS.cierre} />}>
          <div className={`${s.centro} ${s.arribaDelCentro}`}>
            <MarcaPoint className={s.marcaGrande} />
            <h1 className={s.h} style={{ marginTop: u(60) }}>
              Gracias por sumar con Point
            </h1>
            <p className={s.p}>En 2027 vamos por más clientes que vuelven.</p>
            <p className={s.consejo}>Sacale captura a tus historias favoritas y compartilas en Instagram.</p>
          </div>
        </Lamina>
      );
  }
}

/** Una historia: fondo, formas, grano, la marca arriba y el pie con el local. */
function Lamina({ c, nombre, formas, children }: { c: Colores; nombre: string; formas: ReactNode; children: ReactNode }) {
  return (
    <section className={s.placa} style={{ background: c.fondo, color: c.texto }}>
      {formas}
      <div className={s.grano} aria-hidden />
      <div className={s.arriba}>
        <span className={s.marca} style={c.marca ? { color: c.marca } : undefined}>
          {/* Sobre naranja, el arco de Point va en tinta para que se vea. */}
          <MarcaPoint arco={c.fondo === NARANJA ? TINTA : NARANJA} />
          point
        </span>
        <span className={s.pill}>WRAPPED 2026</span>
      </div>
      {children}
      <div className={s.pie}>
        <span>{nombre}</span>
        <span>pointclub.app</span>
      </div>
    </section>
  );
}

function Formas({ clases }: { clases: string[] }) {
  return (
    <div className={s.formas} aria-hidden>
      {clases.map((clase, n) => (
        <span key={n} className={clase} />
      ))}
    </div>
  );
}

/** Tamaño de una cifra grande para que entre en el ancho de la placa. */
const tam = (texto: string, base: number) => ({ "--tam": tamCifra(texto, base) }) as CSSProperties;

/** La cifra cuenta desde 0 hasta su valor ("1.234", "40%"). */
function Cifra({ valor }: { valor: string }) {
  const partes = /^([\d.]+)(\D*)$/.exec(valor);
  const fin = partes ? Number(partes[1].replace(/\./g, "")) : 0;
  const [n, setN] = useState(0);

  useEffect(() => {
    const quieta = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t0: number | null = null;
    const paso = (t: number) => {
      t0 ??= t;
      const k = quieta ? 1 : Math.min(1, (t - t0) / 1100);
      setN(Math.round(fin * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [fin]);

  if (!partes) return <>{valor}</>;
  return (
    <>
      <span aria-hidden>
        {n.toLocaleString("es-AR")}
        {partes[2]}
      </span>
      <span className={s.sr}>{valor}</span>
    </>
  );
}

function Logo({ logo, borde, chico }: { logo: LogoLocal; borde: string; chico?: boolean }) {
  return (
    <div className={`${s.logo} ${chico ? s.chico : ""}`} style={{ background: logo.fondo, borderColor: borde }}>
      {logo.src ? (
        <img src={logo.src} alt="" />
      ) : (
        <span style={{ color: luminancia(logo.fondo) < 0.2 ? CREMA : TINTA }}>{logo.inicial}</span>
      )}
    </div>
  );
}

function MarcaPoint({ arco = NARANJA, className }: { arco?: string; className?: string }) {
  return (
    <svg className={className} viewBox="-4 46 454 454" aria-hidden>
      <g fill="none" strokeLinecap="round">
        <path d="M126 107 A180 180 0 1 0 372 340" stroke={arco} strokeWidth="56" />
        <path d="M300 90 A168 168 0 0 1 418 208" stroke="currentColor" strokeWidth="38" />
        <path d="M295 145 A112 112 0 0 1 364 214" stroke="currentColor" strokeWidth="38" />
      </g>
      <circle cx="242" cy="252" r="60" fill={arco} />
    </svg>
  );
}

function Medalla({ cinta = [NARANJA, "#C24E2A"] }: { cinta?: [string, string] }) {
  const id = `oro${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg className={s.medalla} viewBox="0 0 400 520" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF1B8" />
          <stop offset=".45" stopColor="#E9B949" />
          <stop offset="1" stopColor="#8A6516" />
        </linearGradient>
      </defs>
      <path d="M120 250 L70 500 L135 465 L170 520 L205 300 Z" fill={cinta[0]} />
      <path d="M280 250 L330 500 L265 465 L230 520 L195 300 Z" fill={cinta[1]} />
      <circle cx="200" cy="200" r="190" fill={`url(#${id})`} />
      <circle cx="200" cy="200" r="150" fill="none" stroke="#FFF6D6" strokeWidth="6" strokeDasharray="4 14" strokeLinecap="round" />
      <path d="M200 92 l24 50 55 7 -40 38 10 54 -49 -26 -49 26 10 -54 -40 -38 55 -7z" fill="#FFF6D6" />
      <text x="200" y="320" textAnchor="middle" fontSize="64" fill="#FFF6D6" letterSpacing="4" className={s.anton}>
        2026
      </text>
    </svg>
  );
}
