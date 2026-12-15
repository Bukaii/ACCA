alter table public.acca_players
  add column if not exists discord_user_id text;

alter table public.acca_players
  drop constraint if exists acca_players_discord_user_id_format;

alter table public.acca_players
  add constraint acca_players_discord_user_id_format
  check (discord_user_id is null or discord_user_id ~ '^[0-9]{17,20}$');
