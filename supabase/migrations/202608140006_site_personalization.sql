begin;

-- Fase 7: personalización del sitio público, onboarding y cambio seguro de template.
-- Todas las operaciones son aditivas: no se elimina ni se reescribe ninguna columna previa.

-- Usada dentro de constraints CHECK: debe ser inmutable y ejecutable por los
-- mismos roles que escriben en la tabla, o cualquier UPDATE fallaría.
create or replace function public.is_public_url(p_url text)
returns boolean
language sql
immutable
set search_path = pg_catalog, public, pg_temp
as $$
  select p_url is null
    or (char_length(p_url) between 11 and 1000 and p_url ~ '^https?://[^[:space:]]+$');
$$;

alter table public.barberia_settings
  add column if not exists hero_title text,
  add column if not exists hero_subtitle text,
  add column if not exists hero_cta_label text,
  add column if not exists hero_secondary_image_url text,
  add column if not exists about_title text,
  add column if not exists about_body text,
  add column if not exists services_title text,
  add column if not exists services_subtitle text,
  add column if not exists team_title text,
  add column if not exists team_subtitle text,
  add column if not exists booking_title text,
  add column if not exists booking_subtitle text,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists og_image_url text,
  add column if not exists favicon_url text,
  add column if not exists tiktok_url text,
  add column if not exists youtube_url text,
  add column if not exists website_url text,
  add column if not exists color_preset text not null default 'custom',
  add column if not exists onboarding_completed_at timestamptz;

alter table public.barberia_settings
  add constraint barberia_settings_color_preset_check
    check (color_preset in ('custom', 'onyx', 'ember', 'sand', 'forest', 'indigo')),
  add constraint barberia_settings_hero_title_check
    check (hero_title is null or char_length(hero_title) between 2 and 120),
  add constraint barberia_settings_hero_subtitle_check
    check (hero_subtitle is null or char_length(hero_subtitle) between 2 and 320),
  add constraint barberia_settings_hero_cta_check
    check (hero_cta_label is null or char_length(hero_cta_label) between 2 and 40),
  add constraint barberia_settings_about_title_check
    check (about_title is null or char_length(about_title) between 2 and 120),
  add constraint barberia_settings_about_body_check
    check (about_body is null or char_length(about_body) between 2 and 1200),
  add constraint barberia_settings_services_title_check
    check (services_title is null or char_length(services_title) between 2 and 120),
  add constraint barberia_settings_services_subtitle_check
    check (services_subtitle is null or char_length(services_subtitle) between 2 and 320),
  add constraint barberia_settings_team_title_check
    check (team_title is null or char_length(team_title) between 2 and 120),
  add constraint barberia_settings_team_subtitle_check
    check (team_subtitle is null or char_length(team_subtitle) between 2 and 320),
  add constraint barberia_settings_booking_title_check
    check (booking_title is null or char_length(booking_title) between 2 and 120),
  add constraint barberia_settings_booking_subtitle_check
    check (booking_subtitle is null or char_length(booking_subtitle) between 2 and 320),
  add constraint barberia_settings_seo_title_check
    check (seo_title is null or char_length(seo_title) between 2 and 70),
  add constraint barberia_settings_seo_description_check
    check (seo_description is null or char_length(seo_description) between 2 and 200),
  add constraint barberia_settings_hero_secondary_url_check
    check (public.is_public_url(hero_secondary_image_url)),
  add constraint barberia_settings_og_image_url_check
    check (public.is_public_url(og_image_url)),
  add constraint barberia_settings_favicon_url_check
    check (public.is_public_url(favicon_url)),
  add constraint barberia_settings_tiktok_url_check
    check (public.is_public_url(tiktok_url)),
  add constraint barberia_settings_youtube_url_check
    check (public.is_public_url(youtube_url)),
  add constraint barberia_settings_website_url_check
    check (public.is_public_url(website_url));

comment on column public.barberia_settings.color_preset is
  'Paleta elegida en el panel. "custom" usa primary_color y accent_color tal cual.';
comment on column public.barberia_settings.onboarding_completed_at is
  'Primera vez que la barbería superó la lista de verificación y se publicó.';

