-- =============================================================================
-- Escalera de premios (pedido de Di Vinée): canjear no descuenta puntos.
--  - locales.premios_escalera: con la escalera, cada premio se canjea una vez por
--    vuelta y los puntos siguen sumando para el próximo. El premio más alto del
--    grupo de la tarjeta cierra la vuelta: descuenta sus puntos (los que sobran
--    quedan) y todos los premios vuelven a estar disponibles.
--  - tarjetas.vuelta_desde: inicio de la vuelta actual (los canjes posteriores
--    cuentan como usados). null = desde el principio.
--  - movimientos: un canje de escalera queda registrado con 0 puntos.
-- =============================================================================

alter table public.locales add column if not exists premios_escalera boolean not null default false;
comment on column public.locales.premios_escalera is 'Escalera: canjear no descuenta puntos; cada premio una vez por vuelta y el más alto cierra la vuelta.';

alter table public.tarjetas add column if not exists vuelta_desde timestamptz;
comment on column public.tarjetas.vuelta_desde is 'Escalera: inicio de la vuelta actual (los canjes posteriores cuentan como usados). null = desde el principio.';
grant select (vuelta_desde) on public.tarjetas to authenticated;

alter table public.movimientos drop constraint movimientos_signo;
alter table public.movimientos add constraint movimientos_signo check (
  (tipo in ('suma', 'regalo') and puntos > 0) or (tipo = 'canje' and puntos <= 0)
);

create or replace function public.canjear_al_toque(
  p_tarjeta_id uuid,
  p_premio_id uuid,
  p_minutos integer default 5,
  p_mozo_confirmado uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tarjeta  public.tarjetas%rowtype;
  v_premio   public.premios%rowtype;
  v_canje_id uuid;
  v_mov_id   uuid;
  v_mozo     uuid;
  v_escalera boolean;
  v_cierra   boolean := false;
  v_descuento integer;
begin
  select * into v_tarjeta from public.tarjetas where id = p_tarjeta_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'tarjeta_inexistente');
  end if;

  if v_tarjeta.ultimo_toque_en is null
     or v_tarjeta.ultimo_toque_en < now() - make_interval(mins => p_minutos)
     or v_tarjeta.ultimo_toque_mozo_id is null
     or not exists (select 1 from public.mozos where id = v_tarjeta.ultimo_toque_mozo_id and activo) then
    return jsonb_build_object('ok', false, 'motivo', 'sin_toque');
  end if;

  v_mozo := v_tarjeta.ultimo_toque_mozo_id;
  -- Toque con un chip de link fijo: hace falta la confirmación (PIN) de alguien del local.
  if exists (select 1 from public.chips where id = v_tarjeta.ultimo_toque_chip_id and modo = 'prueba') then
    if p_mozo_confirmado is null then
      return jsonb_build_object('ok', false, 'motivo', 'requiere_pin');
    end if;
    if not exists (select 1 from public.mozos
                    where id = p_mozo_confirmado and local_id = v_tarjeta.local_id and activo) then
      return jsonb_build_object('ok', false, 'motivo', 'pin_invalido');
    end if;
    v_mozo := p_mozo_confirmado;
  end if;

  select * into v_premio from public.premios
   where id = p_premio_id and local_id = v_tarjeta.local_id and activo;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'premio_invalido');
  end if;
  -- Premio de un grupo (socios / no socios): sólo lo canjea una tarjeta de ese grupo.
  if v_premio.para <> 'todos' and (v_premio.para = 'socios') <> (v_tarjeta.socio_desde is not null) then
    return jsonb_build_object('ok', false, 'motivo', 'premio_invalido');
  end if;

  if v_tarjeta.puntos < v_premio.puntos_necesarios then
    return jsonb_build_object('ok', false, 'motivo', 'puntos_insuficientes');
  end if;

  -- Escalera: canjear no descuenta puntos. Cada premio se canjea una vez por vuelta;
  -- el más alto del grupo de la tarjeta cierra la vuelta (descuenta sus puntos y
  -- la escalera vuelve a empezar, con los puntos que sobren).
  v_descuento := v_premio.puntos_necesarios;
  select l.premios_escalera into v_escalera from public.locales l where l.id = v_tarjeta.local_id;
  if v_escalera then
    if exists (select 1 from public.canjes c
                where c.tarjeta_id = p_tarjeta_id and c.premio_id = p_premio_id and c.estado = 'confirmado'
                  and c.created_at > coalesce(v_tarjeta.vuelta_desde, '-infinity'::timestamptz)) then
      return jsonb_build_object('ok', false, 'motivo', 'premio_invalido');
    end if;
    v_cierra := v_premio.puntos_necesarios >= (
      select max(p.puntos_necesarios) from public.premios p
       where p.local_id = v_tarjeta.local_id and p.activo
         and (p.para = 'todos' or (p.para = 'socios') = (v_tarjeta.socio_desde is not null)));
    if not v_cierra then
      v_descuento := 0;
    end if;
  end if;

  update public.canjes
     set estado = case when expira_en < now() then 'expirado' else 'cancelado' end, resuelto_en = now()
   where tarjeta_id = p_tarjeta_id and estado = 'pendiente';

  insert into public.canjes (tarjeta_id, local_id, premio_id, estado, mozo_id, resuelto_en)
  values (p_tarjeta_id, v_tarjeta.local_id, p_premio_id, 'confirmado', v_mozo, now())
  returning id into v_canje_id;

  insert into public.movimientos (tarjeta_id, local_id, mozo_id, chip_id, canje_id, tipo, puntos, origen)
  values (p_tarjeta_id, v_tarjeta.local_id, v_mozo, v_tarjeta.ultimo_toque_chip_id,
          v_canje_id, 'canje', -v_descuento, v_tarjeta.ultimo_toque_origen)
  returning id into v_mov_id;

  update public.tarjetas
     set puntos = puntos - v_descuento, actualizada_en = now(),
         ultimo_toque_en = null,
         vuelta_desde = case when v_cierra then now() else vuelta_desde end
   where id = p_tarjeta_id
  returning puntos into v_tarjeta.puntos;

  return jsonb_build_object('ok', true, 'puntos', v_tarjeta.puntos, 'movimiento_id', v_mov_id, 'premio', v_premio.nombre);
end;
$$;
