begin;

-- Etapa 8: gestión de accesos por barbería.
--
-- Hasta ahora la única forma de dar acceso al dueño o a un barbero era insertar
-- la fila de `barberia_memberships` a mano. Estas funciones lo convierten en una
-- operación de producto, auditada y acotada al tenant.

-- Lista el equipo con acceso, resolviendo el correo desde auth.users.
-- Es security definer porque `auth.users` no es legible por `authenticated`.
create or replace function public.list_barberia_access(p_barberia_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'BARBERIA_ADMIN_REQUIRED';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'membership_id', bm.id,
      'profile_id', bm.profile_id,
      'full_name', p.full_name,
      'email', u.email,
      'role', bm.role,
      'is_active', bm.is_active,
      'created_at', bm.created_at
    ) order by bm.is_active desc, bm.role, p.full_name)
    from public.barberia_memberships bm
    join public.profiles p on p.id = bm.profile_id
    join auth.users u on u.id = bm.profile_id
    where bm.barberia_id = p_barberia_id
  ), '[]'::jsonb);
end;
$$;

-- Concede acceso a una cuenta ya registrada. No crea usuarios: la persona debe
-- haberse registrado antes, de modo que su contraseña nunca pasa por el panel.
create or replace function public.grant_barberia_access(
  p_barberia_id uuid,
  p_email text,
  p_role public.membership_role
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_profile_id uuid;
  v_membership_id uuid;
  v_reactivated boolean := false;
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'BARBERIA_ADMIN_REQUIRED';
  end if;

  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using errcode = '22023', message = 'INVALID_EMAIL';
  end if;

  select u.id into v_profile_id
  from auth.users u
  where lower(u.email) = v_email;

  if v_profile_id is null then
    raise exception using errcode = 'P0002', message = 'USER_NOT_REGISTERED';
  end if;

  -- Si la membresía existía desactivada se reactiva en lugar de duplicarla.
  select id, true into v_membership_id, v_reactivated
  from public.barberia_memberships
  where barberia_id = p_barberia_id
    and profile_id = v_profile_id
    and role = p_role;

  if v_membership_id is not null then
    update public.barberia_memberships
    set is_active = true, assigned_by = auth.uid()
    where id = v_membership_id;
  else
    insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by)
    values (p_barberia_id, v_profile_id, p_role, auth.uid())
    returning id into v_membership_id;
    v_reactivated := false;
  end if;

  insert into public.audit_logs (
    barberia_id, actor_user_id, action, entity_name, record_id, new_values
  ) values (
    p_barberia_id,
    auth.uid(),
    'ACCESS_GRANTED',
    'barberia_memberships',
    v_membership_id,
    jsonb_build_object('profile_id', v_profile_id, 'role', p_role)
  );

  return jsonb_build_object(
    'membership_id', v_membership_id,
    'profile_id', v_profile_id,
    'role', p_role,
    'reactivated', v_reactivated
  );
end;
$$;

-- Retira el acceso desactivando la membresía: el histórico de citas y ventas
-- atribuidas a esa persona debe permanecer intacto.
create or replace function public.revoke_barberia_access(
  p_barberia_id uuid,
  p_membership_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_profile_id uuid;
  v_role public.membership_role;
  v_remaining integer;
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'BARBERIA_ADMIN_REQUIRED';
  end if;

  select profile_id, role into v_profile_id, v_role
  from public.barberia_memberships
  where id = p_membership_id and barberia_id = p_barberia_id;

  if v_profile_id is null then
    raise exception using errcode = 'P0002', message = 'MEMBERSHIP_NOT_FOUND';
  end if;

  -- Una barbería nunca puede quedarse sin administrador activo.
  if v_role = 'admin_barberia' then
    select count(*) into v_remaining
    from public.barberia_memberships
    where barberia_id = p_barberia_id
      and role = 'admin_barberia'
      and is_active
      and id <> p_membership_id;

    if v_remaining = 0 then
      raise exception using errcode = '23514', message = 'LAST_ADMIN_CANNOT_BE_REMOVED';
    end if;
  end if;

  update public.barberia_memberships
  set is_active = false
  where id = p_membership_id and barberia_id = p_barberia_id;

  insert into public.audit_logs (
    barberia_id, actor_user_id, action, entity_name, record_id, new_values
  ) values (
    p_barberia_id,
    auth.uid(),
    'ACCESS_REVOKED',
    'barberia_memberships',
    p_membership_id,
    jsonb_build_object('profile_id', v_profile_id, 'role', v_role)
  );

  return jsonb_build_object('membership_id', p_membership_id, 'is_active', false);
end;
$$;

revoke all on function public.list_barberia_access(uuid) from public;
revoke all on function public.grant_barberia_access(uuid, text, public.membership_role) from public;
revoke all on function public.revoke_barberia_access(uuid, uuid) from public;

grant execute on function public.list_barberia_access(uuid) to authenticated, service_role;
grant execute on function public.grant_barberia_access(uuid, text, public.membership_role)
  to authenticated, service_role;
grant execute on function public.revoke_barberia_access(uuid, uuid) to authenticated, service_role;

commit;
