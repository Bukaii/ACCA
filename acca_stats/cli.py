"""Export public ACCA dashboard data from processed input or Supabase archives."""
import argparse
import json
import os
import sys
from datetime import datetime, timezone
from dotenv import load_dotenv
from . import supabase_archive
from .web_export import _int, build_web_data, build_match_document

def write_web_snapshots(documents, output="data/web", players=None):
    """Write public snapshots while avoiding timestamp-only commits."""
    documents = sorted(documents, key=lambda row: (
        str(row.get("date_utc") or ""), str(row.get("match_id") or "")
    ), reverse=True)
    generated_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    previous_path = os.path.join(output, "matches.json")
    previous = {}
    try:
        with open(previous_path, encoding="utf-8") as previous_file:
            previous = json.load(previous_file)
    except (OSError, ValueError, TypeError):
        pass
    source = {"generated_at": generated_at, "matches": documents, "players": players or []}
    result = build_web_data(source, output)
    if previous.get("matches") == result["matches"] and previous.get("generated_at"):
        result = build_web_data({
            "generated_at": previous["generated_at"], "matches": documents,
            "players": players or [],
        }, output)
    metrics = result["overview"]
    print(f"Dashboard JSON regenerados: {metrics['matches_count']} partidas, "
          f"{metrics['players_count']} jugadores.")
    return result



def export_web_from_supabase(output="data/web"):
    """Regenerate public dashboard snapshots from canonical archived Supabase matches."""
    if not supabase_archive.configured():
        raise RuntimeError("Faltan credenciales de Supabase para exportar el dashboard")
    import requests
    base = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/"
    key = os.environ["SUPABASE_SECRET_KEY"]
    headers = {"apikey": key, "Authorization": "Bearer " + key}
    accounts_response = requests.get(
        base + "acca_player_accounts",
        params={"select": "puuid,alias_key,riot_id,profile_icon_id,summoner_level,profile_updated_at"},
        headers=headers, timeout=30
    )
    accounts_response.raise_for_status()
    account_rows = accounts_response.json()
    players_response = requests.get(
        base + "acca_players", params={"select": "alias_key,alias"},
        headers=headers, timeout=30
    )
    players_response.raise_for_status()
    player_aliases = {
        str(player.get("alias_key") or ""): str(player.get("alias") or "").strip()
        for player in players_response.json() if player.get("alias_key") and player.get("alias")
    }
    riot_ids_by_alias = {}
    profiles_by_alias = {}
    for account in account_rows:
        alias_key = str(account.get("alias_key") or "")
        riot_id = str(account.get("riot_id") or "").strip()
        if alias_key and riot_id:
            riot_ids_by_alias.setdefault(alias_key, set()).add(riot_id)
        if not alias_key:
            continue
        profile = {
            "profile_icon_id": _int(account.get("profile_icon_id")),
            "summoner_level": _int(account.get("summoner_level")),
            "profile_updated_at": str(account.get("profile_updated_at") or ""),
        }
        if profile["profile_icon_id"] <= 0 or profile["summoner_level"] <= 0:
            continue
        current = profiles_by_alias.get(alias_key)
        if current is None or profile["profile_updated_at"] > current["profile_updated_at"]:
            profiles_by_alias[alias_key] = profile
    public_players = [
        {
            "alias": alias,
            "riot_ids": sorted(riot_ids_by_alias.get(alias_key, set())),
            "profile_icon_id": profiles_by_alias.get(alias_key, {}).get("profile_icon_id", 0),
            "summoner_level": profiles_by_alias.get(alias_key, {}).get("summoner_level", 0),
        }
        for alias_key, alias in player_aliases.items()
    ]
    web_registered = {
        str(account.get("puuid") or ""): player_aliases.get(
            str(account.get("alias_key") or ""), str(account.get("alias_key") or "")
        )
        for account in account_rows if account.get("puuid") and account.get("alias_key")
    }
    documents = []
    for match_id in supabase_archive.list_match_ids():
        match_data = supabase_archive.load(match_id, "match")
        timeline_data = supabase_archive.load(match_id, "timeline")
        if match_data is None or timeline_data is None:
            raise RuntimeError("Archivo incompleto en Supabase: " + str(match_id))
        document = build_match_document(match_data, timeline_data, web_registered)
        if document is not None:
            documents.append(document)
    return write_web_snapshots(documents, output, players=public_players)


def main():
    load_dotenv()
    parser = argparse.ArgumentParser(description="ACCA dashboard data export")
    sub = parser.add_subparsers(dest="command", required=True)
    export_web = sub.add_parser("export-web", help="Genera JSON públicos desde datos procesados o Supabase")
    export_web.add_argument("--input", help="JSON local de partidas procesadas; si se omite, lee los archivos canónicos de Supabase")
    export_web.add_argument("--output", default="data/web", help="Directorio de salida")
    sub.add_parser("test-pending", help="Regenera la vista aislada de la partida pendiente de prueba")
    args = parser.parse_args()
    try:
        if args.command == "test-pending":
            from .test_pending_bypass import export_pending_match
            export_pending_match()
        elif args.input:
            with open(args.input, encoding="utf-8") as source_file:
                source = json.load(source_file)
            result = build_web_data(source, args.output)
            print(f"Dashboard JSON exportados: {result['overview']['matches_count']} partidas.")
        else:
            export_web_from_supabase(args.output)
    except Exception as exc:
        print(f"ERROR: {type(exc).__name__}: {exc!r}", file=sys.stderr)
        raise SystemExit(1) from exc
