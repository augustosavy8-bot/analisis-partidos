/**
 * Point Wrapped: las historias del año de un local y su reconocimiento. Sin
 * dependencias del servidor (los datos vienen de wrapped_locales): lo usan la
 * página del panel y los tests.
 */

/** Una fila de wrapped_locales (métricas de un local en el año). */
export type FilaWrapped = {
  local_id: string;
  slug: string;
  nombre: string;
  rubro: string | null;
  alta: string;
  logo_url: string | null;
  tarjetas: number;
  visitas: number;
  volvieron: number;
  max_visitas: number;
  billetera: number;
  socios: number;
  canjes: number;
  mejor_fecha: string | null;
  mejor_fecha_visitas: number | null;
  dia_top: number | null;
  hora_top: number | null;
  max_descuento: number | null;
};

export type Reconocimiento = { titulo: string; texto: string };

export type TemaPlaca = "naranja" | "azul" | "lima" | "violeta";

export type Placa =
  | { tipo: "intro"; titulo: string; texto: string }
  | { tipo: "numero"; tema: TemaPlaca; kicker: string; numero: string; titulo: string; texto: string }
  | { tipo: "momento"; dia: string; hora: string; titulo: string; texto: string }
  | { tipo: "premio"; titulo: string; texto: string }
  | { tipo: "gracias"; kicker: string; titulo: string; texto: string }
  | { tipo: "dedicatoria"; kicker: string; lineas: [string, string]; firma: string }
  | { tipo: "cierre" };

/** Hasta cuándo se muestra el acceso al Wrapped en el panel. */
export const WRAPPED_HASTA = "2027-02-01T03:00:00Z";
/** El período del Wrapped 2026 (año calendario en hora argentina). */
export const PERIODO_2026 = { desde: "2026-01-01T03:00:00Z", hasta: "2027-01-01T03:00:00Z" };

/** ¿Se muestra el acceso al Wrapped en el panel? */
export const wrappedVigente = (ahora = Date.now()) => ahora < Date.parse(WRAPPED_HASTA);

const ZONA = "America/Argentina/Buenos_Aires";
const DIAS = ["", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
/** Locales grandes: para los "más" de porcentajes no cuentan los que recién arrancan. */
const MINIMO_GRANDE = 20;

export const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte * 100) / total) : 0);
const num = (n: number) => n.toLocaleString("es-AR");
const max = (xs: number[]) => Math.max(...xs);

/** "19 de octubre" (fecha de alta, en hora argentina). */
export function diaYMes(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "numeric", month: "long" }).format(new Date(iso));
}

/** "noviembre" (mes de alta, en hora argentina). */
function mes(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, month: "long" }).format(new Date(iso));
}
const mesYAnio = (iso: string) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, month: "numeric", year: "numeric" }).format(new Date(iso));

