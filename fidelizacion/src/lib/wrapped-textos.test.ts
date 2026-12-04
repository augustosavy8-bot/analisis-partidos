import { describe, expect, it } from "vitest";
import { fechaLarga, diaYMes, placasDe, reconocimiento, tiempoDesdeAlta, type FilaWrapped } from "./wrapped-textos";

const f = (slug: string, rubro: string, alta: string, o: Partial<FilaWrapped>): FilaWrapped => ({
  local_id: slug, slug, nombre: slug, rubro, alta, logo_url: null, tarjetas: 0, visitas: 0, volvieron: 0, max_visitas: 0,
  billetera: 0, socios: 0, canjes: 0, mejor_fecha: null, mejor_fecha_visitas: null, dia_top: null, hora_top: null, max_descuento: null, ...o,
});

// La red al 3/12/2026 (datos reales, nombres = slug).
const red: FilaWrapped[] = [
  f("nucia", "Bar", "2026-10-19T13:23:34Z", { tarjetas: 170, visitas: 375, volvieron: 70, max_visitas: 25, billetera: 112, hora_top: 20, dia_top: 5 }),
  f("fairplay", "Vida deportiva", "2026-09-24T20:55:48Z", { tarjetas: 119, visitas: 140, volvieron: 13, billetera: 111, hora_top: 17, max_descuento: 35 }),
  f("zairo-studio", "Barbería", "2026-10-29T21:54:26Z", { tarjetas: 61, visitas: 108, volvieron: 29, billetera: 43, hora_top: 11, max_descuento: 50 }),
  f("catalina", "Ropa de mujer", "2026-10-20T23:48:46Z", { tarjetas: 49, visitas: 53, volvieron: 4, billetera: 45, hora_top: 18, max_descuento: 40 }),
  f("di-vinee", "CLUB DE VINOS", "2026-10-19T15:59:16Z", { tarjetas: 47, visitas: 61, volvieron: 9, billetera: 45, socios: 30, hora_top: 19, max_descuento: 30 }),
  f("bull-suplementos", "Suplementos deportivos", "2026-11-05T20:31:28Z", { tarjetas: 22, visitas: 28, volvieron: 5, billetera: 12, hora_top: 19, max_descuento: 30 }),
  f("core-active", "Ropa deportiva de mujer", "2026-11-12T22:18:00Z", { tarjetas: 5, visitas: 9, volvieron: 2, billetera: 2, hora_top: 19, max_descuento: 20 }),
  f("denim-site", "Ropa urbana", "2026-10-20T23:48:46Z", { tarjetas: 4, visitas: 4, billetera: 1, hora_top: 18, max_descuento: 50 }),
  f("mym", "Indumentaria", "2026-10-02T05:08:25Z", { tarjetas: 3, visitas: 5, volvieron: 1, billetera: 3, hora_top: 14 }),
  f("oxigeno", "Gimnasio", "2026-11-05T21:08:54Z", { tarjetas: 1, visitas: 1, billetera: 1, hora_top: 14, max_descuento: 10 }),
];
const de = (slug: string) => reconocimiento(red.find((r) => r.slug === slug)!, red);

describe("reconocimientos del Wrapped", () => {
  it("cada local recibe el suyo con datos que hoy son ciertos", () => {
    expect(de("nucia").titulo).toBe("El local más elegido");
    expect(de("fairplay").titulo).toBe("El pionero");
    expect(de("zairo-studio")).toEqual({ titulo: "Los clientes más fieles", texto: "El 48% de tus clientes volvió a sumar: el porcentaje más alto de toda la red Point." });
    expect(de("di-vinee").texto).toMatch(/30 socios en tu club y 45 de tus 47 tarjetas .* Nadie lo hizo mejor\.$/);
    expect(de("catalina").titulo).toBe("La tienda de ropa más elegida");
    expect(de("bull-suplementos").titulo).toBe("El mejor debut de noviembre");
    expect(de("oxigeno").titulo).toBe("El primer gimnasio de Point");
    expect(de("denim-site").titulo).toBe("El premio más grande");
    expect(de("mym").titulo).toBe("El laboratorio de Point");
  });

  it("si un dato deja de ser cierto, pasa al siguiente: Core Active ya no es el más madrugador", () => {
    expect(de("core-active").titulo).toBe("La revelación de fin de año");
    const temprano = red.map((r) => (r.slug === "core-active" ? { ...r, hora_top: 10 } : r));
    expect(reconocimiento(temprano.find((r) => r.slug === "core-active")!, temprano).titulo).toBe("El más madrugador");
  });

  it("un local nuevo sin ningún récord recibe el genérico", () => {
    const nuevo = f("nuevo", "Kiosco", "2026-10-25T12:00:00Z", { tarjetas: 2, visitas: 2 });
    expect(reconocimiento(nuevo, [...red, nuevo])).toEqual({ titulo: "Parte de la red Point", texto: "2 clientes ya llevan tu tarjeta en el celular. Gracias por sumar con Point." });
  });
});

describe("historias del Wrapped", () => {
  const hoy = new Date("2026-12-03T12:00:00Z");

  it("un local chico no muestra las historias sin datos y usa singular", () => {
    const ox = red.find((r) => r.slug === "oxigeno")!;
    const placas = placasDe(ox, red, hoy);
    expect(placas.map((p) => (p.tipo === "numero" ? p.kicker : p.tipo))).toEqual(["intro", "TARJETAS", "VISITAS", "BILLETERA", "premio", "cierre"]);
    expect(placas[1]).toMatchObject({ numero: "1", titulo: "cliente lleva tu tarjeta en el celular" });
  });

  it("FairPlay tiene sus dos historias especiales después del premio; los demás no", () => {
    const tipos = (slug: string) => placasDe(red.find((r) => r.slug === slug)!, red, hoy).map((p) => p.tipo);
    expect(tipos("fairplay").slice(-4)).toEqual(["premio", "gracias", "dedicatoria", "cierre"]);
    expect(tipos("nucia")).not.toContain("dedicatoria");
    expect(tipos("nucia").slice(-2)).toEqual(["premio", "cierre"]);
  });

  it("textos de fechas y tiempo", () => {
    expect(fechaLarga("2026-11-13")).toBe("viernes 13 de noviembre");
    expect(diaYMes("2026-10-19T13:23:34Z")).toBe("19 de octubre");
    expect(tiempoDesdeAlta("2026-10-19T13:23:34Z", hoy)).toBe("Y lo lograste en apenas 6 semanas.");
  });
});

describe("cifras grandes", () => {
  it("achica las que no entran en el ancho de la placa", async () => {
    const { tamCifra } = await import("./wrapped-textos");
    expect(tamCifra("375", 470)).toBe(470);
    expect(tamCifra("1.234", 470)).toBe(430);
    expect(tamCifra("VIERNES", 300)).toBe(297);
    expect(tamCifra("MIÉRCOLES", 300)).toBeLessThan(220);
  });

  it("el acceso al Wrapped se muestra hasta fin de enero", async () => {
    const { wrappedVigente } = await import("./wrapped-textos");
    expect(wrappedVigente(Date.parse("2026-12-04T12:00:00Z"))).toBe(true);
    expect(wrappedVigente(Date.parse("2027-02-01T03:00:00Z"))).toBe(false);
  });
});
