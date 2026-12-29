"""Build public dashboard JSON from normalized, already-processed ACCA data."""
from __future__ import annotations

import argparse
import itertools
import json
import re
import urllib.error
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .core import wilson

SCHEMA_VERSION = 5
RESULTS = {"VICTORIA", "DERROTA"}
_ITEM_CACHE: dict[str, dict[int, dict[str, Any]]] = {}


def _load_ddragon_items(patch: str) -> dict[int, dict[str, Any]]:
    match = re.match(r"(\d+\.\d+)", str(patch))
    patch = match.group(1) if match else str(patch)
    if patch in _ITEM_CACHE:
        return _ITEM_CACHE[patch]
    for version in (patch,):
        for locale in ("es_MX", "en_US"):
            url = f"https://ddragon.leagueoflegends.com/cdn/{version}.1/data/{locale}/item.json"
            try:
                with urllib.request.urlopen(url, timeout=8) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                result = {int(key): value for key, value in (payload.get("data") or {}).items()
                          if str(key).isdigit()}
                _ITEM_CACHE[patch] = result
                return result
            except (OSError, ValueError, urllib.error.URLError):
                continue
    try:
        with urllib.request.urlopen("https://ddragon.leagueoflegends.com/api/versions.json", timeout=8) as response:
            versions = json.loads(response.read().decode("utf-8"))
        for version in versions[:3]:
            for locale in ("es_MX", "en_US"):
                url = f"https://ddragon.leagueoflegends.com/cdn/{version}/data/{locale}/item.json"
                try:
                    with urllib.request.urlopen(url, timeout=8) as response:
                        payload = json.loads(response.read().decode("utf-8"))
                    result = {int(key): value for key, value in (payload.get("data") or {}).items()
                              if str(key).isdigit()}
                    _ITEM_CACHE[patch] = result
                    return result
                except (OSError, ValueError, urllib.error.URLError):
                    continue
    except (OSError, ValueError, urllib.error.URLError):
        pass
    _ITEM_CACHE[patch] = {}
    return {}


def _item_metadata(item_id: int, catalog: dict[int, dict[str, Any]]) -> dict[str, Any]:
    raw = catalog.get(item_id) or {}
    gold = raw.get("gold") or {}
    tags = raw.get("tags") or []
    gold_total = _int(gold.get("total"))
    boots = "Boots" in tags and gold_total >= 900
    incomplete = any(tag in tags for tag in ("Consumable", "Trinket", "Vision"))
    return {
        "id": item_id,
        "name": str(raw.get("name") or f"Objeto desconocido ({item_id})"),
        "gold_total": gold_total,
        "is_completed": bool(raw) and not incomplete and (not bool(raw.get("into")) or gold_total >= 2000 or boots),
        "is_trinket": "Trinket" in tags or item_id in {3340, 3363, 3364, 2055},
    }


def _profile_icon(player: dict[str, Any]) -> int:
    return _int(
        player.get("profile_icon_id")
        or player.get("profileIcon")
        or player.get("profileIconId")
        or player.get("profile_icon")
    )


def _summoner_level(player: dict[str, Any]) -> int:
    return _int(player.get("summoner_level") or player.get("summonerLevel"))


def registered_profile_metadata(
    account_rows: list[dict[str, Any]], aliases_by_key: dict[str, str]
) -> dict[str, dict[str, int]]:
    """Merge the newest available icon and level independently for each player."""
    profiles: dict[str, dict[str, Any]] = {}
    for account in account_rows:
        alias_key = str(account.get("alias_key") or "")
        if not alias_key or not aliases_by_key.get(alias_key):
            continue
        updated_at = str(account.get("profile_updated_at") or "")
        profile = profiles.setdefault(alias_key, {
            "profile_icon_id": 0,
            "summoner_level": 0,
            "_icon_updated_at": "",
            "_level_updated_at": "",
        })
        icon_id = _int(account.get("profile_icon_id"))
        level = _int(account.get("summoner_level"))
        if icon_id > 0 and updated_at >= profile["_icon_updated_at"]:
            profile["profile_icon_id"] = icon_id
            profile["_icon_updated_at"] = updated_at
        if level > 0 and updated_at >= profile["_level_updated_at"]:
            profile["summoner_level"] = level
            profile["_level_updated_at"] = updated_at
    return {
        alias_key: {
            "profile_icon_id": profile["profile_icon_id"],
            "summoner_level": profile["summoner_level"],
        }
        for alias_key, profile in profiles.items()
    }


