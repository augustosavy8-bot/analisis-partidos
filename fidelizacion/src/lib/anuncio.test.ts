import { describe, expect, it } from "vitest";
import { esIdMailDueno, MAILS_DUENOS } from "./anuncio";

describe("mails a los dueños", () => {
  it("el del Wrapped lleva al panel y explica dónde verlo", () => {
    expect(esIdMailDueno("wrapped")).toBe(true);
    const m = MAILS_DUENOS.wrapped.armar("https://pointclub.app/panel");
    expect(m.asunto).toBe("Tu 2026 en Point ya está listo 🎁");
    expect(m.html).toContain('href="https://pointclub.app/panel"');
    expect(m.texto).toContain("Tu 2026 en Point ya está listo");
    expect(m.texto).not.toMatch(/<[^>]+>/);
  });
});