-- Estado de onboarding calculado en PostgreSQL: una sola definición para panel y publicación.
create or replace function public.barberia_onboarding_state(p_barberia_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  with tenant as (
    select b.id, b.name, b.status, bs.*
    from public.barberias b
    join public.barberia_settings bs on bs.barberia_id = b.id
    where b.id = p_barberia_id
  ), counters as (
    select
      (select count(*) from public.services s
        where s.barberia_id = p_barberia_id and s.is_active) as active_services,
      (select count(*) from public.barbers br
        where br.barberia_id = p_barberia_id and br.is_active) as active_barbers,
      (select count(*) from public.barber_services bsv
        where bsv.barberia_id = p_barberia_id and bsv.is_active) as barber_services,
      (select count(*) from public.business_hours bh
        where bh.barberia_id = p_barberia_id and bh.is_active) as business_hours,
      (select count(*) from public.barber_hours bhr
        where bhr.barberia_id = p_barberia_id and bhr.is_active) as barber_hours,
      (select count(*) from public.barberia_domains bd
        where bd.barberia_id = p_barberia_id and bd.status = 'active') as active_domains,
      (select count(*) from public.barberia_media bm
        where bm.barberia_id = p_barberia_id and bm.is_active and bm.kind = 'gallery') as gallery
  ), steps as (
    select jsonb_build_array(
      jsonb_build_object(
        'key', 'identity',
        'label', 'Datos básicos',
        'required', true,
        'done', t.description is not null and char_length(trim(t.description)) > 0,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'branding',
        'label', 'Logo e imagen principal',
        'required', true,
        'done', t.logo_url is not null or t.hero_image_url is not null,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'contact',
        'label', 'Contacto y ubicación',
        'required', true,
        'done', (t.contact_phone is not null or t.whatsapp_phone is not null)
          and t.address is not null,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'services',
        'label', 'Servicios y precios',
        'required', true,
        'done', c.active_services > 0,
        'route', '/admin/servicios'
      ),
      jsonb_build_object(
        'key', 'barbers',
        'label', 'Barberos',
        'required', true,
        'done', c.active_barbers > 0 and c.barber_services > 0,
        'route', '/admin/barberos'
      ),
      jsonb_build_object(
        'key', 'hours',
        'label', 'Horarios de atención',
        'required', true,
        'done', c.business_hours > 0 and c.barber_hours > 0,
        'route', '/admin/horarios'
      ),
      jsonb_build_object(
        'key', 'template',
        'label', 'Diseño del sitio',
        'required', true,
        'done', t.template_id is not null,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'domain',
        'label', 'Dominio o subdominio',
        'required', true,
        'done', c.active_domains > 0,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'gallery',
        'label', 'Galería de fotografías',
        'required', false,
        'done', c.gallery > 0,
        'route', '/admin/configuracion'
      ),
      jsonb_build_object(
        'key', 'seo',
        'label', 'Título y descripción para buscadores',
        'required', false,
        'done', t.seo_title is not null and t.seo_description is not null,
        'route', '/admin/configuracion'
      )
    ) as items, t.status as tenant_status, t.is_published, t.onboarding_completed_at
    from tenant t
    cross join counters c
  )
  select jsonb_build_object(
    'barberia_id', p_barberia_id,
    'tenant_status', s.tenant_status,
    'is_published', s.is_published,
    'onboarding_completed_at', s.onboarding_completed_at,
    'steps', s.items,
    'required_total', (
      select count(*) from jsonb_array_elements(s.items) e
      where (e ->> 'required')::boolean
    ),
    'required_done', (
      select count(*) from jsonb_array_elements(s.items) e
      where (e ->> 'required')::boolean and (e ->> 'done')::boolean
    ),
    'optional_done', (
      select count(*) from jsonb_array_elements(s.items) e
      where not (e ->> 'required')::boolean and (e ->> 'done')::boolean
    ),
    'ready_to_publish', not exists (
      select 1 from jsonb_array_elements(s.items) e
      where (e ->> 'required')::boolean and not (e ->> 'done')::boolean
    ),
    'pending', coalesce((
      select jsonb_agg(e ->> 'key' order by e ->> 'key')
      from jsonb_array_elements(s.items) e
      where (e ->> 'required')::boolean and not (e ->> 'done')::boolean
    ), '[]'::jsonb)
  )
  from steps s;
$$;

create or replace function public.get_barberia_onboarding_status(p_barberia_id uuid)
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

  return public.barberia_onboarding_state(p_barberia_id);
end;
$$;

-- Cambiar el template sólo toca barberia_settings.template_id. Ningún dato operativo se altera.
create or replace function public.set_barberia_template(
  p_barberia_id uuid,
  p_template_code text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_code text := lower(trim(coalesce(p_template_code, '')));
  v_template_id uuid;
  v_previous_code text;
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'BARBERIA_ADMIN_REQUIRED';
  end if;

  select id into v_template_id
  from public.templates
  where code = v_code and is_active;

  if v_template_id is null then
    raise exception using errcode = '22023', message = 'INVALID_TEMPLATE';
  end if;

  select t.code into v_previous_code
  from public.barberia_settings bs
  join public.templates t on t.id = bs.template_id
  where bs.barberia_id = p_barberia_id;

  if v_previous_code is null then
    raise exception using errcode = 'P0002', message = 'BARBERIA_NOT_FOUND';
  end if;

  update public.barberia_settings
  set template_id = v_template_id
  where barberia_id = p_barberia_id;

  insert into public.audit_logs (
    barberia_id, actor_user_id, action, entity_name, record_id, old_values, new_values
  ) values (
    p_barberia_id,
    auth.uid(),
    'TEMPLATE_CHANGED',
    'barberia_settings',
    p_barberia_id,
    jsonb_build_object('template_code', v_previous_code),
    jsonb_build_object('template_code', v_code)
  );

  return jsonb_build_object(
    'barberia_id', p_barberia_id,
    'previous_template', v_previous_code,
    'template', v_code
  );
end;
$$;

create or replace function public.set_barberia_publication(
  p_barberia_id uuid,
  p_is_published boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_state jsonb;
  v_status public.barberia_status;
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'BARBERIA_ADMIN_REQUIRED';
  end if;

  select status into v_status from public.barberias where id = p_barberia_id;
  if v_status is null then
    raise exception using errcode = 'P0002', message = 'BARBERIA_NOT_FOUND';
  end if;
  if v_status in ('suspended', 'archived') then
    raise exception using errcode = '22023', message = 'BARBERIA_NOT_PUBLISHABLE';
  end if;

  v_state := public.barberia_onboarding_state(p_barberia_id);

  if p_is_published and not (v_state ->> 'ready_to_publish')::boolean then
    raise exception using
      errcode = '22023',
      message = 'ONBOARDING_INCOMPLETE',
      detail = v_state ->> 'pending';
  end if;

  update public.barberias
  set status = case when p_is_published then 'active' else status end
  where id = p_barberia_id;

  update public.barberia_settings
  set
    is_published = p_is_published,
    onboarding_completed_at = case
      when p_is_published then coalesce(onboarding_completed_at, now())
      else onboarding_completed_at
    end
  where barberia_id = p_barberia_id;

  return public.barberia_onboarding_state(p_barberia_id);
end;
$$;

-- Alta completa de una barbería nueva sin tocar código fuente.
create or replace function public.provision_barberia(
  p_name text,
  p_slug text,
  p_hostname text,
  p_template_code text default 'urban',
  p_timezone text default 'America/Bogota',
  p_currency text default 'COP',
  p_admin_user_id uuid default auth.uid()
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_barberia_id uuid;
begin
  if not public.is_platform_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'PLATFORM_ADMIN_REQUIRED';
  end if;

  v_barberia_id := public.create_barberia(
    p_name,
    p_slug,
    p_hostname,
    p_template_code,
    coalesce(p_admin_user_id, auth.uid())
  );

  update public.barberias
  set
    timezone = coalesce(nullif(trim(p_timezone), ''), 'America/Bogota'),
    currency = upper(coalesce(nullif(trim(p_currency), ''), 'COP'))
  where id = v_barberia_id;

  insert into public.business_hours (barberia_id, weekday, opens_at, closes_at)
  select v_barberia_id, weekday, time '09:00', time '19:00'
  from generate_series(1, 6) as weekday
  on conflict do nothing;

  return jsonb_build_object(
    'barberia_id', v_barberia_id,
    'slug', lower(trim(p_slug)),
    'hostname', regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', ''),
    'onboarding', public.barberia_onboarding_state(v_barberia_id)
  );
end;
$$;

-- Contrato público ampliado: mismos datos operativos, más contenido editorial y SEO por tenant.
create or replace function public.resolve_public_barberia(p_hostname text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'id', b.id,
    'slug', b.slug,
    'name', b.name,
    'timezone', b.timezone,
    'currency', b.currency,
    'template', jsonb_build_object(
      'id', t.id,
      'code', t.code,
      'name', t.name,
      'version', t.version
    ),
    'branding', jsonb_build_object(
      'tagline', settings.tagline,
      'description', settings.description,
      'logo_url', settings.logo_url,
      'hero_image_url', settings.hero_image_url,
      'primary_color', settings.primary_color,
      'accent_color', settings.accent_color,
      'color_preset', settings.color_preset
    ),
    'content', jsonb_build_object(
      'hero_title', settings.hero_title,
      'hero_subtitle', settings.hero_subtitle,
      'hero_cta_label', settings.hero_cta_label,
      'hero_secondary_image_url', settings.hero_secondary_image_url,
      'about_title', settings.about_title,
      'about_body', settings.about_body,
      'services_title', settings.services_title,
      'services_subtitle', settings.services_subtitle,
      'team_title', settings.team_title,
      'team_subtitle', settings.team_subtitle,
      'booking_title', settings.booking_title,
      'booking_subtitle', settings.booking_subtitle
    ),
    'seo', jsonb_build_object(
      'title', settings.seo_title,
      'description', settings.seo_description,
      'og_image_url', settings.og_image_url,
      'favicon_url', settings.favicon_url
    ),
    'contact', jsonb_build_object(
      'phone', settings.contact_phone,
      'whatsapp', settings.whatsapp_phone,
      'email', settings.email,
      'address', settings.address,
      'city', settings.city,
      'department', settings.department,
      'latitude', settings.latitude,
      'longitude', settings.longitude,
      'google_maps_url', settings.google_maps_url,
      'instagram_url', settings.instagram_url,
      'facebook_url', settings.facebook_url,
      'tiktok_url', settings.tiktok_url,
      'youtube_url', settings.youtube_url,
      'website_url', settings.website_url
    ),
    'booking', jsonb_build_object(
      'slot_interval_minutes', settings.slot_interval_minutes,
      'booking_horizon_days', settings.booking_horizon_days,
      'minimum_notice_minutes', settings.minimum_notice_minutes
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'slug', s.slug,
        'name', s.name,
        'description', s.description,
        'price', s.price,
        'duration_minutes', s.duration_minutes
      ) order by s.sort_order, s.name)
      from public.services s
      where s.barberia_id = b.id and s.is_active
    ), '[]'::jsonb),
    'barbers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', br.id,
        'name', br.name,
        'photo_url', br.photo_url,
        'bio', br.bio,
        'specialty', br.specialty,
        'service_ids', coalesce((
          select jsonb_agg(bs.service_id order by bs.service_id)
          from public.barber_services bs
          where bs.barberia_id = br.barberia_id
            and bs.barber_id = br.id
            and bs.is_active
        ), '[]'::jsonb)
      ) order by br.sort_order, br.name)
      from public.barbers br
      where br.barberia_id = b.id and br.is_active
    ), '[]'::jsonb),
    'hours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', bh.weekday,
        'opens_at', bh.opens_at,
        'closes_at', bh.closes_at
      ) order by bh.weekday, bh.opens_at)
      from public.business_hours bh
      where bh.barberia_id = b.id
        and bh.is_active
        and bh.valid_from <= current_date
        and (bh.valid_until is null or bh.valid_until >= current_date)
    ), '[]'::jsonb),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', bm.kind,
        'url', bm.public_url,
        'alt', bm.alt_text,
        'sort_order', bm.sort_order
      ) order by bm.sort_order, bm.created_at)
      from public.barberia_media bm
      where bm.barberia_id = b.id and bm.is_active
    ), '[]'::jsonb)
  )
  from public.barberia_domains bd
  join public.barberias b on b.id = bd.barberia_id
  join public.barberia_settings settings on settings.barberia_id = b.id
  join public.templates t on t.id = settings.template_id
  where bd.hostname = regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', '')
    and bd.status = 'active'
    and b.status = 'active'
    and settings.is_published
    and t.is_active
  limit 1;
$$;

revoke all on function public.is_public_url(text) from public;
revoke all on function public.barberia_onboarding_state(uuid) from public;
-- Las constraints CHECK evalúan esta función con el rol que ejecuta el UPDATE.
grant execute on function public.is_public_url(text) to anon, authenticated, service_role;
revoke all on function public.get_barberia_onboarding_status(uuid) from public;
revoke all on function public.set_barberia_template(uuid, text) from public;
revoke all on function public.set_barberia_publication(uuid, boolean) from public;
revoke all on function public.provision_barberia(text, text, text, text, text, text, uuid) from public;

grant execute on function public.get_barberia_onboarding_status(uuid)
  to authenticated, service_role;
grant execute on function public.set_barberia_template(uuid, text)
  to authenticated, service_role;
grant execute on function public.set_barberia_publication(uuid, boolean)
  to authenticated, service_role;
grant execute on function public.provision_barberia(text, text, text, text, text, text, uuid)
  to authenticated, service_role;
grant execute on function public.barberia_onboarding_state(uuid) to service_role;

commit;