def _standard_role(player: dict[str, Any]) -> str:
    role = str(player.get("teamPosition") or player.get("individualPosition") or player.get("role") or "").upper()
    return {"TOP": "TOP", "JUNGLE": "JUNGLE", "MIDDLE": "MIDDLE", "MID": "MIDDLE",
            "BOTTOM": "BOTTOM", "BOT": "BOTTOM", "UTILITY": "UTILITY", "SUPPORT": "UTILITY"}.get(role, "UNKNOWN")


def _participant_order(row: dict[str, Any]) -> tuple[int, int]:
    order = {"TOP": 0, "JUNGLE": 1, "MIDDLE": 2, "BOTTOM": 3, "UTILITY": 4}
    return (_int(row.get("team_id")), order.get(row.get("role"), 5))




def _num(value: Any) -> float:
    try:
        result = float(value or 0)
        return result if result == result and abs(result) != float("inf") else 0.0
    except (TypeError, ValueError):
        return 0.0


def _int(value: Any) -> int:
    return int(_num(value))


def _record(games: int, wins: int) -> dict[str, Any]:
    return {
        "games": games, "wins": wins, "losses": games - wins,
        "winrate_pct": round(100 * wins / games, 2) if games else 0.0,
        "wilson_min_95_pct": round(wilson(wins, games), 2),
    }


def _alias(value: Any) -> str:
    result = str(value or "").strip()
    if (result in {"", ".", ".."} or len(result) > 80 or
            any(ord(char) < 32 or char in ("/", chr(92), ":") for char in result)):
        raise ValueError(f"Alias inválido para archivo JSON: {result!r}")
    return result


def _stats(player: dict[str, Any], duration: int) -> dict[str, Any]:
    minutes = max(duration / 60, 1 / 60)
    kills, deaths, assists = (_int(player.get(key)) for key in ("kills", "deaths", "assists"))
    damage, gold, cs, vision = (_num(player.get(key)) for key in ("damage", "gold", "cs", "vision"))
    return {
        "kills": kills, "deaths": deaths, "assists": assists,
        "kda": round((kills + assists) / max(deaths, 1), 2),
        "damage": _int(damage), "gold": _int(gold), "cs": _int(cs), "vision": _int(vision),
        "damage_per_min": round(damage / minutes, 2),
        "gold_per_min": round(gold / minutes, 2),
        "cs_per_min": round(cs / minutes, 2),
        "vision_per_min": round(vision / minutes, 2),
        "kill_participation_pct": round(_num(player.get("kill_participation_pct")), 2),
    }


def _aggregate(rows: list[dict[str, Any]]) -> dict[str, Any]:
    games = len(rows)
    wins = sum(row["result"] == "VICTORIA" for row in rows)
    fields = ("kills", "deaths", "assists", "damage", "gold", "cs", "vision",
              "kda", "damage_per_min", "gold_per_min", "cs_per_min",
              "vision_per_min", "kill_participation_pct")
    averages = {
        field: round(sum(_num(row.get(field)) for row in rows) / games, 2) if games else 0.0
        for field in fields
    }
    return {**_record(games, wins), "averages": averages}


