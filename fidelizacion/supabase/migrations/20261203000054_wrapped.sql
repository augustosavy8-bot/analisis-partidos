-- =============================================================================
-- Point Wrapped: el resumen del año de cada local (para el dueño, en el panel).
-- Una fila por local activo con sus métricas del período: el panel arma las
-- historias de un local y compara con la red para elegir su reconocimiento.
-- =============================================================================

create or replace function public.wrapped_locales(p_desde timestamptz, p_hasta timestamptz)
returns table (
  local_id            uuid,
  slug                text,
  nombre              text,
  rubro               text,
  alta                timestamptz,
  logo_url            text,
  tarjetas            bigint,
  visitas             bigint,
  volvieron           bigint,
  max_visitas         bigint,
  billetera           bigint,
  socios              bigint,
  canjes              bigint,
  mejor_fecha         date,
  mejor_fecha_visitas bigint,
  dia_top             integer,
  hora_top            integer,
  max_descuento       integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.slug, l.nombre, l.rubro, l.created_at, l.logo_url,
         coalesce(t.n, 0),
         coalesce(v.visitas, 0), coalesce(v.volvieron, 0), coalesce(v.max_visitas, 0),
         least(coalesce(t.n, 0),
               (select count(distinct w.tarjeta_id) from public.wallet_registros w
                  join public.tarjetas tw on tw.id = w.tarjeta_id
                 where tw.local_id = l.id and w.plataforma = 'google')
               + (select count(*) from public.apple_passes a where a.local_id = l.id)),
         (select count(*) from public.tarjetas ts where ts.local_id = l.id and ts.socio_desde is not null),
         (select count(*) from public.canjes c
           where c.local_id = l.id and c.estado = 'confirmado' and c.created_at >= p_desde and c.created_at < p_hasta),
         d.fecha, d.n, dt.dia, ht.hora,
         (select max(substring(p.nombre from '(\d+)\s*%')::integer) from public.premios p where p.local_id = l.id and p.activo)
    from public.locales l
    left join lateral (
      select count(*) as n from public.tarjetas tt where tt.local_id = l.id and tt.created_at < p_hasta
    ) t on true
    left join lateral (
      select sum(x.n)::bigint as visitas, count(*) filter (where x.n >= 2) as volvieron, max(x.n) as max_visitas
        from (select count(*) as n from public.movimientos m
               where m.local_id = l.id and m.tipo = 'suma' and m.created_at >= p_desde and m.created_at < p_hasta
               group by m.tarjeta_id) x
    ) v on true
    left join lateral (
      select (m.created_at at time zone l.zona_horaria)::date as fecha, count(*) as n
        from public.movimientos m
       where m.local_id = l.id and m.tipo = 'suma' and m.created_at >= p_desde and m.created_at < p_hasta
       group by 1 order by 2 desc, 1 limit 1
    ) d on true
    left join lateral (
      select extract(isodow from m.created_at at time zone l.zona_horaria)::integer as dia
        from public.movimientos m
       where m.local_id = l.id and m.tipo = 'suma' and m.created_at >= p_desde and m.created_at < p_hasta
       group by 1 order by count(*) desc, 1 limit 1
    ) dt on true
    left join lateral (
      select extract(hour from m.created_at at time zone l.zona_horaria)::integer as hora
        from public.movimientos m
       where m.local_id = l.id and m.tipo = 'suma' and m.created_at >= p_desde and m.created_at < p_hasta
       group by 1 order by count(*) desc, 1 limit 1
    ) ht on true
   where l.activo;
$$;

revoke execute on function public.wrapped_locales(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.wrapped_locales(timestamptz, timestamptz) to service_role;
