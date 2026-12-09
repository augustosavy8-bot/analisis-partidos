import { NextResponse, after, type NextRequest } from "next/server";
import { validarEntradaToque } from "@/lib/entrada-toque";
import { paginaQR, tokenQRPlausible } from "@/lib/pagina-qr";
import { registrarRechazo } from "@/lib/rechazos";
import {
  COOKIE_DISPOSITIVO,
  COOKIE_TOQUE,
  clienteDesdeToken,
  opcionesCookie,
} from "@/lib/dispositivo";
import {
  DURACION_TOQUE_PENDIENTE,
  aplicarToque,
  firmarToquePendiente,
  urlResultado,
} from "@/lib/toque";

export const dynamic = "force-dynamic";

/**
 * Punto de entrada del toque NFC. El chip abre esta URL en el celular del cliente.
 *   Modo prueba: /n?t=<token>
 *   QR de respaldo del mozo: /n?q=<token firmado, un solo uso> → página intermedia que lo manda por POST
 *   Producción (NTAG 424 DNA, SUN): /n?p=<PICCData>&m=<CMAC>  (también picc_data/cmac)
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q");
  const esChip = !!((sp.get("p") ?? sp.get("picc_data")) && (sp.get("m") ?? sp.get("cmac")));
  if (q && !esChip && tokenQRPlausible(q)) {
    // No se consume acá: ver lib/pagina-qr (los lectores de QR abren el link solos).
    console.info("QR abierto", {
      precarga: req.headers.get("sec-purpose") ?? req.headers.get("purpose"),
      ua: (req.headers.get("user-agent") ?? "").slice(0, 160),
    });
    return new NextResponse(paginaQR(q), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  }
  return procesar(req, sp, false);
}

/** El QR de respaldo, mandado por la página intermedia (con JS responde JSON; sin JS, redirige). */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const q = form?.get("q");
  const sp = new URLSearchParams();
  if (typeof q === "string" && tokenQRPlausible(q)) sp.set("q", q);
  return procesar(req, sp, req.headers.get("x-point-qr") === "1");
}

async function procesar(req: NextRequest, sp: URLSearchParams, comoJson: boolean) {
  const ir = (ruta: string) =>
    comoJson ? NextResponse.json({ ir: ruta }, { headers: { "Cache-Control": "no-store" } }) : NextResponse.redirect(new URL(ruta, req.url), 303);

  // El chip y el celular se validan en paralelo (son independientes).
  const [{ chip, origen }, cliente] = await Promise.all([
    validarEntradaToque(sp),
    clienteDesdeToken(req.cookies.get(COOKIE_DISPOSITIVO)?.value),
  ]);
  if (!chip.ok && chip.motivo === "modo_prueba_off") return ir("/aviso?m=modo_prueba_off");
  if (!chip.ok) {
    after(() => registrarRechazo({ motivo: chip.motivo, origen, localId: chip.localId, chipId: chip.chipId }));
    return ir(`/aviso?m=${chip.motivo}`);
  }

  if (!cliente) {
    // Primera vez: guardamos el toque firmado y mandamos al formulario.
    const res = ir(`/registro?l=${chip.toque.localSlug}`);
    res.cookies.set(COOKIE_TOQUE, firmarToquePendiente(chip.toque), opcionesCookie(DURACION_TOQUE_PENDIENTE));
    return res;
  }

  const resultado = await aplicarToque(cliente.clienteId, chip.toque);
  if (resultado.tipo === "limite" || resultado.tipo === "error") {
    const motivo = resultado.tipo === "limite" ? "limite" : resultado.motivo;
    after(() => registrarRechazo({ motivo, origen, localId: chip.toque.localId, chipId: chip.toque.chipId }));
  }
  return ir(urlResultado(chip.toque.localSlug, resultado));
}