def build_web_data(source: dict[str, Any], output_dir: str | Path, *, allow_incomplete_roster: bool = False, item_data_loader=None) -> dict[str, Any]:
    """Export complete official matches; incomplete mode is reserved for isolated previews."""
    generated_at = source.get("generated_at") or datetime.now(timezone.utc).isoformat()
    item_data_loader = item_data_loader or _load_ddragon_items
    matches = []
    player_rows: dict[str, list[dict[str, Any]]] = defaultdict(list)
    identities: dict[str, dict[str, Any]] = {}
    for registered in source.get("players") or []:
        alias = _alias(registered.get("alias"))
        riot_ids = sorted({
            str(value).strip() for value in (registered.get("riot_ids") or [])
            if value and str(value).strip()
        })
        riot_id = str(registered.get("riot_id") or "").strip() or (riot_ids[0] if riot_ids else None)
        identities[alias] = {
            "alias": alias, "riot_id": riot_id,
            "riot_ids": riot_ids or ([riot_id] if riot_id else []),
            "profile_icon_id": _profile_icon(registered),
            "summoner_level": _summoner_level(registered),
            "discord_user_id": str(registered.get("discord_user_id") or "").strip() or None,
        }
    duos: dict[tuple[str, str], list[str]] = defaultdict(list)
    teams: dict[tuple[str, ...], list[str]] = defaultdict(list)
    champions: dict[str, list[dict[str, Any]]] = defaultdict(list)
    roles: dict[str, list[dict[str, Any]]] = defaultdict(list)
    player_items: dict[str, dict[str, dict[str, Any]]] = defaultdict(
        lambda: defaultdict(lambda: {"match_ids": set(), "purchases": 0, "results": [], "kda_values": []})
    )

    for raw in source.get("matches") or []:
        match_type = str(raw.get("match_type") or "flex").strip().lower()
        if match_type != "flex":
            continue
        match_id = str(raw.get("match_id") or "").strip()
        result = str(raw.get("result") or "").upper()
        participants = raw.get("participants") or []
        if not match_id or result not in RESULTS or (len(participants) != 5 and not allow_incomplete_roster):
            continue
        aliases = [_alias(player.get("alias")) for player in participants]
        if len(set(aliases)) != len(aliases) or (len(aliases) != 5 and not allow_incomplete_roster):
            continue
        duration = _int(raw.get("duration_seconds"))
        patch = str(raw.get("patch") or "")
        catalog = item_data_loader(patch) if patch else {}
        all_participants = raw.get("participants_all") or []
        all_by_alias = {str(row.get("alias")): row for row in all_participants if row.get("alias")}
        match_players = []
        for participant, alias in zip(participants, aliases):
            stats = _stats(participant, duration)
            champion = str(participant.get("champion") or "")
            role = str(participant.get("role") or "UNKNOWN")
            detailed = all_by_alias.get(alias, {})
            public_match_participants = [{
                key: person.get(key) for key in (
                    "alias", "riot_id", "is_acca", "team_id", "win", "champion_name",
                    "profileIcon", "profileIconId", "profile_icon", "summonerLevel",
                    "profile_icon_id", "summoner_level",
                    "champion_level", "role", "kills", "deaths", "assists", "kda",
                    "kill_participation_pct", "cs", "cs_per_min", "gold_earned",
                    "damage_to_champions", "damage_per_min", "damage_taken",
                    "vision_score", "vision_per_min", "wards_placed", "wards_killed",
                    "control_wards", "turret_takedowns", "final_items", "summoner_spells", "runes"
                ) if key in person
            } for person in all_participants]
            for public_person, source_person in zip(public_match_participants, all_participants):
                public_person["profile_icon_id"] = _profile_icon(source_person)
                public_person["summoner_level"] = _summoner_level(source_person)
            row = {
                "match_id": match_id, "match_type": match_type, "date_utc": raw.get("date_utc"),
                "result": result, "duration_seconds": duration, "patch": raw.get("patch"),
                "item_catalog": {str(item_id): _item_metadata(item_id, catalog)
                                 for item_id in {_int(v) for person in all_participants
                                                  for v in (person.get("final_items") or []) if _int(v) > 0}},
                "participants": public_match_participants,
                "objectives": raw.get("objectives") or {},
                "bans": raw.get("bans") or {"team_100": [], "team_200": []},
                "mode": raw.get("mode"), "side": raw.get("side"),
                "champion": champion, "champion_name": detailed.get("champion_name", champion),
                "role": role, "duration_seconds": duration,
                "profile_icon_id": _profile_icon(detailed) or _profile_icon(participant),
                "summoner_level": _summoner_level(detailed) or _summoner_level(participant), **stats,
                **{key: detailed[key] for key in ("champion_level", "team_id", "final_items", "summoner_spells", "runes", "cs_per_min", "gold_earned", "damage_to_champions", "damage_per_min", "damage_taken", "vision_score", "vision_per_min", "wards_placed", "wards_killed", "control_wards", "turret_takedowns") if key in detailed},
            }
            player_rows[alias].append(row)
            identity = identities.setdefault(alias, {
                "alias": alias, "riot_id": participant.get("riot_id"),
                "riot_ids": [participant.get("riot_id")] if participant.get("riot_id") else [],
            })
            riot_id = str(participant.get("riot_id") or "").strip()
            if _profile_icon(identity) <= 0:
                identity["profile_icon_id"] = _profile_icon(detailed or participant)
            if _summoner_level(identity) <= 0:
                identity["summoner_level"] = _summoner_level(detailed or participant)
            if riot_id and riot_id not in identity["riot_ids"]:
                identity["riot_ids"].append(riot_id)
            if not identity.get("riot_id") and riot_id:
                identity["riot_id"] = riot_id
            if champion:
                champions[champion].append({"result": result, "kda": stats["kda"]})
            if role != "UNKNOWN":
                roles[role].append({"result": result, "kda": stats["kda"]})
            for item in participant.get("items") or []:
                item_id = _int(item.get("id")) if isinstance(item, dict) else _int(item)
                if item_id <= 0:
                    continue
                meta = _item_metadata(item_id, catalog)
                purchases = max(0, _int(item.get("purchases", 1))) if isinstance(item, dict) else 1
                item_row = player_items[alias][item_id]
                item_row.update(meta)
                item_row["match_ids"].add(match_id)
                item_row["purchases"] += purchases
                item_row["results"].append(result)
                item_row["kda_values"].append(stats["kda"])
            detailed = all_by_alias.get(alias, {})
            match_players.append({
                "alias": alias, "riot_id": participant.get("riot_id"),
                "profile_icon_id": _profile_icon(detailed or participant),
                "summoner_level": _summoner_level(detailed or participant),
                "champion": champion, "champion_name": detailed.get("champion_name", champion),
                "role": role, "team_id": detailed.get("team_id"),
                "champion_level": detailed.get("champion_level", 0),
                **{key: stats[key] for key in (
                    "kills", "deaths", "assists", "kda", "damage", "gold", "cs", "vision", "kill_participation_pct"
                )},
                **{key: detailed[key] for key in (
                    "cs_per_min", "gold_earned", "damage_to_champions", "damage_per_min", "damage_taken",
                    "vision_score", "vision_per_min", "wards_placed", "wards_killed", "control_wards",
                    "final_items", "summoner_spells", "runes"
                ) if key in detailed},
            })

        team = tuple(sorted(aliases))
        if len(team) == 5:
            teams[team].append(result)
            for pair in itertools.combinations(team, 2):
                duos[pair].append(result)
        item_ids_in_match = {_int(item) for person in (raw.get("participants_all") or []) for item in (person.get("final_items") or []) if _int(item) > 0}
        item_ids_in_match.update(_int(item.get("id")) for person in participants for item in (person.get("items") or []) if isinstance(item, dict) and _int(item.get("id")) > 0)
        matches.append({
            "match_id": match_id, "match_type": match_type, "date_utc": raw.get("date_utc"),
            "result": result, "duration_seconds": duration,
            "patch": raw.get("patch"), "mode": raw.get("mode"), "side": raw.get("side"),
            "composition_acca": raw.get("composition_acca"),
            "composition_rival": raw.get("composition_rival"),
            "participants": public_match_participants if all_participants else match_players,
            "acca_players": match_players,
            "bans": raw.get("bans") or {"team_100": [], "team_200": []},
            "item_catalog": {str(item_id): _item_metadata(item_id, catalog) for item_id in sorted(item_ids_in_match)},
            "objectives": raw.get("objectives") or {},
            "events": raw.get("events") or [], "builds": raw.get("builds") or [],
        })

    matches.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]), reverse=True)
    player_docs = {}
    player_leaderboard = []
    for alias in sorted(identities):
        rows = player_rows.get(alias, [])
        rows.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]))
        if rows:
            latest = rows[-1]
            if _profile_icon(identities[alias]) <= 0:
                identities[alias]["profile_icon_id"] = _profile_icon(latest)
            if _summoner_level(identities[alias]) <= 0:
                identities[alias]["summoner_level"] = _summoner_level(latest)
        performance = _aggregate(rows)
        averages = performance["averages"]
        radar = ([{"metric": key, "value": averages[key]} for key in (
            "kda", "kill_participation_pct", "damage_per_min",
            "gold_per_min", "cs_per_min", "vision_per_min"
        )] if rows else [])
        champion_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
        role_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for row in rows:
            if row["champion"]:
                champion_groups[row["champion"]].append(row)
            if row["role"] != "UNKNOWN":
                role_groups[row["role"]].append(row)
        duo_rows = [
            {"alias": pair[0] if pair[1] == alias else pair[1],
             **_record(len(values), values.count("VICTORIA"))}
            for pair, values in duos.items() if alias in pair
        ]
        team_rows = [
            {"aliases": list(team), **_record(len(values), values.count("VICTORIA"))}
            for team, values in teams.items() if alias in team
        ]
        items = [
            {**{key: value[key] for key in ("id", "name", "gold_total", "is_completed", "is_trinket")},
             "games": len(value["match_ids"]), "purchases": value["purchases"],
             **_record(len(value["results"]), value["results"].count("VICTORIA")),
             "wilson_lower_pct": round(wilson(value["results"].count("VICTORIA"), len(value["results"])), 2),
             "kda": round(sum(value["kda_values"]) / len(value["kda_values"]), 2) if value["kda_values"] else 0.0}
            for value in player_items[alias].values()
        ]
        played_with: dict[str, dict[str, Any]] = {}
        for own_match in rows:
            match = next((entry for entry in matches if entry["match_id"] == own_match["match_id"]), None)
            if not match:
                continue
            own_team = next((person.get("team_id") for person in match.get("participants", [])
                             if person.get("alias") == alias), None)
            for person in match.get("participants", []):
                teammate = str(person.get("alias") or person.get("riot_id") or "").strip()
                if not teammate or teammate == alias or person.get("team_id") != own_team:
                    continue
                entry = played_with.setdefault(teammate, {
                    "alias": person.get("alias"), "riot_id": person.get("riot_id"),
                    "profile_icon_id": _int(person.get("profile_icon_id")),
                    "games": 0, "wins": 0,
                })
                entry["games"] += 1
                entry["wins"] += int(own_match["result"] == "VICTORIA")
        teammate_rows = [
            {**entry, **_record(entry["games"], entry["wins"])}
            for entry in played_with.values()
        ]
        player_docs[alias] = {
            "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
            "player": {**identities[alias], "profile_icon_id": _int(identities[alias].get("profile_icon_id")), "summoner_level": _int(identities[alias].get("summoner_level"))}, "performance": performance, "radar": radar,
            "played_with": sorted(teammate_rows, key=lambda row: (-row["games"], -row["winrate_pct"], str(row.get("alias") or row.get("riot_id") or ""))),
            "time_series": [{
                "match_id": row["match_id"], "date_utc": row["date_utc"],
                "result": row["result"], **{key: row[key] for key in (
                    "kda", "damage", "gold", "cs", "vision"
                )}
            } for row in rows],
            "champions": [
                {
                    "champion": name, "champion_name": name,
                    **_record(len(values), sum(row["result"] == "VICTORIA" for row in values)),
                    "wilson_lower_pct": round(wilson(sum(row["result"] == "VICTORIA" for row in values), len(values)), 2),
                    "kda": round(sum(_num(row.get("kda")) for row in values) / len(values), 2),
                    "avg_kills": round(sum(_num(row.get("kills")) for row in values) / len(values), 2),
                    "avg_deaths": round(sum(_num(row.get("deaths")) for row in values) / len(values), 2),
                    "avg_assists": round(sum(_num(row.get("assists")) for row in values) / len(values), 2),
                    "cs_per_min": round(sum(_num(row.get("cs_per_min")) for row in values) / len(values), 2),
                    "gold_per_min": round(sum(_num(row.get("gold_per_min")) for row in values) / len(values), 2),
                    "damage_per_min": round(sum(_num(row.get("damage_per_min")) for row in values) / len(values), 2),
                    "kill_participation_pct": round(sum(_num(row.get("kill_participation_pct")) for row in values) / len(values), 2),
                    "main_role": min(
                        (role for role in {str(row.get("role") or "UNKNOWN") for row in values}
                         if sum(str(row.get("role")) == role for row in values) == max(
                             sum(str(row.get("role")) == candidate for row in values)
                             for candidate in {str(row.get("role") or "UNKNOWN") for row in values}
                         )), default="UNKNOWN"
                    ),
                }
                for name, values in sorted(
                    champion_groups.items(),
                    key=lambda item: (
                        -len(item[1]),
                        -sum(row["result"] == "VICTORIA" for row in item[1]) / len(item[1]),
                        item[0],
                    ),
                )
            ],
            "roles": [
                {"role": name, **_record(len(values), sum(row["result"] == "VICTORIA" for row in values)),
                 "kda": round(sum(row["kda"] for row in values) / len(values), 2)}
                for name, values in sorted(role_groups.items())
            ],
            "items": sorted(items, key=lambda row: (-row["games"], -row["winrate_pct"], -row["gold_total"], row["name"])),
            "duos": sorted(duo_rows, key=lambda row: (-row["games"], row["alias"])),
            "teams_of_five": sorted(team_rows, key=lambda row: (-row["games"], row["aliases"])),
            "matches": rows,
        }
        if rows:
            player_leaderboard.append({"alias": alias, **performance})

    def grouped_leaderboard(groups: dict[str, list[dict[str, Any]]], field: str) -> list[dict[str, Any]]:
        rows = [
            {field: name,
             **_record(len(values), sum(row["result"] == "VICTORIA" for row in values)),
             "averages": {"kda": round(sum(row["kda"] for row in values) / len(values), 2)}}
            for name, values in groups.items() if values
        ]
        return sorted(rows, key=lambda row: (-row["wilson_min_95_pct"], -row["games"], row[field]))

    team_matches = [{
        "result": match["result"],
        **{key: sum(player[key] for player in match.get("acca_players") or match["participants"]) for key in (
            "kills", "deaths", "assists", "damage", "gold", "cs", "vision"
        )},
        "kda": sum(player["kda"] for player in (match.get("acca_players") or match["participants"])) / max(1, len(match.get("acca_players") or match["participants"])),
        "damage_per_min": sum(player["damage"] for player in (match.get("acca_players") or match["participants"])) / max(match["duration_seconds"] / 60, 1 / 60),
        "gold_per_min": sum(player["gold"] for player in (match.get("acca_players") or match["participants"])) / max(match["duration_seconds"] / 60, 1 / 60),
        "cs_per_min": sum(player["cs"] for player in (match.get("acca_players") or match["participants"])) / max(match["duration_seconds"] / 60, 1 / 60),
        "vision_per_min": sum(player["vision"] for player in (match.get("acca_players") or match["participants"])) / max(match["duration_seconds"] / 60, 1 / 60),
        "kill_participation_pct": sum(player.get("kill_participation_pct", 0) for player in (match.get("acca_players") or match["participants"])) / max(1, len(match.get("acca_players") or match["participants"])),
    } for match in matches]
    overview = {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "status": "READY" if matches else "EMPTY",
        "matches_count": len(matches), "players_count": len(player_rows),
        "registered_players_count": len(player_docs),
        "metrics": _aggregate(team_matches), "recent_matches": matches[:5],
    }
    leaderboards = {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "players": sorted(player_leaderboard, key=lambda row: (
            -row["wilson_min_95_pct"], -row["games"], row["alias"]
        )),
        "registered_players": [
            {"alias": alias, "riot_id": identity.get("riot_id"),
             "riot_ids": identity.get("riot_ids") or [],
             "games": len(player_rows.get(alias, [])),
             "profile_icon_id": _int(identity.get("profile_icon_id")),
             "summoner_level": _int(identity.get("summoner_level")),
              "discord_user_id": identity.get("discord_user_id")}
            for alias, identity in sorted(identities.items(), key=lambda item: item[0].casefold())
        ],
        "champions": grouped_leaderboard(champions, "champion"),
        "roles": grouped_leaderboard(roles, "role"),
        "duos": [
            {"aliases": list(pair), **_record(len(values), values.count("VICTORIA"))}
            for pair, values in sorted(duos.items(), key=lambda item: (-wilson(item[1].count("VICTORIA"), len(item[1])), -len(item[1]), item[0]))
        ],
        "teams_of_five": [
            {"aliases": list(team), **_record(len(values), values.count("VICTORIA"))}
            for team, values in sorted(teams.items(), key=lambda item: (-wilson(item[1].count("VICTORIA"), len(item[1])), -len(item[1]), item[0]))
        ],
        "items": [
            {"id": item_id, "name": next(value[item_id]["name"] for value in player_items.values() if item_id in value),
             "games": len({mid for alias in player_items for mid in player_items[alias][item_id]["match_ids"]}),
             "purchases": sum(player_items[alias][item_id]["purchases"] for alias in player_items if item_id in player_items[alias])}
            for item_id in sorted({item_id for values in player_items.values() for item_id in values})
        ],
    }
    target = Path(output_dir)
    players_dir = target / "players"
    players_dir.mkdir(parents=True, exist_ok=True)
    for stale_profile in players_dir.glob("*.json"):
        stale_profile.unlink()
    _write_json(target / "overview.json", overview)
    _write_json(target / "matches.json", {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "count": len(matches), "matches": matches,
    })
    _write_json(target / "leaderboards.json", leaderboards)
    _write_json(target / "players" / "index.json", {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "count": len(identities), "players": leaderboards["registered_players"],
    })
    for alias, document in player_docs.items():
        _write_json(target / "players" / f"{alias}.json", document)
    return {"overview": overview, "matches": matches,
            "leaderboards": leaderboards, "players": player_docs}


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                    encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Exporta JSON públicos para el dashboard ACCA")
    parser.add_argument("--input", required=True, help="JSON de partidas ya procesadas")
    parser.add_argument("--output", default="data/web", help="Directorio de salida")
    args = parser.parse_args(argv)
    source = json.loads(Path(args.input).read_text(encoding="utf-8"))
    build_web_data(source, args.output)
    print(f"Dashboard JSON exportados en {Path(args.output)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


def _registered_alias(value: Any) -> str | None:
    """Return an alias only when a Riot account has one unambiguous profile."""
    if isinstance(value, str):
        alias = value.strip()
        return alias or None
    if isinstance(value, (list, tuple, set)):
        aliases = {str(alias).strip() for alias in value if str(alias).strip()}
        return next(iter(aliases)) if len(aliases) == 1 else None
    return None


def build_match_document(match_data: dict[str, Any], timeline_data: dict[str, Any],
                         registered_accounts: dict[str, str | list[str]], *,
                         allow_incomplete_roster: bool = False) -> dict[str, Any] | None:
    """Convert Riot archives into an allowlisted public document without PUUIDs."""
    from datetime import datetime, timezone

    info = match_data.get("info") or {}
    participants = info.get("participants") or []
    if len(participants) != 10:
        return None
    teams: dict[Any, list[dict[str, Any]]] = defaultdict(list)
    for participant in participants:
        teams.setdefault(participant.get("teamId"), []).append(participant)

    eligible = []
    for team_id, team_players in teams.items():
        aliases = [_registered_alias(registered_accounts.get(str(player.get("puuid") or ""))) for player in team_players]
        aliases = [str(alias).strip() for alias in aliases if alias and str(alias).strip()]
        valid = len(aliases) >= 1 if allow_incomplete_roster else len(aliases) == 5
        if len(team_players) == 5 and valid and len(set(aliases)) == len(aliases):
            eligible.append((team_id, team_players, aliases))
    if allow_incomplete_roster:
        if not eligible:
            return None
        maximum = max(len(row[2]) for row in eligible)
        eligible = [row for row in eligible if len(row[2]) == maximum]
    if len(eligible) != 1 or any(p.get("gameEndedInEarlySurrender") for p in participants):
        return None
    team_id, team_players, aliases = eligible[0]
    own_players = [p for p in team_players if _registered_alias(registered_accounts.get(str(p.get("puuid") or "")))]
    if not allow_incomplete_roster and len(own_players) != 5:
        return None

    team_info = {row.get("teamId"): row for row in info.get("teams") or []}
    own_team = team_info.get(team_id) or {}
    if "win" not in own_team:
        return None
    result = "VICTORIA" if own_team.get("win") is True else "DERROTA"
    duration = _int(info.get("gameDuration"))
    if duration > 100000:
        duration //= 1000
    if duration <= 0:
        return None
    creation = _num(info.get("gameCreation"))
    date_utc = datetime.fromtimestamp(creation / 1000, timezone.utc).isoformat().replace("+00:00", "Z") if creation > 0 else None
    match_id = str((match_data.get("metadata") or {}).get("matchId") or "").strip()
    if not match_id:
        return None

    team_kills = {tid: sum(_int(p.get("kills")) for p in players) for tid, players in teams.items()}
    participant_alias = {_int(p.get("participantId")): _registered_alias(registered_accounts.get(str(p.get("puuid") or ""))) for p in participants}
    frames = (timeline_data.get("info") or {}).get("frames") or []
    events, builds = [], []
    purchases: dict[str, dict[int, int]] = defaultdict(lambda: defaultdict(int))
    for frame in frames:
        for event in frame.get("events") or []:
            timestamp = _int(event.get("timestamp"))
            actor_id = _int(event.get("participantId") or event.get("killerId"))
            item_id = _int(event.get("itemId"))
            event_type = str(event.get("type") or "")
            event_row = {
                "minute": timestamp // 60000, "second": (timestamp // 1000) % 60,
                "type": event_type, "actor_id": actor_id or None,
                "victim_id": _int(event.get("victimId")) or None,
                "assisting_ids": [_int(v) for v in event.get("assistingParticipantIds") or [] if str(v).isdigit()],
                "team_id": _int(event.get("teamId")) or None,
                "objective": event.get("monsterType") or event.get("buildingType") or None,
                "item_id": item_id or None,
            }
            events.append(event_row)
            alias = participant_alias.get(actor_id)
            if alias and item_id and event_type in ("ITEM_PURCHASED", "ITEM_SOLD", "ITEM_DESTROYED", "ITEM_UNDO"):
                builds.append({"alias": alias, "minute": event_row["minute"], "second": event_row["second"],
                               "type": event_type, "item_id": item_id,
                               "before_id": _int(event.get("beforeId")) or None,
                               "after_id": _int(event.get("afterId")) or None})
                if event_type == "ITEM_PURCHASED":
                    purchases[str(alias)][item_id] += 1

    def public_participant(player: dict[str, Any]) -> dict[str, Any]:
        pid = _int(player.get("participantId"))
        alias = _registered_alias(registered_accounts.get(str(player.get("puuid") or "")))
        team = _int(player.get("teamId"))
        kills, deaths, assists = (_int(player.get(key)) for key in ("kills", "deaths", "assists"))
        cs = _int(player.get("totalMinionsKilled")) + _int(player.get("neutralMinionsKilled"))
        minutes = max(duration / 60, 1 / 60)
        styles = (player.get("perks") or {}).get("styles") or []
        primary = next((style for style in styles if style.get("description") == "primaryStyle"), styles[0] if styles else {})
        secondary = next((style for style in styles if style.get("description") == "subStyle"), styles[1] if len(styles) > 1 else {})
        selections = primary.get("selections") or []
        spells = [_int(player.get("summoner1Id")), _int(player.get("summoner2Id"))]
        name = str(player.get("riotIdGameName") or player.get("summonerName") or "").strip()
        tagline = str(player.get("riotIdTagline") or "").strip()
        riot_id = f"{name}#{tagline}" if name and tagline else name or None
        return {
            "alias": str(alias).strip() if alias else None, "riot_id": riot_id,
            "profile_icon_id": _int(player.get("profileIcon")),
            "summoner_level": _int(player.get("summonerLevel")),
            "is_acca": bool(alias), "team_id": team, "win": (team_info.get(team) or {}).get("win") is True,
            "champion_name": str(player.get("championName") or ""),
            "champion_level": _int(player.get("champLevel")),
            "role": _standard_role(player),
            "kills": kills, "deaths": deaths, "assists": assists,
            "kda": round((kills + assists) / max(deaths, 1), 2),
            "kill_participation_pct": round(100 * (kills + assists) / team_kills.get(team, 1), 2) if team_kills.get(team) else 0.0,
            "cs": cs, "cs_per_min": round(cs / minutes, 2),
            "gold_earned": _int(player.get("goldEarned")),
            "damage_to_champions": _int(player.get("totalDamageDealtToChampions")),
            "damage_per_min": round(_int(player.get("totalDamageDealtToChampions")) / minutes, 2),
            "damage_taken": _int(player.get("totalDamageTaken")),
            "vision_score": _int(player.get("visionScore")),
            "vision_per_min": round(_int(player.get("visionScore")) / minutes, 2),
            "wards_placed": _int(player.get("wardsPlaced")), "wards_killed": _int(player.get("wardsKilled")),
            "control_wards": _int(player.get("visionWardsBoughtInGame")),
            "turret_takedowns": _int(player.get("turretTakedowns")),
            "final_items": [_int(player.get(f"item{i}")) for i in range(7)],
            "summoner_spells": spells,
            "runes": {
                "primary_style": _int(primary.get("style")),
                "keystone": _int((selections[0] if selections else {}).get("perk")),
                "secondary_style": _int(secondary.get("style")),
                "secondary_selections": [
                    _int(selection.get("perk"))
                    for selection in (secondary.get("selections") or [])[:2]
                    if _int(selection.get("perk")) > 0
                ],
            },
        }

    participants_all = [public_participant(p) for p in participants]
    participants_all.sort(key=_participant_order)
    public_players = []
    for player in own_players:
        alias = _registered_alias(registered_accounts.get(str(player.get("puuid"))))
        if not alias:
            continue
        public = next(row for row in participants_all if row["alias"] == alias)
        kills, deaths, assists = public["kills"], public["deaths"], public["assists"]
        riot_id = public["riot_id"]
        final_item_ids = [value for value in public["final_items"] if value > 0]
        item_ids = sorted(set(purchases[alias]) | set(final_item_ids))
        items = [{"id": item_id, "purchases": purchases[alias].get(item_id, 0)}
                 for item_id in item_ids]
        public_players.append({
            "alias": alias, "riot_id": riot_id, "profile_icon_id": public["profile_icon_id"],
            "summoner_level": public["summoner_level"], "champion": public["champion_name"], "role": public["role"],
            "kills": kills, "deaths": deaths, "assists": assists,
            "damage": public["damage_to_champions"], "gold": public["gold_earned"],
            "cs": public["cs"], "vision": public["vision_score"],
            "kill_participation_pct": public["kill_participation_pct"], "items": items,
        })
    public_players.sort(key=lambda row: row["alias"])

    def objectives(team: dict[str, Any]) -> dict[str, Any]:
        raw = team.get("objectives") or {}
        mapping = {"baron": "baron", "dragon": "dragon", "riftHerald": "herald",
                   "horde": "voidgrubs", "tower": "tower", "inhibitor": "inhibitor"}
        return {target: _int((raw.get(source) or {}).get("kills")) for source, target in mapping.items()}

    team_100 = team_info.get(100) or {}
    team_200 = team_info.get(200) or {}
    bans = {}
    for team_id, team in ((100, team_100), (200, team_200)):
        bans[f"team_{team_id}"] = [_int(row.get("championId")) for row in team.get("bans") or [] if _int(row.get("championId")) > 0]
    version = str(info.get("gameVersion") or "")
    patch = ".".join(version.split(".")[:2]) if version else None
    rival_team_id = 200 if team_id == 100 else 100
    return {
        "match_id": match_id, "date_utc": date_utc, "result": result,
        "duration_seconds": duration, "patch": patch, "mode": info.get("gameMode"),
        "side": "AZUL" if team_id == 100 else "ROJO",
        "composition_acca": " + ".join(sorted(str(p.get("championName") or "") for p in team_players)),
        "composition_rival": " + ".join(sorted(str(p.get("championName") or "") for p in teams.get(rival_team_id, []))),
        "participants": public_players, "participants_all": participants_all,
        "bans": bans,
        "objectives": {"team_100": objectives(team_100), "team_200": objectives(team_200),
                       "acca": objectives(own_team), "rival": objectives(team_info.get(rival_team_id) or {})},
        "events": events, "builds": builds,
    }
