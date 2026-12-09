import { describe, expect, it } from "vitest";
import { paginaQR, tokenQRPlausible, LARGO_MAX_QR } from "./pagina-qr";

const NUEVO = "AgPxwrfJmkxOi44nHlBLWwABmJ0RqvM9Q3Z0aX5oYmM4N2JhZGY0"; // forma del token compacto
const VIEJO = "eyJtIjoiYSIsImoiOiJiIn0.c2lnbmF0dXJl"; // forma del formato anterior (JSON firmado)

describe("página intermedia del QR", () => {
  it("acepta los dos formatos de token y rechaza lo que no puede ser un token", () => {
    expect(tokenQRPlausible(NUEVO)).toBe(true);
    expect(tokenQRPlausible(VIEJO)).toBe(true);
    expect(tokenQRPlausible("")).toBe(false);
    expect(tokenQRPlausible("a".repeat(LARGO_MAX_QR + 1))).toBe(false);
    for (const malo of ['a"b', "a<b", "a b", "a'b", "a&b", "a/b"]) expect(tokenQRPlausible(malo)).toBe(false);
  });

  it("no consume el QR al cargarse: lo manda por POST desde el navegador, y espera si está pre-cargada", () => {
    const html = paginaQR(NUEVO);
    expect(html).toContain(`value="${NUEVO}"`);
    expect(html).toContain(`var q = "${NUEVO}";`);
    expect(html).toContain('method: "POST"');
    expect(html).toContain('"X-Point-QR": "1"');
    expect(html).toContain("document.prerendering");
    expect(html).toContain("prerenderingchange");
    expect(html).toContain("location.replace(d.ir)");
    expect(html).toContain('<noscript><button type="submit">');
  });

  it("no arma la página con un token que podría romper el HTML", () => {
    expect(() => paginaQR('"><script>alert(1)</script>')).toThrow();
  });
});
