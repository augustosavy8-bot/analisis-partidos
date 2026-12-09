"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { salir } from "./actions";
import { Icono } from "@/components/Icono";
import { claseBoton } from "@/components/app/Boton";
import { CheckCanje } from "@/components/Animaciones";
import { AyudaNfc } from "@/components/app/AyudaNfc";

type QR = { jti: string; url: string; svg: string; renovarEn: string; emitido: string };
/**
 * Un QR con el momento en que cambia, en el reloj de ESTE celular: se cuenta desde que llegó,
 * con la duración que dio el servidor. Así anda aunque el reloj del celular esté corrido
 * (con la hora del servidor, un reloj adelantado dejaba la pantalla en "Generando…").
 */
type QRLocal = QR & { cambia: number };

function aLocal(q: QR, recibido: number): QRLocal {
  const dura = Date.parse(q.renovarEn) - Date.parse(q.emitido);
  return { ...q, cambia: recibido + (Number.isFinite(dura) && dura > 0 ? dura : ROTACION_MS) };
}

const ROTACION_MS = 30_000;
/** El servidor acepta cada QR 15 s después de su cambio (ver lib/qr). */
const GRACIA_MS = 15_000;
/** El próximo QR se pide unos segundos antes, así el cambio es instantáneo. */
const PRECARGA_MS = 5_000;
/** Cuánto se ve el "¡Listo!" después de un escaneo. */
const LISTO_MS = 1_200;
/** Cada cuánto se pregunta si ya lo escanearon. */
const CONSULTA_MS = 1_000;
/** Después de un error de red, se espera esto para volver a pedir. */
const ESPERA_ERROR_MS = 2_000;

/**
 * El QR de respaldo en la pantalla del mozo. El primero viene con la página; los
 * siguientes se piden por adelantado, así no hay que esperar ni al cambiar cada
 * 30 s ni después de cada escaneo.
 */
