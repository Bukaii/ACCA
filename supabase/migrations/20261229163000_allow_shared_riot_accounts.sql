alter table public.acca_player_accounts
  drop constraint acca_player_accounts_pkey;

alter table public.acca_player_accounts
  add constraint acca_player_accounts_pkey
  primary key (puuid, alias_key);
