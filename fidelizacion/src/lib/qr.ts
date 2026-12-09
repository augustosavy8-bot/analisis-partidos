import "server-only";
import QRCode from "qrcode";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { verificarFirma } from "@/lib/firmas";
import { codificarQR, decodificarQR } from "@/lib/qr-token";
import { env } from "@/lib/env";
import type { Toque } from "@/lib/toque";

/** El QR se renueva cada 30 s; aceptamos 15 s extra para escanear y cargar la página. */
const ROTACION_QR_SEG = 30;
const VALIDEZ_QR_SEG = ROTACION_QR_SEG + 15;

/** Formato anterior (JSON firmado): sólo se lee, por los QR que estaban en pantalla al cambiarlo. */
type PayloadQRViejo = { m: string; l: string; s: string; j: string; exp: number };

/** `emitido` es la hora del servidor al crearlo: la pantalla cuenta el cambio desde ahí (ver PantallaQR). */
export type QRMozo = { jti: string; url: string; renovarEn: string; emitido: string };

export function emitirQR(mozo: { mozoId: string }): QRMozo {
  const ahora = Math.floor(Date.now() / 1000);
  const { token, jti } = codificarQR(mozo.mozoId, ahora + VALIDEZ_QR_SEG, env.hmacSecret);
  return {
    jti,
    url: `${env.appUrl}/n?q=${token}`,
    renovarEn: new Date((ahora + ROTACION_QR_SEG) * 1000).toISOString(),
    emitido: new Date(ahora * 1000).toISOString(),
  };
}

/** Un QR nuevo con su dibujo (SVG): lo usan la pantalla del mozo y /api/mozo/qr. */
export async function emitirQRConSvg(mozo: { mozoId: string }): Promise<QRMozo & { svg: string }> {
  const qr = emitirQR(mozo);
  const svg = await QRCode.toString(qr.url, { type: "svg", errorCorrectionLevel: "L", margin: 1 });
  return { ...qr, svg };
}

const jtiQR = (j: string) => `qr:${j}`;

/** Lee el token en cualquiera de los dos formatos: mozo, id de un solo uso y (en el viejo) el local. */
function leerToken(token: string): { m: string; l?: string; j: string; exp: number } | null {
  if (token.includes(".")) {
    const p = verificarFirma<PayloadQRViejo>("qr", token, env.hmacSecret);
    return p && { m: p.m, l: p.l, j: p.j, exp: p.exp };
  }
  const p = decodificarQR(token, env.hmacSecret);
  return p && { m: p.mozoId, j: p.jti, exp: p.exp };
}

/**
 * Valida un QR escaneado: firma, vencimiento, mozo y local activos y UN SOLO USO.
 * Si es válido lo marca como usado.
 */
export async function validarQR(token: string): Promise<{ ok: true; toque: Toque } | { ok: false; motivo: string }> {
  const p = leerToken(token);
  if (!p) return { ok: false, motivo: "qr_vencido" };

  const db = crearClienteAdmin();
  const { data: mozo } = await db.from("mozos").select("id, activo, local_id, locales(slug, activo)").eq("id", p.m).maybeSingle();
  const local = mozo?.locales as unknown as { slug: string; activo: boolean } | null | undefined;
  if (!mozo?.activo || !local?.activo || (p.l && mozo.local_id !== p.l)) return { ok: false, motivo: "qr_invalido" };

  const { data: nuevo } = await db.rpc("consumir_qr", {
    p_jti: jtiQR(p.j),
    p_expira_en: new Date(p.exp * 1000).toISOString(),
  });
  if (nuevo !== true) return { ok: false, motivo: "qr_usado" };

  return { ok: true, toque: { localId: mozo.local_id, localSlug: local.slug, mozoId: mozo.id, chipId: null, origen: "qr" } };
}

export async function qrFueUsado(j: string): Promise<boolean> {
  const db = crearClienteAdmin();
  const { data } = await db.from("qr_usados").select("jti").eq("jti", jtiQR(j)).maybeSingle();
  return !!data;
}
