begin;

create or replace function public.get_agenda_for_date(
  p_barberia_id uuid,
  p_date date
)
returns setof public.appointments
language sql
stable
security invoker
set search_path = pg_catalog, public, pg_temp
as $$
  select appointment.*
  from public.appointments appointment
  join public.barberias barberia on barberia.id = appointment.barberia_id
  where appointment.barberia_id = p_barberia_id
    and (appointment.starts_at at time zone barberia.timezone)::date = p_date
  order by appointment.starts_at, appointment.barber_id;
$$;

revoke all on function public.get_agenda_for_date(uuid, date) from public;
grant execute on function public.get_agenda_for_date(uuid, date) to authenticated, service_role;

commit;
