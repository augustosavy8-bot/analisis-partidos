"use client";

import { useTransition } from "react";
import { cambiarEscalera } from "./actions";
import { avisar } from "@/components/app/Toasts";

/**
 * Escalera de premios: canjear no descuenta puntos. Cada premio se canjea una vez
 * por vuelta y el cliente sigue sumando para el próximo; el más alto descuenta sus
 * puntos y la escalera vuelve a empezar.
 */
export function Escalera({ slug, activa }: { slug: string; activa: boolean }) {
  const [pendiente, start] = useTransition();
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={activa}
        disabled={pendiente}
        onChange={(e) => {
          const valor = e.target.checked;
          start(async () => {
            const r = await cambiarEscalera(slug, valor);
            if (r.error) avisar(r.error, "error");
            else avisar(valor ? "Escalera activada" : "Escalera desactivada");
          });
        }}
        className="mt-1 h-4 w-4 shrink-0 accent-pt-ink"
      />
      <span>
        <span className="block text-[15px] font-medium text-pt-ink">Escalera de premios: canjear no descuenta puntos</span>
        <span className="mt-0.5 block pt-app-detalle text-pt-ink-2">
          Cada premio se canjea una vez y el cliente sigue sumando para el próximo. Al canjear el más alto se descuentan sus puntos y la escalera vuelve a
          empezar. Sin escalera, cada canje descuenta los puntos del premio.
        </span>
      </span>
    </label>
  );
}
