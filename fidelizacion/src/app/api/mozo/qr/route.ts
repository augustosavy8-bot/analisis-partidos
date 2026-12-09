import { NextResponse } from "next/server";
import { mozoActual } from "@/lib/sesion-mozo";
import { emitirQRConSvg } from "@/lib/qr";

export const dynamic = "force-dynamic";

/** Emite un QR nuevo (firmado, un solo uso) para el mozo logueado. */
export async function GET() {
  const mozo = await mozoActual();
  if (!mozo) return NextResponse.json({ error: "sin_sesion" }, { status: 401 });
  return NextResponse.json(await emitirQRConSvg(mozo), { headers: { "Cache-Control": "no-store" } });
}
