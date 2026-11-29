import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { buscarLocal } from "@/lib/locales";
import { clienteActual } from "@/lib/sesion-cliente";
import {
  canjeAlToqueHasta,
  esReciente,
  premiosDelLocal,
  premiosUsados,
  promosDelLocal,
  proximoPremio,
  tarjetaDelCliente,
} from "@/lib/tarjeta";
import { urlBilletera } from "@/lib/billetera";
import { promoVigente } from "@/lib/promos";
import { googleWalletActivo } from "@/lib/wallet/google";
import { appleWalletActivo } from "@/lib/wallet/apple";
import { SinTarjeta, VistaTarjeta } from "./VistaTarjeta";
import { TemaLocal } from "@/components/app/TemaLocal";
import { temaDelLocal } from "@/lib/tema";
import { nombreClub, premiosPara, varsTarjetaSocio } from "@/lib/socios";

/** La barra del navegador toma el fondo del bar. */
export async function generateViewport({ params }: PageProps<"/t/[local]">): Promise<Viewport> {
  const local = await buscarLocal((await params).local);
  return local ? { themeColor: temaDelLocal(local).themeColor } : {};
}

export async function generateMetadata({ params }: PageProps<"/t/[local]">): Promise<Metadata> {
  const { local: slug } = await params;
  const local = await buscarLocal(slug);
  if (!local) return {};
  return {
    title: `Mi tarjeta · ${local.nombre}`,
    manifest: `/t/${slug}/manifest.webmanifest`,
    icons: { icon: `/t/${slug}/icono?s=192`, apple: `/t/${slug}/icono?s=180` },
    appleWebApp: { capable: true, title: local.nombre, statusBarStyle: "default" },
  };
}

