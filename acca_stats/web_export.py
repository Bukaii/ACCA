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

SCHEMA_VERSION = 1
RESULTS = {"VICTORIA", "DERROTA"}
_ITEM_CACHE: dict[str, dict[int, dict[str, Any]]] = {}


def _load_ddragon_items(patch: str) -> dict[int, dict[str, Any]]:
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
    return {
        "id": item_id,
        "name": str(raw.get("name") or f"Objeto desconocido ({item_id})"),
        "gold_total": _int(gold.get("total")),
        "is_completed": not bool(raw.get("into")) or _int(gold.get("total")) >= 2000 or "Boots" in tags,
        "is_trinket": "Trinket" in tags or item_id in {3340, 3363, 3364, 2055},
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
        }
    duos: dict[tuple[str, str], list[str]] = defaultdict(list)
    teams: dict[tuple[str, ...], list[str]] = defaultdict(list)
    champions: dict[str, list[dict[str, Any]]] = defaultdict(list)
    roles: dict[str, list[dict[str, Any]]] = defaultdict(list)
    player_items: dict[str, dict[str, dict[str, Any]]] = defaultdict(
        lambda: defaultdict(lambda: {"match_ids": set(), "purchases": 0, "results": [], "kda_values": []})
    )

    for raw in source.get("matches") or []:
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
        match_players = []
        for participant, alias in zip(participants, aliases):
            stats = _stats(participant, duration)
            champion = str(participant.get("champion") or "")
            role = str(participant.get("role") or "UNKNOWN")
            row = {
                "match_id": match_id, "date_utc": raw.get("date_utc"),
                "result": result, "duration_seconds": duration,
                "champion": champion, "role": role, "duration_seconds": duration, **stats,
            }
            player_rows[alias].append(row)
            identity = identities.setdefault(alias, {
                "alias": alias, "riot_id": participant.get("riot_id"),
                "riot_ids": [participant.get("riot_id")] if participant.get("riot_id") else [],
            })
            riot_id = str(participant.get("riot_id") or "").strip()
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
                purchases = max(1, _int(item.get("purchases", 1))) if isinstance(item, dict) else 1
                item_row = player_items[alias][item_id]
                item_row.update(meta)
                item_row["match_ids"].add(match_id)
                item_row["purchases"] += purchases
                item_row["results"].append(result)
                item_row["kda_values"].append(stats["kda"])
            match_players.append({
                "alias": alias, "riot_id": participant.get("riot_id"),
                "champion": champion, "role": role,
                **{key: stats[key] for key in (
                    "kills", "deaths", "assists", "kda", "damage", "gold", "cs", "vision", "kill_participation_pct"
                )},
            })

        team = tuple(sorted(aliases))
        if len(team) == 5:
            teams[team].append(result)
            for pair in itertools.combinations(team, 2):
                duos[pair].append(result)
        matches.append({
            "match_id": match_id, "date_utc": raw.get("date_utc"),
            "result": result, "duration_seconds": duration,
            "patch": raw.get("patch"), "mode": raw.get("mode"), "side": raw.get("side"),
            "composition_acca": raw.get("composition_acca"),
            "composition_rival": raw.get("composition_rival"),
            "participants": raw.get("participants_all") or match_players,
            "acca_players": match_players,
            "bans": raw.get("bans") or {"team_100": [], "team_200": []},
            "objectives": raw.get("objectives") or {},
            "events": raw.get("events") or [], "builds": raw.get("builds") or [],
        })

    matches.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]), reverse=True)
    player_docs = {}
    player_leaderboard = []
    for alias in sorted(identities):
        rows = player_rows.get(alias, [])
        rows.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]))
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
             "kda": round(sum(value["kda_values"]) / len(value["kda_values"]), 2) if value["kda_values"] else 0.0}
            for value in player_items[alias].values()
        ]
        player_docs[alias] = {
            "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
            "player": identities[alias], "performance": performance, "radar": radar,
            "time_series": [{
                "match_id": row["match_id"], "date_utc": row["date_utc"],
                "result": row["result"], **{key: row[key] for key in (
                    "kda", "damage", "gold", "cs", "vision"
                )}
            } for row in rows],
            "champions": [
                {"champion": name, **_record(len(values), sum(row["result"] == "VICTORIA" for row in values)),
                 "kda": round(sum(row["kda"] for row in values) / len(values), 2)}
                for name, values in sorted(champion_groups.items())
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
        **{key: sum(player[key] for player in match["participants"]) for key in (
            "kills", "deaths", "assists", "damage", "gold", "cs", "vision"
        )},
        "kda": sum(player["kda"] for player in match["participants"]) / max(1, len(match["participants"])),
        "damage_per_min": sum(player["damage"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "gold_per_min": sum(player["gold"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "cs_per_min": sum(player["cs"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "vision_per_min": sum(player["vision"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "kill_participation_pct": sum(player.get("kill_participation_pct", 0) for player in match["participants"]) / max(1, len(match["participants"])),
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
             "games": len(player_rows.get(alias, []))}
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


def build_match_document(match_data: dict[str, Any], timeline_data: dict[str, Any],
                         registered_accounts: dict[str, str], *,
                         allow_incomplete_roster: bool = False) -> dict[str, Any] | None:
    """Convert one archived Riot match into the public, allowlisted dashboard shape.

    By default a match requires five distinct registered ACCA aliases. The
    incomplete-roster switch is reserved for the isolated test preview only.
    Raw Riot payloads and PUUIDs never leave this function.
    """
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
        aliases = [registered_accounts.get(str(player.get("puuid") or "")) for player in team_players]
        aliases = [str(alias).strip() for alias in aliases if alias and str(alias).strip()]
        valid_count = len(aliases) >= 1 if allow_incomplete_roster else len(aliases) == 5
        if len(team_players) == 5 and valid_count and len(set(aliases)) == len(aliases):
            eligible.append((team_id, team_players, aliases))
    if allow_incomplete_roster:
        if not eligible:
            return None
        maximum = max(len(row[2]) for row in eligible)
        eligible = [row for row in eligible if len(row[2]) == maximum]
    if len(eligible) != 1:
        return None

    team_id, team_players, aliases = eligible[0]
    own_players = ([player for player in team_players
                    if registered_accounts.get(str(player.get("puuid") or ""))]
                   if allow_incomplete_roster else team_players)
    if any(player.get("gameEndedInEarlySurrender") for player in participants):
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
    date_utc = (datetime.fromtimestamp(creation / 1000, timezone.utc)
                .isoformat().replace("+00:00", "Z") if creation > 0 else None)
    match_id = str((match_data.get("metadata") or {}).get("matchId") or "").strip()
    if not match_id:
        return None

    team_kills = sum(_int(player.get("kills")) for player in team_players)
    participant_alias = {
        _int(player.get("participantId")): str(registered_accounts[str(player.get("puuid"))]).strip()
        for player in own_players
    }
    frames = (timeline_data.get("info") or {}).get("frames") or []
    events = []
    builds = []
    purchases: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for frame in frames:
        for event in frame.get("events") or []:
            timestamp = _int(event.get("timestamp"))
            actor_id = _int(event.get("participantId") or event.get("killerId"))
            item_id = _int(event.get("itemId"))
            event_type = str(event.get("type") or "")
            event_row = {
                "minute": timestamp // 60000,
                "second": (timestamp // 1000) % 60,
                "type": event_type,
                "actor_id": actor_id or None,
                "victim_id": _int(event.get("victimId")) or None,
                "assisting_ids": [int(value) for value in event.get("assistingParticipantIds") or []
                                  if str(value).isdigit()],
                "team_id": _int(event.get("teamId")) or None,
                "objective": event.get("monsterType") or event.get("buildingType") or None,
                "item_id": item_id or None,
            }
            events.append(event_row)
            if event_type in ("ITEM_PURCHASED", "ITEM_SOLD", "ITEM_DESTROYED", "ITEM_UNDO"):
                alias = participant_alias.get(actor_id)
                if alias and item_id:
                    builds.append({
                        "alias": alias, "minute": event_row["minute"],
                        "second": event_row["second"], "type": event_type,
                        "item_id": item_id,
                        "before_id": _int(event.get("beforeId")) or None,
                        "after_id": _int(event.get("afterId")) or None,
                    })
                    if event_type == "ITEM_PURCHASED":
                        purchases[alias][item_id] += 1

    public_players = []
    for player in own_players:
        alias = str(registered_accounts[str(player.get("puuid"))]).strip()
        kills = _int(player.get("kills"))
        deaths = _int(player.get("deaths"))
        assists = _int(player.get("assists"))
        cs = _int(player.get("totalMinionsKilled")) + _int(player.get("neutralMinionsKilled"))
        riot_name = str(player.get("riotIdGameName") or "").strip()
        riot_tag = str(player.get("riotIdTagline") or "").strip()
        riot_id = f"{riot_name}#{riot_tag}" if riot_name and riot_tag else None
        public_players.append({
            "alias": alias, "riot_id": riot_id,
            "champion": str(player.get("championName") or ""),
            "role": str(player.get("teamPosition") or player.get("individualPosition") or "UNKNOWN"),
            "kills": kills, "deaths": deaths, "assists": assists,
            "damage": _int(player.get("totalDamageDealtToChampions")),
            "gold": _int(player.get("goldEarned")), "cs": cs,
            "vision": _int(player.get("visionScore")),
            "kill_participation_pct": round(100 * (kills + assists) / team_kills, 2)
                if team_kills else 0.0,
            "items": [{"id": item, "purchases": count}
                      for item, count in sorted(purchases[alias].items())],
        })
    public_players.sort(key=lambda row: row["alias"])

    rival_players = [player for player in participants if player.get("teamId") != team_id]
    rival_team_id = next((key for key in teams if key != team_id), None)
    rival_info = team_info.get(rival_team_id) or {}
    def objectives(team: dict[str, Any]) -> dict[str, dict[str, int]]:
        raw = team.get("objectives") or {}
        return {str(name): {"kills": _int(value.get("kills"))}
                for name, value in raw.items() if isinstance(value, dict)}

    version = str(info.get("gameVersion") or "")
    patch = ".".join(version.split(".")[:2]) if version else None
    return {
        "match_id": match_id, "date_utc": date_utc, "result": result,
        "duration_seconds": duration, "patch": patch,
        "mode": info.get("gameMode"), "side": "AZUL" if team_id == 100 else "ROJO",
        "composition_acca": " + ".join(sorted(str(p.get("championName") or "") for p in team_players)),
        "composition_rival": " + ".join(sorted(str(p.get("championName") or "") for p in rival_players)),
        "participants": public_players,
        "objectives": {"acca": objectives(own_team), "rival": objectives(rival_info)},
        "events": events, "builds": builds,
    }
