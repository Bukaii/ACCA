alter table public.acca_player_accounts
  add column if not exists platform_region text,
  add column if not exists profile_icon_id integer,
  add column if not exists summoner_level integer,
  add column if not exists profile_updated_at timestamptz;

alter table public.acca_player_accounts
  add constraint acca_player_accounts_profile_icon_nonnegative
    check (profile_icon_id is null or profile_icon_id >= 0),
  add constraint acca_player_accounts_summoner_level_nonnegative
    check (summoner_level is null or summoner_level >= 0);
