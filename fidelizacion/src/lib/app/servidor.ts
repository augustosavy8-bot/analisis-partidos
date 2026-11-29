import "server-only";
import { createHash } from "node:crypto";
import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { marcarAVerificar } from "@/lib/vinculo";
import { clienteDesdeToken, hashToken, nuevoTokenDispositivo, type ClienteActual } from "@/lib/dispositivo";
import { env } from "@/lib/env";
import { COLUMNAS_LOCAL, type Local } from "@/lib/locales";
import { comoSocio, nombreClub, premiosPara } from "@/lib/socios";
import { limpiarDeVezEnCuando } from "@/lib/limpieza";
import { textoMovimiento } from "@/lib/movimientos";
import { premiosUsados } from "@/lib/tarjeta";
import { appleWalletActivo } from "@/lib/wallet/apple";
import { ingresoBloqueado, LIMITE_INGRESO, localApp, resumenTarjeta, tokenBearer, type TarjetaDetalleApp, type TarjetaResumenApp } from "./contrato";

export const json = (cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "no-store" } });
export const error = (mensaje: string, status: number) => json({ error: mensaje }, status);

/** Cliente dueño del token Bearer (el mismo token de dispositivo que la cookie de la web). */
export async function clienteDeRequest(req: Request): Promise<ClienteActual | null> {
  return clienteDesdeToken(tokenBearer(req.headers.get("authorization")) ?? undefined);
}

// --- Ingreso con WhatsApp ----------------------------------------------------------------

const hashIp = (req: Request) =>
  createHash("sha256")
    .update(`${req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "sin-ip"}|${env.hmacSecret}`)
    .digest("hex");

export async function ingresoPermitido(req: Request) {
  const desde = new Date(Date.now() - LIMITE_INGRESO.ventanaMin * 60_000).toISOString();
  const { data } = await crearClienteAdmin().from("intentos_app").select("exitoso").eq("ip_hash", hashIp(req)).gte("created_at", desde);
  return !ingresoBloqueado(data ?? []);
}

export async function registrarIntento(req: Request, exitoso: boolean) {
  await crearClienteAdmin().from("intentos_app").insert({ ip_hash: hashIp(req), exitoso });
  await limpiarDeVezEnCuando("intentos_app");
}

// --- Límite por número ----------------------------------------------------------------------
// Entrar con un WhatsApp no pide código (todavía no hay OTP): además del límite
// por IP, cada número admite pocos ingresos por día, venga de donde venga.
// Se guarda en la misma tabla, con el hash del número en vez del de la IP.

const LIMITE_POR_NUMERO = { ventanaHoras: 24, maximo: 5 } as const;

const hashNumero = (whatsapp: string) => createHash("sha256").update(`wa:${whatsapp}|${env.hmacSecret}`).digest("hex");

export async function numeroPermitido(whatsapp: string) {
  const desde = new Date(Date.now() - LIMITE_POR_NUMERO.ventanaHoras * 3_600_000).toISOString();
  const { count } = await crearClienteAdmin()
    .from("intentos_app")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", hashNumero(whatsapp))
    .gte("created_at", desde);
  return (count ?? 0) < LIMITE_POR_NUMERO.maximo;
}

export async function registrarIntentoNumero(whatsapp: string, exitoso: boolean) {
  await crearClienteAdmin().from("intentos_app").insert({ ip_hash: hashNumero(whatsapp), exitoso });
}

/** Límite por IP para las Server Actions (no tienen un Request a mano). */
export async function ingresoPermitidoIp(ip: string | null) {
  return ingresoPermitido(new Request("http://x", { headers: ip ? { "x-forwarded-for": ip } : {} }));
}

export async function registrarIntentoIp(ip: string | null, exitoso: boolean) {
  await registrarIntento(new Request("http://x", { headers: ip ? { "x-forwarded-for": ip } : {} }), exitoso);
}

/** Da un token de dispositivo nuevo al cliente (como vincularCelular en la web). */
export async function nuevoDispositivoApp(clienteId: string, userAgent: string, aVerificar = false) {
  const { token, hash } = nuevoTokenDispositivo();
  const { error: e } = await crearClienteAdmin()
    .from("dispositivos")
    .insert({ cliente_id: clienteId, token_hash: hash, user_agent: `Point app · ${userAgent}`.slice(0, 300) });
  if (e) throw new Error(e.message);
  if (aVerificar) await marcarAVerificar(hash);
  return token;
}

export async function revocarDispositivo(req: Request) {
  const token = tokenBearer(req.headers.get("authorization"));
  if (!token) return;
  await crearClienteAdmin().from("dispositivos").update({ revocado_en: new Date().toISOString() }).eq("token_hash", hashToken(token));
}

