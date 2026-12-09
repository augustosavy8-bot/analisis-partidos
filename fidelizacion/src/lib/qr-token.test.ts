import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { codificarQR, decodificarQR } from "./qr-token";

const S = "secreto-de-prueba";
const MOZO = "3f1c2b7e-9a1d-4c2e-8b7a-1d2e3f4a5b6c";
const ahora = () => Math.floor(Date.now() / 1000);

describe("token del QR de respaldo", () => {
  it("ida y vuelta: mozo, id de un solo uso y vencimiento", () => {
    const exp = ahora() + 45;
    const { token, jti } = codificarQR(MOZO, exp, S);
    expect(decodificarQR(token, S)).toEqual({ mozoId: MOZO, jti, exp });
  });

  it("cada QR tiene su propio id", () => {
    const a = codificarQR(MOZO, ahora() + 45, S);
    const b = codificarQR(MOZO, ahora() + 45, S);
    expect(a.jti).not.toBe(b.jti);
    expect(a.token).not.toBe(b.token);
  });

  it("el link entra en un QR chico (versión 4, 33×33), fácil de leer con la cámara", () => {
    const url = `https://pointclub.app/n?q=${codificarQR(MOZO, ahora() + 45, S).token}`;
    expect(url.length).toBeLessThanOrEqual(90);
    expect(QRCode.create(url, { errorCorrectionLevel: "L" }).version).toBeLessThanOrEqual(4);
  });

  it("rechaza vencidos, adulterados, de otro secreto y basura", () => {
    expect(decodificarQR(codificarQR(MOZO, ahora() - 1, S).token, S)).toBeNull();
    const { token } = codificarQR(MOZO, ahora() + 45, S);
    expect(decodificarQR(token, "otro")).toBeNull();
    const b = Buffer.from(token, "base64url");
    b[5] ^= 1; // otro mozo
    expect(decodificarQR(b.toString("base64url"), S)).toBeNull();
    const c = Buffer.from(token, "base64url");
    c.writeUInt32BE(ahora() + 99999, 17); // estirar el vencimiento
    expect(decodificarQR(c.toString("base64url"), S)).toBeNull();
    expect(decodificarQR("basura", S)).toBeNull();
    expect(decodificarQR("eyJtIjoiYSJ9.firma", S)).toBeNull(); // el formato anterior lo lee lib/qr
  });

  it("no arma un QR con un id de mozo que no es UUID", () => {
    expect(() => codificarQR("no-es-uuid", ahora() + 45, S)).toThrow();
  });
});
