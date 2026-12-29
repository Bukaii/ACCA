alter table public.acca_match_archives
  add column if not exists match_type text not null default 'flex';

alter table public.acca_match_jobs
  add column if not exists match_type text not null default 'flex';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.acca_match_archives'::regclass
      and conname = 'acca_match_archives_match_type_check'
  ) then
    alter table public.acca_match_archives
      add constraint acca_match_archives_match_type_check
      check (match_type in ('flex', 'scrim', 'tournament'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.acca_match_jobs'::regclass
      and conname = 'acca_match_jobs_match_type_check'
  ) then
    alter table public.acca_match_jobs
      add constraint acca_match_jobs_match_type_check
      check (match_type in ('flex', 'scrim', 'tournament'));
  end if;
end
$$;

create index if not exists acca_match_archives_match_type_idx
  on public.acca_match_archives (match_type, stored_at desc);
create index if not exists acca_match_jobs_match_type_status_idx
  on public.acca_match_jobs (match_type, status, updated_at desc);