export default async function Tarjeta({ params, searchParams }: PageProps<"/t/[local]">) {
  const { local: slug } = await params;
  const sp = await searchParams;
  // Consultas en paralelo: el local y el celular no dependen entre sí.
  const [local, cliente] = await Promise.all([buscarLocal(slug), clienteActual()]);
  if (!local) notFound();

  const [premiosLocal, promos, tarjeta] = await Promise.all([
    premiosDelLocal(local.id),
    promosDelLocal(local.id),
    cliente ? tarjetaDelCliente(cliente.clienteId, local.id) : Promise.resolve(null),
  ]);

  if (!cliente || !tarjeta) {
    return (
      <>
        <TemaLocal local={local} />
        <SinTarjeta local={local} />
      </>
    );
  }
  // Sólo los premios de su grupo: los de todos y los de socios o los de no socios.
  const premios = premiosPara(premiosLocal, !!tarjeta.socio_desde);
  // Escalera: los premios ya canjeados en esta vuelta.
  const usados = local.premios_escalera ? await premiosUsados(tarjeta.id, tarjeta.vuelta_desde) : [];
  const cumple = cliente.cumple;
  const promoAhora = promoVigente(promos, local.zona_horaria);

  // Celebración: sólo si el movimiento es de esta tarjeta y reciente (no se puede falsear).
  const movId = typeof sp.m === "string" ? sp.m : null;
  const movCelebrado = movId
    ? tarjeta.movimientos.find((m) => m.id === movId && m.tipo !== "regalo" && esReciente(m.created_at))
    : undefined;
  const limite = typeof sp.limite === "string" && !isNaN(Date.parse(sp.limite)) ? sp.limite : null;
  // Socio del club: la tarjeta va con sus colores. El festejo, sólo si se hizo socio recién (tampoco se puede falsear).
  const socio = tarjeta.socio_desde ? { club: nombreClub(local), desde: tarjeta.socio_desde, vars: varsTarjetaSocio(local) } : null;
  const nuevoSocio = sp.socio === "1" && !!tarjeta.socio_desde && esReciente(tarjeta.socio_desde);

  const objetivo = proximoPremio(premios, tarjeta.puntos);
  // Billeteras nativas: Apple en iPhone/iPad, Google en Android, las dos en la compu.
  const ua = (await headers()).get("user-agent") ?? "";
  const esAndroid = /android/i.test(ua);
  const esIOS = /iphone|ipad|ipod/i.test(ua);
  const esCompu = !esAndroid && !esIOS;
  const urlPase = urlBilletera(tarjeta.serial, tarjeta.wallet_auth_token);
  const qrPase = await QRCode.toString(urlPase, { type: "svg", margin: 1, errorCorrectionLevel: "M" });

  // Regalos entregados en el mismo toque (misma transacción => misma hora).
  const regalos = movCelebrado?.tipo === "suma"
    ? tarjeta.movimientos.filter((m) => m.tipo === "regalo" && m.created_at === movCelebrado.created_at)
    : [];

  // ¿Con este toque llegó justo a un premio? (para la animación de tarjeta completa)
  const sumadosAhora = movCelebrado?.tipo === "suma" ? movCelebrado.puntos + regalos.reduce((a, r) => a + r.puntos, 0) : 0;
  const puntosAntes = tarjeta.puntos - sumadosAhora;
  const completado = sumadosAhora
    ? premios.find((pr) => puntosAntes < pr.puntos_necesarios && tarjeta.puntos >= pr.puntos_necesarios)
    : undefined;

  let mensajeCelebracion = "";
  if (movCelebrado?.tipo === "suma" && objetivo) {
    const faltan = objetivo.puntos_necesarios - tarjeta.puntos;
    mensajeCelebracion =
      faltan > 0
        ? `Te ${faltan === 1 ? "falta 1 punto" : `faltan ${faltan} puntos`} para ${objetivo.nombre.toLowerCase()}.`
        : `¡Ya podés canjear ${objetivo.nombre.toLowerCase()}!`;
    if (completado) mensajeCelebracion = `Ya podés canjear ${completado.nombre.toLowerCase()}. Tocá Canjear en tu tarjeta.`;
  } else if (movCelebrado?.tipo === "canje") {
    mensajeCelebracion = "Disfrutalo. ¡Gracias por venir!";
  }

  return (
    <>
      <TemaLocal local={local} />
      <VistaTarjeta
        local={local}
        nombre={cliente.nombre}
        tarjeta={tarjeta}
        premios={premios}
        usados={usados}
        promos={promos}
        promoAhora={promoAhora}
        objetivo={objetivo}
        alToque={!!canjeAlToqueHasta(tarjeta.ultimo_toque_en)}
        pedirCumple={!cumple}
        limite={limite}
        pausado={sp.pausado === "1"}
        socio={socio}
        urlPase={urlPase}
        qrPase={qrPase}
        googleWallet={(esAndroid || esCompu) && googleWalletActivo() ? `/t/${local.slug}/google-wallet` : undefined}
        appleWallet={(esIOS || esCompu) && appleWalletActivo() ? `/t/${local.slug}/apple-wallet` : undefined}
        celebracion={
          movCelebrado
            ? {
                tipo: movCelebrado.tipo === "canje" ? "canje" : "suma",
                sumados: movCelebrado.puntos,
                promo: movCelebrado.detalle,
                premio: movCelebrado.premio,
                completo: completado ? { meta: completado.puntos_necesarios, premio: completado.nombre } : null,
                regalos: regalos.map((r) => ({ motivo: r.motivo === "cumple" ? "cumple" : "bienvenida", puntos: r.puntos })),
                mensaje: mensajeCelebracion,
                nuevoSocio,
              }
            : nuevoSocio
              ? // Se hizo socio con un toque que no sumó (límite de tiempo): sólo el festejo del club.
                { tipo: "socio", sumados: 0, promo: null, premio: null, completo: null, regalos: [], mensaje: "", nuevoSocio }
              : null
        }
      />
    </>
  );
}
