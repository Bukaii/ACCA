alter table public.acca_match_archives
  add column if not exists is_enabled boolean not null default true;

alter table public.acca_match_jobs
  add column if not exists is_enabled boolean not null default true;

create index if not exists acca_match_archives_enabled_type_stored_idx
  on public.acca_match_archives (match_type, stored_at desc)
  where is_enabled = true;

create index if not exists acca_match_jobs_enabled_status_updated_idx
  on public.acca_match_jobs (status, updated_at desc)
  where is_enabled = true;

create or replace function public.set_match_enabled(
  p_match_id text,
  p_is_enabled boolean
)
returns table (
  match_id text,
  previous_is_enabled boolean,
  is_enabled boolean,
  match_type text
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  previous_enabled boolean;
  category text;
begin
  select archive.is_enabled, archive.match_type
    into previous_enabled, category
    from public.acca_match_archives as archive
    where archive.match_id = p_match_id
    for update;

  if not found then
    return;
  end if;

  update public.acca_match_archives
    set is_enabled = p_is_enabled
    where public.acca_match_archives.match_id = p_match_id;

  update public.acca_match_jobs
    set is_enabled = p_is_enabled, updated_at = now()
    where public.acca_match_jobs.match_id = p_match_id;

  return query
    select p_match_id, previous_enabled, p_is_enabled, category;
end;
$$;

revoke all on function public.set_match_enabled(text, boolean) from public, anon, authenticated;
grant execute on function public.set_match_enabled(text, boolean) to service_role;
