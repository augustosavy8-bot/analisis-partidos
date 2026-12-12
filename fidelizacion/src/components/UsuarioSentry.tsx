"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/**
 * Asocia los errores del navegador al usuario del panel, sólo con su id (sin email ni
 * nombre): así Sentry cuenta a cuántos usuarios afecta cada error. Sin sesión (o al
 * salir) lo borra.
 */
export function UsuarioSentry({ id }: { id: string | null }) {
  useEffect(() => {
    Sentry.setUser(id ? { id } : null);
    return () => Sentry.setUser(null);
  }, [id]);
  return null;
}