// --- Tarjetas ------------------------------------------------------------------------------

const COLUMNAS = `${COLUMNAS_LOCAL}, activo`;

type FilaTarjeta = {
  id: string;
  serial: string;
  wallet_auth_token: string;
  puntos: number;
  socio_desde: string | null;
  vuelta_desde: string | null;
  actualizada_en?: string;
  locales: (Local & { activo: boolean }) | null;
};

async function tarjetasConLocal(clienteId: string, slug?: string): Promise<FilaTarjeta[]> {
  let q = crearClienteAdmin()
    .from("tarjetas")
    .select(`id, serial, wallet_auth_token, puntos, socio_desde, vuelta_desde, locales!inner(${COLUMNAS})`)
    .eq("cliente_id", clienteId)
    .eq("locales.activo", true);
  if (slug) q = q.eq("locales.slug", slug);
  const { data } = await q;
  return ((data ?? []) as unknown as FilaTarjeta[]).filter((t) => t.locales);
}

type PremioLocal = { id: string; nombre: string; descripcion: string | null; puntos_necesarios: number; para: string };

/** Premios activos de cada local (de todos los grupos: cada tarjeta se queda con los suyos con premiosPara). */
async function premiosPorLocal(localIds: string[]) {
  if (!localIds.length) return new Map<string, PremioLocal[]>();
  const { data } = await crearClienteAdmin()
    .from("premios")
    .select("id, local_id, nombre, descripcion, puntos_necesarios, para")
    .in("local_id", localIds)
    .eq("activo", true)
    .order("puntos_necesarios");
  const mapa = new Map<string, PremioLocal[]>();
  for (const p of data ?? []) mapa.set(p.local_id, [...(mapa.get(p.local_id) ?? []), p]);
  return mapa;
}

export async function tarjetasDelCliente(clienteId: string): Promise<TarjetaResumenApp[]> {
  const filas = await tarjetasConLocal(clienteId);
  const premios = await premiosPorLocal(filas.map((t) => t.locales!.id));
  return filas
    .map((t) => resumenDeFila(t, premiosPara(premios.get(t.locales!.id) ?? [], !!t.socio_desde)))
    .sort((a, b) => b.puntos - a.puntos || a.local.nombre.localeCompare(b.local.nombre, "es"));
}

/** Resumen de la tarjeta; la de un socio, con los colores y el nombre del club. */
function resumenDeFila(t: FilaTarjeta, premios: { nombre: string; puntos_necesarios: number }[]): TarjetaResumenApp {
  const local = t.locales!;
  const resumen = resumenTarjeta(localApp(t.socio_desde ? comoSocio(local) : local, env.appUrl), t.puntos, premios);
  return t.socio_desde ? { ...resumen, socio: nombreClub(local) } : resumen;
}

export async function detalleTarjeta(clienteId: string, slug: string): Promise<{ detalle: TarjetaDetalleApp; local: Local } | null> {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  const [t] = await tarjetasConLocal(clienteId, slug);
  if (!t) return null;
  const local = t.locales!;
  const [premios, usados, { data: movs }] = await Promise.all([
    premiosPorLocal([local.id]).then((m) => premiosPara(m.get(local.id) ?? [], !!t.socio_desde)),
    local.premios_escalera ? premiosUsados(t.id, t.vuelta_desde) : Promise.resolve([] as string[]),
    crearClienteAdmin()
      .from("movimientos")
      .select("id, tipo, puntos, motivo, detalle, created_at")
      .eq("tarjeta_id", t.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const base = env.appUrl.replace(/\/$/, "");
  const qr = `${base}/w/${t.serial}/${t.wallet_auth_token}`;
  const qrSvg = await QRCode.toString(qr, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111311", light: "#ffffff" } });
  return {
    local,
    detalle: {
      ...resumenDeFila(t, premios),
      premios: premios.map((p) => ({ id: p.id, nombre: p.nombre, descripcion: p.descripcion, puntos: p.puntos_necesarios, alcanza: t.puntos >= p.puntos_necesarios && !usados.includes(p.id) })),
      qr,
      qrSvg,
      appleWallet: appleWalletActivo(),
      personal: local.termino_personal,
      movimientos: (movs ?? []).map((m) => ({ id: m.id, tipo: m.tipo, texto: textoMovimiento(m), puntos: m.puntos, fecha: m.created_at })),
    },
  };
}

/** "Eliminar mi cuenta": borra al cliente, sus tarjetas, historial, canjes, celulares y pases (en cascada). */
export async function eliminarCuenta(clienteId: string) {
  const { error: e } = await crearClienteAdmin().from("clientes").delete().eq("id", clienteId);
  if (e) throw new Error(e.message);
}
