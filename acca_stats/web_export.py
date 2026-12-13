"""Build public dashboard JSON from normalized, already-processed ACCA data."""
from __future__ import annotations

import argparse
import itertools
import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .core import wilson

SCHEMA_VERSION = 1
RESULTS = {"VICTORIA", "DERROTA"}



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


def build_web_data(source: dict[str, Any], output_dir: str | Path) -> dict[str, Any]:
    """Export only complete official matches; incomplete/ambiguous rosters are ignored."""
    generated_at = source.get("generated_at") or datetime.now(timezone.utc).isoformat()
    matches = []
    player_rows: dict[str, list[dict[str, Any]]] = defaultdict(list)
    identities: dict[str, dict[str, Any]] = {}
    duos: dict[tuple[str, str], list[str]] = defaultdict(list)
    teams: dict[tuple[str, ...], list[str]] = defaultdict(list)
    champions: dict[str, list[str]] = defaultdict(list)
    roles: dict[str, list[str]] = defaultdict(list)
    player_items: dict[str, dict[str, dict[str, Any]]] = defaultdict(
        lambda: defaultdict(lambda: {"match_ids": set(), "purchases": 0})
    )

    for raw in source.get("matches") or []:
        match_id = str(raw.get("match_id") or "").strip()
        result = str(raw.get("result") or "").upper()
        participants = raw.get("participants") or []
        if not match_id or result not in RESULTS or len(participants) != 5:
            continue
        aliases = [_alias(player.get("alias")) for player in participants]
        if len(set(aliases)) != 5:
            continue
        duration = _int(raw.get("duration_seconds"))
        match_players = []
        for participant, alias in zip(participants, aliases):
            stats = _stats(participant, duration)
            champion = str(participant.get("champion") or "")
            role = str(participant.get("role") or "UNKNOWN")
            row = {
                "match_id": match_id, "date_utc": raw.get("date_utc"),
                "result": result, "duration_seconds": duration,
                "champion": champion, "role": role, **stats,
            }
            player_rows[alias].append(row)
            identities.setdefault(alias, {"alias": alias, "riot_id": participant.get("riot_id")})
            if champion:
                champions[champion].append(result)
            if role != "UNKNOWN":
                roles[role].append(result)
            for item in participant.get("items") or []:
                if isinstance(item, dict):
                    name = str(item.get("name") or item.get("id") or "").strip()
                    purchases = max(1, _int(item.get("purchases", 1)))
                else:
                    name, purchases = str(item).strip(), 1
                if name:
                    item_row = player_items[alias][name]
                    item_row["match_ids"].add(match_id)
                    item_row["purchases"] += purchases
            match_players.append({
                "alias": alias, "riot_id": participant.get("riot_id"),
                "champion": champion, "role": role,
                **{key: stats[key] for key in (
                    "kills", "deaths", "assists", "kda", "damage", "gold", "cs", "vision", "kill_participation_pct"
                )},
            })

        team = tuple(sorted(aliases))
        teams[team].append(result)
        for pair in itertools.combinations(team, 2):
            duos[pair].append(result)
        matches.append({
            "match_id": match_id, "date_utc": raw.get("date_utc"),
            "result": result, "duration_seconds": duration,
            "patch": raw.get("patch"), "mode": raw.get("mode"), "side": raw.get("side"),
            "composition_acca": raw.get("composition_acca"),
            "composition_rival": raw.get("composition_rival"),
            "participants": match_players,
            "objectives": raw.get("objectives") or {},
            "events": raw.get("events") or [], "builds": raw.get("builds") or [],
        })

    matches.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]), reverse=True)
    player_docs = {}
    player_leaderboard = []
    for alias, rows in sorted(player_rows.items()):
        rows.sort(key=lambda row: (str(row.get("date_utc") or ""), row["match_id"]))
        performance = _aggregate(rows)
        averages = performance["averages"]
        radar = [{"metric": key, "value": averages[key]} for key in (
            "kda", "kill_participation_pct", "damage_per_min",
            "gold_per_min", "cs_per_min", "vision_per_min"
        )]
        champion_groups: dict[str, list[str]] = defaultdict(list)
        role_groups: dict[str, list[str]] = defaultdict(list)
        for row in rows:
            if row["champion"]:
                champion_groups[row["champion"]].append(row["result"])
            if row["role"] != "UNKNOWN":
                role_groups[row["role"]].append(row["result"])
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
            {"item": name, "games": len(value["match_ids"]), "purchases": value["purchases"]}
            for name, value in player_items[alias].items()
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
                {"champion": name, **_record(len(values), values.count("VICTORIA"))}
                for name, values in sorted(champion_groups.items())
            ],
            "roles": [
                {"role": name, **_record(len(values), values.count("VICTORIA"))}
                for name, values in sorted(role_groups.items())
            ],
            "items": sorted(items, key=lambda row: (-row["games"], row["item"])),
            "duos": sorted(duo_rows, key=lambda row: (-row["games"], row["alias"])),
            "teams_of_five": sorted(team_rows, key=lambda row: (-row["games"], row["aliases"])),
            "matches": rows,
        }
        player_leaderboard.append({"alias": alias, **performance})

    def grouped_leaderboard(groups: dict[str, list[str]], field: str) -> list[dict[str, Any]]:
        rows = [
            {field: name, **_record(len(values), values.count("VICTORIA"))}
            for name, values in groups.items() if values
        ]
        return sorted(rows, key=lambda row: (-row["wilson_min_95_pct"], -row["games"], row[field]))

    team_matches = [{
        "result": match["result"],
        **{key: sum(player[key] for player in match["participants"]) for key in (
            "kills", "deaths", "assists", "damage", "gold", "cs", "vision"
        )},
        "kda": sum(player["kda"] for player in match["participants"]) / 5,
        "damage_per_min": sum(player["damage"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "gold_per_min": sum(player["gold"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "cs_per_min": sum(player["cs"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "vision_per_min": sum(player["vision"] for player in match["participants"]) / max(match["duration_seconds"] / 60, 1 / 60),
        "kill_participation_pct": sum(player.get("kill_participation_pct", 0) for player in match["participants"]) / 5,
    } for match in matches]
    overview = {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "status": "READY" if matches else "EMPTY",
        "matches_count": len(matches), "players_count": len(player_docs),
        "metrics": _aggregate(team_matches), "recent_matches": matches[:5],
    }
    leaderboards = {
        "schema_version": SCHEMA_VERSION, "generated_at": generated_at,
        "players": sorted(player_leaderboard, key=lambda row: (
            -row["wilson_min_95_pct"], -row["games"], row["alias"]
        )),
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
            {"item": name, "games": len({mid for alias in player_items
                                         for mid in player_items[alias][name]["match_ids"]}),
             "purchases": sum(player_items[alias][name]["purchases"] for alias in player_items
                              if name in player_items[alias])}
            for name in sorted({name for values in player_items.values() for name in values})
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
