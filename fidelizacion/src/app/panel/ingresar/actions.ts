"use server";

import { redirect } from "next/navigation";
import * as Sentry from "@sentry/nextjs";
import { crearClienteServidor } from "@/lib/supabase/server";

export type EstadoIngreso = { error?: string; email?: string };

export async function ingresar(_prev: EstadoIngreso, form: FormData): Promise<EstadoIngreso> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Completá email y contraseña.", email };

  const db = await crearClienteServidor();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email o contraseña incorrectos.", email };
  // Desde acá, los errores quedan asociados al usuario (sólo el id, sin email).
  if (data.user) Sentry.setUser({ id: data.user.id });
  redirect("/panel");
}

export async function salir() {
  const db = await crearClienteServidor();
  await db.auth.signOut();
  Sentry.setUser(null);
  redirect("/panel/ingresar");
}
