import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Token del QR de respaldo, compacto para que el QR salga chico y la cámara lo lea
 * enseguida (el formato anterior, JSON firmado, daba un link de ~280 caracteres y un
 * QR de 61×61; este da 78 caracteres y un QR de 33×33).
 *
 * Bytes (base64url): versión (1) · mozo (UUID, 16) · vence (segundos, uint32) ·
 * id de un solo uso (6) · firma HMAC-SHA256 truncada a 96 bits (12). El local sale de la base
 * a partir del mozo. Sin dependencias del servidor: lo usan lib/qr y los tests.
 */
const VERSION = 2;
const BYTES_JTI = 6;
const BYTES_FIRMA = 12;
const LARGO_CUERPO = 1 + 16 + 4 + BYTES_JTI;
const LARGO_TOTAL = LARGO_CUERPO + BYTES_FIRMA;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DatosQR = { mozoId: string; jti: string; exp: number };

// Clave propia (separada de la del formato anterior y de los otros tokens).
const clave = (secreto: string) => createHmac("sha256", secreto).update("fid-token:qr2").digest();
const firmarCuerpo = (cuerpo: Buffer, secreto: string) => createHmac("sha256", clave(secreto)).update(cuerpo).digest().subarray(0, BYTES_FIRMA);

/** Arma el token de un QR nuevo para el mozo, válido hasta `exp` (segundos). */
export function codificarQR(mozoId: string, exp: number, secreto: string): { token: string; jti: string } {
  if (!UUID.test(mozoId)) throw new Error("mozoId inválido para el QR");
  const jti = randomBytes(BYTES_JTI);
  const cuerpo = Buffer.alloc(LARGO_CUERPO);
  cuerpo.writeUInt8(VERSION, 0);
  Buffer.from(mozoId.replace(/-/g, ""), "hex").copy(cuerpo, 1);
  cuerpo.writeUInt32BE(exp, 17);
  jti.copy(cuerpo, 21);
  return { token: Buffer.concat([cuerpo, firmarCuerpo(cuerpo, secreto)]).toString("base64url"), jti: jti.toString("base64url") };
}

/** Lee un token compacto: null si no es de este formato, está adulterado o venció. */
export function decodificarQR(token: string, secreto: string, ahoraSeg = Date.now() / 1000): DatosQR | null {
  if (!/^[A-Za-z0-9_-]{40,80}$/.test(token)) return null;
  const b = Buffer.from(token, "base64url");
  if (b.length !== LARGO_TOTAL || b[0] !== VERSION) return null;
  const cuerpo = b.subarray(0, LARGO_CUERPO);
  if (!timingSafeEqual(b.subarray(LARGO_CUERPO), firmarCuerpo(cuerpo, secreto))) return null;
  const exp = cuerpo.readUInt32BE(17);
  if (exp < ahoraSeg) return null;
  const h = cuerpo.subarray(1, 17).toString("hex");
  return {
    mozoId: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`,
    jti: cuerpo.subarray(21).toString("base64url"),
    exp,
  };
}
