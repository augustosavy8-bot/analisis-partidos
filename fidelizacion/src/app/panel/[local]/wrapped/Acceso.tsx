import Link from "next/link";
import { Icono } from "@/components/Icono";

/** Cartel del Resumen que abre el Wrapped del año (se muestra hasta fin de enero). */
export function AccesoWrapped({ slug }: { slug: string }) {
  return (
    <Link
      href={`/panel/${slug}/wrapped`}
      className="group relative mb-4 flex items-center gap-4 overflow-hidden rounded-pt-card bg-[#111311] p-4 text-[#F4EFE6] shadow-pt-ui transition-transform duration-150 active:scale-[0.99]"
    >
      <span aria-hidden className="pointer-events-none absolute -right-7 -top-12 size-28 rounded-full bg-[#E6633A]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-12 right-10 size-20 rounded-full border-[10px] border-[#C8F031]" />
      <span aria-hidden className="pointer-events-none absolute bottom-4 right-[8.5rem] size-2.5 rounded-full bg-[#FF5FA2]" />
      <span className="relative min-w-0 flex-1">
        <span className="block text-[11px] font-extrabold tracking-[0.2em] text-[#E6633A]">WRAPPED 2026</span>
        <span className="mt-1 block text-balance text-[19px] font-black leading-tight tracking-[-0.02em]">Tu 2026 en Point ya está listo</span>
        <span className="mt-1 block text-balance text-[13px] leading-snug text-[#F4EFE6]/75">Tus números del año y el premio que ganó tu local.</span>
      </span>
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F4EFE6] text-[#111311] transition-transform duration-150 group-hover:translate-x-0.5">
        <Icono nombre="chevron" tamaño={20} />
      </span>
    </Link>
  );
}
