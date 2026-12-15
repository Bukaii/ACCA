create table if not exists public.acca_audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  event_type text not null,
  category text not null check (category in ('jugadores', 'partidas', 'sistema')),
  actor_discord_id text,
  actor_username text,
  guild_id text,
  entity_type text,
  entity_id text,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  source text not null default 'worker'
);

create index if not exists acca_audit_logs_occurred_at_idx
  on public.acca_audit_logs (occurred_at desc, id desc);

create index if not exists acca_audit_logs_category_occurred_at_idx
  on public.acca_audit_logs (category, occurred_at desc, id desc);

alter table public.acca_audit_logs enable row level security;
revoke all on public.acca_audit_logs from anon, authenticated;
grant all on public.acca_audit_logs to service_role;
grant usage, select on sequence public.acca_audit_logs_id_seq to service_role;

-- Backfill: reconstruct only facts that the existing canonical tables still prove.
insert into public.acca_audit_logs (
  occurred_at, event_type, category, entity_type, entity_id, summary, details, source
)
select
  p.created_at,
  'PLAYER_REGISTERED',
  'jugadores',
  'player',
  p.alias_key,
  'Jugador existente al iniciar el registro de auditoría: ' || p.alias,
  jsonb_build_object('alias', p.alias, 'backfill', true, 'historical_detail', 'Se conserva la fecha de creación disponible; no existe historial previo de cambios.'),
  'historical_backfill'
from public.acca_players p
where not exists (
  select 1 from public.acca_audit_logs l
  where l.source = 'historical_backfill'
    and l.event_type = 'PLAYER_REGISTERED'
    and l.entity_id = p.alias_key
);

insert into public.acca_audit_logs (
  occurred_at, event_type, category, entity_type, entity_id, summary, details, source
)
select
  a.updated_at,
  'ACCOUNT_LINKED',
  'jugadores',
  'player_account',
  a.alias_key,
  'Cuenta Riot registrada para ' || p.alias,
  jsonb_build_object(
    'alias', p.alias,
    'riot_id', a.riot_id,
    'riot_ids', to_jsonb(a.riot_ids),
    'backfill', true,
    'historical_detail', 'Estado reconstruido desde la cuenta vigente; no se conserva el historial de ediciones anterior.'
  ),
  'historical_backfill'
from public.acca_player_accounts a
join public.acca_players p on p.alias_key = a.alias_key
where not exists (
  select 1 from public.acca_audit_logs l
  where l.source = 'historical_backfill'
    and l.event_type = 'ACCOUNT_LINKED'
    and l.entity_id = a.alias_key
    and l.details ->> 'riot_id' = a.riot_id
);

insert into public.acca_audit_logs (
  occurred_at, event_type, category, entity_type, entity_id, summary, details, source
)
select
  now(),
  'DISCORD_LINKED',
  'jugadores',
  'player',
  p.alias_key,
  'Discord vinculado a ' || p.alias,
  jsonb_build_object('alias', p.alias, 'discord_user_id', p.discord_user_id, 'backfill', true),
  'historical_backfill'
from public.acca_players p
where p.discord_user_id is not null
  and not exists (
    select 1 from public.acca_audit_logs l
    where l.source = 'historical_backfill'
      and l.event_type = 'DISCORD_LINKED'
      and l.entity_id = p.alias_key
  );

insert into public.acca_audit_logs (
  occurred_at, event_type, category, actor_discord_id, entity_type, entity_id, summary, details, source
)
select
  j.created_at,
  'MATCH_REQUESTED',
  'partidas',
  j.requested_by,
  'match',
  j.match_id,
  'Solicitud histórica de registro de partida: ' || j.match_id,
  jsonb_build_object('backfill', true, 'historical_detail', 'Solicitud reconstruida desde requested_by y created_at del trabajo vigente.'),
  'historical_backfill'
from public.acca_match_jobs j
where j.requested_by is not null
  and not exists (
    select 1 from public.acca_audit_logs l
    where l.source = 'historical_backfill'
      and l.event_type = 'MATCH_REQUESTED'
      and l.entity_id = j.match_id
  );

insert into public.acca_audit_logs (
  occurred_at, event_type, category, entity_type, entity_id, summary, details, source
)
select
  j.updated_at,
  'MATCH_STATE_SNAPSHOT',
  'partidas',
  'match',
  j.match_id,
  'Estado actual de la partida ' || j.match_id || ': ' || j.status,
  jsonb_build_object(
    'status', j.status,
    'attempts', j.attempts,
    'error_message', j.error_message,
    'created_at', j.created_at,
    'archived_at', j.archived_at,
    'backfill', true,
    'historical_detail', 'Snapshot del estado disponible al activar auditoría; no es posible reconstruir transiciones anteriores.'
  ),
  'historical_backfill'
from public.acca_match_jobs j
where not exists (
  select 1 from public.acca_audit_logs l
  where l.source = 'historical_backfill'
    and l.event_type = 'MATCH_STATE_SNAPSHOT'
    and l.entity_id = j.match_id
);

insert into public.acca_audit_logs (
  occurred_at, event_type, category, entity_type, entity_id, summary, details, source
)
select
  a.stored_at,
  'MATCH_ARCHIVED',
  'partidas',
  'match',
  a.match_id,
  'Partida archivada: ' || a.match_id,
  jsonb_build_object('stored_at', a.stored_at, 'backfill', true),
  'historical_backfill'
from public.acca_match_archives a
where not exists (
  select 1 from public.acca_audit_logs l
  where l.source = 'historical_backfill'
    and l.event_type = 'MATCH_ARCHIVED'
    and l.entity_id = a.match_id
);