/** "viernes 13 de noviembre" para una fecha "2026-11-13". */
export function fechaLarga(fecha: string) {
  const d = new Date(`${fecha}T12:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...o }).format(d);
  return `${f({ weekday: "long" })} ${f({ day: "numeric" })} de ${f({ month: "long" })}`;
}

type Regla = (m: FilaWrapped, red: FilaWrapped[]) => Reconocimiento | null;

const grandes = (red: FilaWrapped[]) => red.filter((r) => r.tarjetas >= MINIMO_GRANDE);

const masTarjetas: Regla = (m, red) =>
  m.tarjetas > 0 && m.tarjetas === max(red.map((r) => r.tarjetas))
    ? { titulo: "El local más elegido", texto: `${m.nombre} es el local con más tarjetas de toda la red Point: ${num(m.tarjetas)} clientes la llevan en el celular.` }
    : null;

const pionero: Regla = (m, red) =>
  m.alta === red.map((r) => r.alta).sort()[0]
    ? { titulo: "El pionero", texto: `${m.nombre} fue el primer local en sumarse a Point, el ${diaYMes(m.alta)}. Todo empezó con ustedes.` }
    : null;

const masFieles: Regla = (m, red) => {
  const g = grandes(red);
  if (m.tarjetas < MINIMO_GRANDE || !m.volvieron) return null;
  const p = pct(m.volvieron, m.tarjetas);
  return p === max(g.map((r) => pct(r.volvieron, r.tarjetas)))
    ? { titulo: "Los clientes más fieles", texto: `El ${p}% de tus clientes volvió a sumar: el porcentaje más alto de toda la red Point.` }
    : null;
};

const club: Regla = (m, red) => {
  if (!m.socios) return null;
  const g = grandes(red);
  const mejor = m.tarjetas >= MINIMO_GRANDE && pct(m.billetera, m.tarjetas) === max(g.map((r) => pct(r.billetera, r.tarjetas)));
  return {
    titulo: "El club del año",
    texto: `${num(m.socios)} ${m.socios === 1 ? "socio" : "socios"} en tu club y ${num(m.billetera)} de tus ${num(m.tarjetas)} tarjetas guardadas en la billetera del celular.${mejor ? " Nadie lo hizo mejor." : ""}`,
  };
};

const esRopa = (r: FilaWrapped) => /ropa|indumentaria/i.test(r.rubro ?? "");
const tiendaRopa: Regla = (m, red) =>
  esRopa(m) && m.tarjetas > 0 && m.tarjetas === max(red.filter(esRopa).map((r) => r.tarjetas))
    ? { titulo: "La tienda de ropa más elegida", texto: `${m.nombre} es la tienda de ropa con más tarjetas de la red Point: ${num(m.tarjetas)} clientes ya la llevan en el celular.` }
    : null;

const mejorDebut: Regla = (m, red) => {
  const mismos = red.filter((r) => mesYAnio(r.alta) === mesYAnio(m.alta));
  if (mismos.length < 2 || !m.tarjetas || m.tarjetas !== max(mismos.map((r) => r.tarjetas))) return null;
  const mesAlta = mes(m.alta);
  return { titulo: `El mejor debut de ${mesAlta}`, texto: `De los locales que llegaron en ${mesAlta}, ${m.nombre} es el que más tarjetas hizo: ${num(m.tarjetas)}.` };
};

const esGimnasio = (r: FilaWrapped) => /gimnas/i.test(r.rubro ?? "");
const primerGimnasio: Regla = (m, red) =>
  esGimnasio(m) && m.alta === red.filter(esGimnasio).map((r) => r.alta).sort()[0]
    ? { titulo: "El primer gimnasio de Point", texto: `${m.nombre} es el primer gimnasio en sumarse a la red Point. A entrenar la fidelidad.` }
    : null;

const madrugador: Regla = (m, red) => {
  const conHora = red.filter((r) => r.visitas >= 3 && r.hora_top !== null);
  if (m.visitas < 3 || m.hora_top === null || m.hora_top !== Math.min(...conHora.map((r) => r.hora_top!))) return null;
  const hora = m.hora_top < 12 ? `${m.hora_top} de la mañana` : `${m.hora_top} hs`;
  return { titulo: "El más madrugador", texto: `Los clientes de ${m.nombre} suman antes que en cualquier otro local: su hora pico es a las ${hora}.` };
};

const descuentoMasAlto: Regla = (m, red) =>
  m.max_descuento && m.max_descuento === max(red.map((r) => r.max_descuento ?? 0))
    ? { titulo: "El premio más grande", texto: `${m.nombre} da el descuento más alto de toda la red Point: ${m.max_descuento}% para sus clientes.` }
    : null;

const revelacion: Regla = (m, red) =>
  m.alta === red.map((r) => r.alta).sort().at(-1) && m.volvieron > 0
    ? { titulo: "La revelación de fin de año", texto: `${m.nombre} fue el último local en sumarse a Point este año y ya tiene clientes que vuelven a sumar.` }
    : null;

const laboratorio: Regla = (m) => ({
  titulo: "El laboratorio de Point",
  texto: `Cada novedad de Point se probó primero en ${m.nombre}. Gracias por ser nuestro banco de pruebas.`,
});

/** El reconocimiento elegido para cada local; si su dato deja de ser cierto, pasa al siguiente que sí lo sea. */
const PREFERIDOS: Record<string, Regla[]> = {
  nucia: [masTarjetas],
  fairplay: [pionero],
  "zairo-studio": [masFieles],
  "di-vinee": [club],
  catalina: [tiendaRopa],
  "bull-suplementos": [mejorDebut],
  oxigeno: [primerGimnasio],
  "core-active": [madrugador, revelacion],
  "denim-site": [descuentoMasAlto],
  mym: [laboratorio],
};
const GENERALES: Regla[] = [masTarjetas, masFieles, club, tiendaRopa, mejorDebut, primerGimnasio, madrugador, descuentoMasAlto, revelacion];

export function reconocimiento(m: FilaWrapped, red: FilaWrapped[]): Reconocimiento {
  for (const regla of [...(PREFERIDOS[m.slug] ?? []), ...GENERALES]) {
    const r = regla(m, red);
    if (r) return r;
  }
  return {
    titulo: "Parte de la red Point",
    texto: `${num(m.tarjetas)} ${m.tarjetas === 1 ? "cliente ya lleva" : "clientes ya llevan"} tu tarjeta en el celular. Gracias por sumar con Point.`,
  };
}

/** Historias especiales de algunos locales: van después del premio. */
const ESPECIALES: Record<string, (m: FilaWrapped) => Placa[]> = {
  fairplay: (m) => [
    {
      tipo: "gracias",
      kicker: `GRACIAS, ${m.nombre.toUpperCase()}`,
      titulo: "Nada de esto sería posible sin ustedes",
      texto: "Fueron el primer local en confiar en Point, cuando todo recién empezaba. Gracias por bancarnos desde el día uno.",
    },
    { tipo: "dedicatoria", kicker: "UN MENSAJE PARA VOS", lineas: ["TE QUIERO,", "VIEJO PUTO"], firma: "— Agu" },
  ],
};

/** "Y lo lograste en apenas 6 semanas." */
export function tiempoDesdeAlta(alta: string, hasta: Date) {
  const semanas = Math.max(1, Math.round((hasta.getTime() - new Date(alta).getTime()) / (7 * 86_400_000)));
  if (semanas <= 8) return `Y lo lograste en apenas ${semanas} ${semanas === 1 ? "semana" : "semanas"}.`;
  return `Y lo lograste en ${Math.round(semanas / 4.35)} meses.`;
}

/** Las historias de un local, en orden. Las que no tienen datos suficientes no aparecen. */
export function placasDe(m: FilaWrapped, red: FilaWrapped[], hasta: Date): Placa[] {
  const placas: Placa[] = [
    { tipo: "intro", titulo: `${m.nombre}, este fue tu año con Point`, texto: `Desde el ${diaYMes(m.alta)} tus clientes suman en cada visita. Mirá todo lo que pasó.` },
    {
      tipo: "numero",
      tema: "naranja",
      kicker: "TARJETAS",
      numero: num(m.tarjetas),
      titulo: m.tarjetas === 1 ? "cliente lleva tu tarjeta en el celular" : "clientes llevan tu tarjeta en el celular",
      texto: tiempoDesdeAlta(m.alta, hasta),
    },
  ];
  if (m.visitas > 0) {
    placas.push({
      tipo: "numero",
      tema: "azul",
      kicker: "VISITAS",
      numero: num(m.visitas),
      titulo: m.visitas === 1 ? "vez apoyaron el llavero y sumaron" : "veces apoyaron el llavero y sumaron",
      texto:
        m.mejor_fecha && (m.mejor_fecha_visitas ?? 0) >= 3
          ? `Tu día récord: el ${fechaLarga(m.mejor_fecha)}, con ${m.mejor_fecha_visitas} visitas en un solo día.`
          : "Cada visita sumó un punto en la tarjeta de tus clientes.",
    });
  }
  if (m.tarjetas >= 5 && m.volvieron > 0) {
    placas.push({
      tipo: "numero",
      tema: "lima",
      kicker: "CLIENTES FIELES",
      numero: `${pct(m.volvieron, m.tarjetas)}%`,
      titulo: "de tus clientes volvió a sumar",
      texto: m.max_visitas >= 3 ? `Y tu cliente número 1 vino ${m.max_visitas} veces. Eso es fidelidad.` : "Cada vuelta suma. El año que viene, por más.",
    });
  }
  if (m.visitas >= 5 && m.dia_top && m.hora_top !== null) {
    placas.push({
      tipo: "momento",
      dia: DIAS[m.dia_top].toUpperCase(),
      hora: `${m.hora_top} HS`,
      titulo: `es cuando más se mueve ${m.nombre}`,
      texto: "El día y la hora en que más clientes suman en tu local.",
    });
  }
  if (m.billetera > 0) {
    placas.push({
      tipo: "numero",
      tema: "violeta",
      kicker: "BILLETERA",
      numero: num(m.billetera),
      titulo: m.billetera === 1 ? "tarjeta vive en Apple o Google Wallet" : "tarjetas viven en Apple y Google Wallet",
      texto: `El ${pct(m.billetera, m.tarjetas)}% de tus clientes te lleva en la billetera del celular, al lado de las tarjetas del banco.`,
    });
  }
  placas.push({ tipo: "premio", ...reconocimiento(m, red) }, ...(ESPECIALES[m.slug]?.(m) ?? []), { tipo: "cierre" });
  return placas;
}

/** Ancho de los caracteres de Anton (la tipografía de las cifras), en em. */
const ANCHO_ANTON: Record<string, number> = {
  "1": 0.331, ".": 0.229, ",": 0.229, "%": 1.057, " ": 0.234,
  A: 0.485, Á: 0.485, B: 0.479, C: 0.474, D: 0.493, E: 0.412, É: 0.412, G: 0.485, H: 0.499, I: 0.227, J: 0.466,
  L: 0.397, M: 0.746, N: 0.498, O: 0.486, R: 0.477, S: 0.461, T: 0.396, U: 0.474, V: 0.469,
};
const anchoAnton = (texto: string) => [...texto].reduce((a, c) => a + (ANCHO_ANTON[c] ?? (/\d/.test(c) ? 0.494 : 0.5)), 0);

/** Tamaño de una cifra grande (en px de la placa de 1080 de ancho): el de base, o menos si no entra en 880. */
export function tamCifra(texto: string, base: number) {
  return Math.min(base, Math.floor(880 / anchoAnton(texto)));
}