export function PantallaQR({ slug, nombre, inicial }: { slug: string; nombre: string; inicial: QR | null }) {
  const [qr, setQr] = useState<QRLocal | null>(() => inicial && aLocal(inicial, Date.now()));
  const [ahora, setAhora] = useState(() => Date.now());
  const [usado, setUsado] = useState(false);
  const [error, setError] = useState(false);
  const [escaneos, setEscaneos] = useState(0);

  const siguiente = useRef<QRLocal | null>(null);
  const enCurso = useRef<Promise<QRLocal | null> | null>(null);
  const cambiando = useRef(false);
  const fallo = useRef(0);
  const usadoEn = useRef(0);
  const estado = useRef<{ qr: QRLocal | null; usado: boolean }>({ qr: null, usado: false });
  useEffect(() => {
    estado.current = { qr, usado };
  }, [qr, usado]);

  /** Pide un QR nuevo al servidor (null si no hay conexión). */
  const traer = useCallback(async (): Promise<QRLocal | null> => {
    try {
      const r = await fetch("/api/mozo/qr", { cache: "no-store" });
      if (r.status === 401) {
        window.location.reload();
        return null;
      }
      return r.ok ? aLocal((await r.json()) as QR, Date.now()) : null;
    } catch {
      return null;
    }
  }, []);

  /** El próximo QR, pedido por adelantado (uno a la vez; tras un error, espera un poco). */
  const precargar = useCallback((): Promise<QRLocal | null> => {
    const listo = siguiente.current;
    if (listo && listo.cambia > Date.now()) return Promise.resolve(listo);
    siguiente.current = null; // si venció (p. ej. con la pantalla apagada), se pide otro
    if (Date.now() - fallo.current < ESPERA_ERROR_MS) return Promise.resolve(null);
    enCurso.current ??= traer().then((q) => {
      enCurso.current = null;
      if (q) siguiente.current = q;
      else fallo.current = Date.now();
      setError(!q);
      return q;
    });
    return enCurso.current;
  }, [traer]);

  /** Muestra el próximo QR (si todavía no llegó, lo pide y lo muestra apenas llega). */
  const mostrarSiguiente = useCallback(async () => {
    if (cambiando.current) return;
    cambiando.current = true;
    const q = await precargar();
    if (q) {
      siguiente.current = null;
      setQr(q);
      setUsado(false);
    }
    cambiando.current = false;
  }, [precargar]);

  // Reloj: precarga el próximo QR y lo cambia cuando vence el actual.
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setAhora(t);
      const { qr: actual, usado: u } = estado.current;
      if (!actual) return void mostrarSiguiente();
      if (u) {
        // Si después del "¡Listo!" el próximo no pudo llegar (sin conexión), se sigue intentando.
        if (t - usadoEn.current > LISTO_MS + 500) void mostrarSiguiente();
        return;
      }
      const restante = actual.cambia - t;
      if (restante <= 0) void mostrarSiguiente();
      else if (restante <= PRECARGA_MS) void precargar();
    };
    const inicio = setTimeout(tick, 0);
    const reloj = setInterval(tick, 250);
    return () => {
      clearTimeout(inicio);
      clearInterval(reloj);
    };
  }, [mostrarSiguiente, precargar]);

  // ¿Ya lo escanearon? Se consulta cada segundo; al escanearlo, el próximo ya viene en camino.
  useEffect(() => {
    if (!qr || usado) return;
    let consultando = false;
    const t = setInterval(async () => {
      if (consultando) return;
      consultando = true;
      try {
        const r = await fetch(`/api/mozo/qr/estado?j=${qr.jti}`, { cache: "no-store" });
        const { usado: u } = await r.json();
        if (!u || estado.current.qr?.jti !== qr.jti || estado.current.usado) return;
        usadoEn.current = Date.now();
        setUsado(true);
        setEscaneos((n) => n + 1);
        try {
          navigator.vibrate?.(80);
        } catch {}
        void precargar();
        setTimeout(() => void mostrarSiguiente(), LISTO_MS);
      } catch {
      } finally {
        consultando = false;
      }
    }, CONSULTA_MS);
    return () => clearInterval(t);
  }, [qr, usado, precargar, mostrarSiguiente]);

  // Mantener la pantalla encendida mientras se muestra el QR.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const pedir = async () => {
      try {
        lock = await (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request("screen") ?? null;
      } catch {}
    };
    void pedir();
    const alVolver = () => document.visibilityState === "visible" && void pedir();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      void lock?.release().catch(() => {});
    };
  }, []);

  const restante = qr ? Math.max(0, qr.cambia - ahora) : ROTACION_MS;
  const fraccion = restante / ROTACION_MS;
  // Sin conexión no se deja en pantalla un QR que el servidor ya no acepta.
  const vigente = qr && ahora < qr.cambia + GRACIA_MS ? qr : null;

  return (
    <div className="flex flex-1 flex-col items-center">
      <p className="flex items-center gap-1.5 rounded-full bg-pt-pure px-3.5 py-1.5 pt-app-detalle text-pt-ink-2 ring-1 ring-pt-border">
        <Icono nombre="mozo" tamaño={16} />
        Turno de <strong className="text-pt-ink">{nombre}</strong>
        {escaneos > 0 && ` · ${escaneos} ${escaneos === 1 ? "escaneo" : "escaneos"}`}
      </p>

      <div className="relative mt-6 w-full max-w-xs">
        <div className="blanco-fijo aspect-square overflow-hidden rounded-pt-lg bg-white p-4 shadow-pt-product ring-1 ring-pt-border">
          {vigente && !usado ? (
            <div
              key={vigente.jti}
              className="anim-aparecer h-full w-full [&>svg]:h-full [&>svg]:w-full"
              aria-label="Código QR para sumar un punto"
              dangerouslySetInnerHTML={{ __html: vigente.svg }}
            />
          ) : usado ? (
            <div className="anim-pop flex h-full w-full flex-col items-center justify-center rounded-pt-card bg-pt-accent text-pt-sobre-acento">
              <CheckCanje color="var(--color-pt-ink)" tamaño={120} />
              <span className="mt-2 font-[family-name:var(--font-pt-display)] text-lg font-semibold">¡Listo!</span>
            </div>
          ) : (
            <div className="flex h-full w-full items-center justify-center pt-app-detalle text-pt-ink-2">
              {error ? "Sin conexión. Reintentando…" : "Generando…"}
            </div>
          )}
        </div>
        {/* barra de tiempo */}
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-pt-border">
          <div
            className="h-full rounded-full bg-pt-accent transition-[width] duration-300 ease-linear"
            style={{ width: `${(usado || !vigente ? 0 : fraccion) * 100}%` }}
          />
        </div>
      </div>

      <p className="mt-6 flex max-w-xs gap-2.5 text-left pt-app-texto text-pt-ink-2">
        <Icono nombre="qr" tamaño={20} className="mt-0.5 shrink-0" />
        {usado
          ? "El cliente ya lo escaneó. Ya viene el próximo…"
          : "Pedile al cliente que lo escanee con la cámara del celular. Cambia cada 30 segundos y sirve una sola vez."}
      </p>

      <AyudaNfc paraEquipo className="mt-6 w-full max-w-xs" />

      {error && !vigente && (
        <button
          onClick={() => {
            fallo.current = 0;
            void mostrarSiguiente();
          }}
          className={claseBoton("secundario", "sm", "mt-3")}
        >
          Reintentar
        </button>
      )}

      <form action={salir.bind(null, slug)} className="mt-auto pt-10">
        <button className={claseBoton("fantasma", "sm")}>
          <Icono nombre="salir" tamaño={16} /> Terminar turno
        </button>
      </form>
    </div>
  );
}
