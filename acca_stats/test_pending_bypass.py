"""Temporary preview of one archived pending match without the five-account ACCA gate.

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
from .web_export import _int, build_match_document, build_web_data

MATCH_ID = "LA2_1638964338"
OUTPUT = Path("data/web-test")


def export_pending_match(match_id: str = MATCH_ID) -> dict:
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
            "No se puede determinar un único equipo ACCA para la prueba: "
            + ", ".join(f"{team}={count}" for team, count in counts.items())
        )

    document = build_match_document(
        match_data, timeline_data, registered, allow_incomplete_roster=True,
    )
    if document is None:
        raise RuntimeError(
            "La partida no se pudo convertir (remake, resultado/duración inválidos "
            "o roster ambiguo). El archivo canónico no fue modificado."
        )
    registered_count = len(document["participants"])
    if registered_count != maximum:
        raise RuntimeError("El exportador no conservó todos los participantes ACCA identificados.")

    riot_ids_by_alias: dict[str, set[str]] = {}
    profiles_by_alias: dict[str, dict[str, object]] = {}
    for row in account_rows:
        alias = aliases.get(str(row.get("alias_key") or ""))
        riot_id = str(row.get("riot_id") or "").strip()
        if alias and riot_id:
            riot_ids_by_alias.setdefault(alias, set()).add(riot_id)
        if not alias:
            continue
        profile = {
            "profile_icon_id": _int(row.get("profile_icon_id")),
            "summoner_level": _int(row.get("summoner_level")),
            "profile_updated_at": str(row.get("profile_updated_at") or ""),
        }
        if profile["profile_icon_id"] <= 0 or profile["summoner_level"] <= 0:
            continue
        current = profiles_by_alias.get(alias)
        if current is None or profile["profile_updated_at"] > current["profile_updated_at"]:
            profiles_by_alias[alias] = profile
    public_players = [
        {
            "alias": alias,
            "riot_ids": sorted(riot_ids_by_alias.get(alias, set())),
            "profile_icon_id": profiles_by_alias.get(alias, {}).get("profile_icon_id", 0),
            "summoner_level": profiles_by_alias.get(alias, {}).get("summoner_level", 0),
        }
        for alias in aliases.values()
    ]

    result = build_web_data(
        {
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "matches": [document],
            "players": public_players,
        },
        OUTPUT,
        allow_incomplete_roster=True,
    )
    marker = {
        "match_id": match_id,
        "registered_members": registered_count,
        "required_members": 5,
        "note": "Vista temporal de prueba. No es una partida oficial ACCA.",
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
        f"Vista de prueba generada: {match_id} · {registered_count}/5 integrantes ACCA · "
        f"{len(document['participants'])} estadísticas individuales. Salida: {OUTPUT}"
    )
    return result
