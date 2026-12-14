"""Temporary preview of archived pending matches without the five-account ACCA gate.

The preview is isolated under data/web-test and never changes canonical Supabase
jobs, official snapshots, or the Riot archive.
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

import requests

from . import supabase_archive
from .web_export import build_match_document, build_web_data, registered_profile_metadata

DEFAULT_MATCH_IDS = ("LA2_1638964338",)
OUTPUT = Path("data/web-test")


def export_pending_matches(match_ids=DEFAULT_MATCH_IDS) -> dict:
    match_ids = tuple(dict.fromkeys(str(value).strip() for value in match_ids if str(value).strip()))
    if not match_ids:
        raise ValueError("Debes indicar al menos un MATCH_ID.")
    if any(not all(char.isalnum() or char in "_-" for char in match_id) for match_id in match_ids):
        raise ValueError("Hay un MATCH_ID inválido.")

    if not supabase_archive.configured():
        raise RuntimeError("Faltan SUPABASE_URL y SUPABASE_SECRET_KEY.")

    base = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/"
    key = os.environ["SUPABASE_SECRET_KEY"]
    headers = {"apikey": key, "Authorization": "Bearer " + key}

    players_response = requests.get(
        base + "acca_players", params={"select": "alias_key,alias"},
        headers=headers, timeout=30,
    )
    players_response.raise_for_status()
    aliases = {
        str(row["alias_key"]): str(row["alias"]).strip()
        for row in players_response.json()
    }
    accounts_response = requests.get(
        base + "acca_player_accounts",
        params={"select": "puuid,alias_key,riot_id,profile_icon_id,summoner_level,profile_updated_at"},
        headers=headers, timeout=30,
    )
    accounts_response.raise_for_status()
    account_rows = accounts_response.json()
    registered = {
        str(row["puuid"]): aliases.get(str(row["alias_key"]), str(row["alias_key"]))
        for row in account_rows if row.get("puuid") and row.get("alias_key")
    }
    if not registered:
        raise RuntimeError("No hay cuentas ACCA registradas en Supabase.")

    riot_ids_by_alias: dict[str, set[str]] = {}
    for row in account_rows:
        alias = aliases.get(str(row.get("alias_key") or ""))
        riot_id = str(row.get("riot_id") or "").strip()
        if alias and riot_id:
            riot_ids_by_alias.setdefault(alias, set()).add(riot_id)

    documents = []
    match_members = {}
    for match_id in match_ids:
        match_data = supabase_archive.load(match_id, "match")
        timeline_data = supabase_archive.load(match_id, "timeline")
        if match_data is None or timeline_data is None:
            raise RuntimeError(f"No existe el archivo completo de {match_id} en Supabase.")

        teams: dict[int, set[str]] = {100: set(), 200: set()}
        for participant in (match_data.get("info") or {}).get("participants") or []:
            alias = registered.get(str(participant.get("puuid") or ""))
            if alias and participant.get("teamId") in teams:
                teams[participant["teamId"]].add(alias)
        counts = {team: len(members) for team, members in teams.items()}
        maximum = max(counts.values(), default=0)
        candidates = [team for team, count in counts.items() if count == maximum and count > 0]
        if len(candidates) != 1:
            raise RuntimeError(
                f"No se puede determinar un único equipo ACCA en {match_id}: "
                + ", ".join(f"{team}={count}" for team, count in counts.items())
            )

        document = build_match_document(
            match_data, timeline_data, registered, allow_incomplete_roster=True,
        )
        if document is None:
            raise RuntimeError(
                f"{match_id} no se pudo convertir (remake, resultado/duración inválidos "
                "o roster ambiguo). El archivo canónico no fue modificado."
            )
        registered_count = len(document["participants"])
        if registered_count != maximum:
            raise RuntimeError(f"El exportador no conservó todos los participantes ACCA de {match_id}.")
        documents.append(document)
        match_members[match_id] = registered_count

    profiles_by_alias = registered_profile_metadata(account_rows, aliases)
    public_players = [
        {
            "alias": alias,
            "riot_ids": sorted(riot_ids_by_alias.get(alias, set())),
            "profile_icon_id": profiles_by_alias.get(alias_key, {}).get("profile_icon_id", 0),
            "summoner_level": profiles_by_alias.get(alias_key, {}).get("summoner_level", 0),
        }
        for alias_key, alias in aliases.items()
    ]

    result = build_web_data(
        {
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "matches": documents,
            "players": public_players,
        },
        OUTPUT,
        allow_incomplete_roster=True,
    )
    marker = {
        "match_ids": list(match_ids),
        "matches": len(documents),
        "registered_members_by_match": match_members,
        "required_members": 5,
        "note": "Vistas temporales de prueba. No son partidas oficiales ACCA.",
    }
    for filename in ("overview.json", "matches.json", "leaderboards.json"):
        path = OUTPUT / filename
        payload = json.loads(path.read_text(encoding="utf-8"))
        payload["test_mode"] = marker
        path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
            encoding="utf-8",
        )

    print(
        f"Vistas de prueba generadas: {len(documents)} partidas · "
        f"{sum(match_members.values())} participaciones ACCA identificadas. Salida: {OUTPUT}"
    )
    return result


def export_pending_match(match_id: str = DEFAULT_MATCH_IDS[0]) -> dict:
    return export_pending_matches((match_id,))
