import { describe, expect, it } from "vitest";
import { textoMovimiento, textoMovimientoPanel } from "./movimientos";

describe("textos de un canje", () => {
  const canje = { tipo: "canje" as const, motivo: null, detalle: null };

  it("un canje común muestra los puntos que descontó", () => {
    expect(textoMovimiento({ ...canje, puntos: -3 })).toBe("Canjeaste 3 puntos");
    expect(textoMovimientoPanel({ ...canje, puntos: -3 }, "20 % de descuento")).toBe("canjeó 20 % de descuento (3 pts)");
  });

  it("un canje de escalera (0 puntos) aclara que no descontó", () => {
    expect(textoMovimiento({ ...canje, puntos: 0 })).toBe("Canjeaste un premio (sin gastar puntos)");
    expect(textoMovimientoPanel({ ...canje, puntos: 0 }, "20 % de descuento")).toBe("canjeó 20 % de descuento (sin descontar puntos)");
  });
});
