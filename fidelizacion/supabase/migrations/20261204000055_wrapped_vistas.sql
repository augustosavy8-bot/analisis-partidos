-- =============================================================================
-- Point Wrapped: quién lo vio. Una fila por persona y local: cuándo lo abrió por
-- primera y última vez, cuántas veces y hasta qué historia llegó. La escribe el
-- panel y la lee el admin, los dos con service role (las visitas de superadmin no
-- se registran).
-- =============================================================================

create table if not exists public.wrapped_vistas (
  local_id    uuid not null references public.locales (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  anio        integer not null default 2026,
  primera_vez timestamptz not null default now(),
  ultima_vez  timestamptz not null default now(),
  veces       integer not null default 1 check (veces >= 1),
  historias   integer not null check (historias between 1 and 30),
  vio_hasta   integer not null default 1 check (vio_hasta >= 1),
  primary key (local_id, user_id, anio)
);
comment on table public.wrapped_vistas is 'Quién abrió el Wrapped de cada local, cuántas veces y hasta qué historia llegó.';

alter table public.wrapped_vistas enable row level security;
revoke all on public.wrapped_vistas from anon, authenticated;

/** Apertura (p_apertura) o avance a la historia p_historia (1 = la primera). */
create or replace function public.registrar_wrapped(
  p_local_id uuid, p_user_id uuid, p_historias integer, p_historia integer, p_apertura boolean
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.wrapped_vistas (local_id, user_id, historias, vio_hasta)
  values (p_local_id, p_user_id, p_historias, least(greatest(p_historia, 1), p_historias))
  on conflict (local_id, user_id, anio) do update
     set veces      = public.wrapped_vistas.veces + case when p_apertura then 1 else 0 end,
         vio_hasta  = greatest(public.wrapped_vistas.vio_hasta, excluded.vio_hasta),
         historias  = excluded.historias,
         ultima_vez = now();
$$;

/** Para el admin: las vistas con el email de quien lo vio. */
create or replace function public.admin_wrapped_vistas()
returns table (
  local_id uuid, email text, primera_vez timestamptz, ultima_vez timestamptz, veces integer, historias integer, vio_hasta integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.local_id, u.email::text, v.primera_vez, v.ultima_vez, v.veces, v.historias, v.vio_hasta
    from public.wrapped_vistas v
    join auth.users u on u.id = v.user_id
   where v.anio = 2026
   order by v.primera_vez;
$$;

revoke execute on function public.registrar_wrapped(uuid, uuid, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.registrar_wrapped(uuid, uuid, integer, integer, boolean) to service_role;
revoke execute on function public.admin_wrapped_vistas() from public, anon, authenticated;
grant execute on function public.admin_wrapped_vistas() to service_role;
