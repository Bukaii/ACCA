import json

import pytest

from acca_stats.web_export import build_web_data


def participant(alias, **overrides):
    row = {
        "alias": alias, "riot_id": None, "champion": "Champion",
        "role": "MIDDLE", "kills": 4, "deaths": 2, "assists": 6,
        "damage": 12000, "gold": 11000, "cs": 180, "vision": 24,
        "kill_participation_pct": 65,
        "items": [{"id": 1055, "name": "Doran's Blade", "purchases": 1}],
    }
    row.update(overrides)
    return row


def match(match_id="MATCH_1", result="VICTORIA"):
    return {
        "match_id": match_id, "date_utc": "2026-01-01T00:00:00Z",
        "result": result, "duration_seconds": 1800, "patch": "16.1",
        "mode": "CLASSIC", "side": "AZUL",
        "participants": [participant(f"Member{i}") for i in range(5)],
        "objectives": {}, "events": [], "builds": [],
    }


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_exports_contract_and_types(tmp_path):
    build_web_data({"generated_at": "2026-01-02T00:00:00Z",
                    "matches": [match()]}, tmp_path)

    overview = read_json(tmp_path / "overview.json")
    matches = read_json(tmp_path / "matches.json")
    boards = read_json(tmp_path / "leaderboards.json")
    player = read_json(tmp_path / "players" / "Member0.json")

    assert overview["status"] == "READY"
    assert overview["matches_count"] == 1
    assert overview["metrics"]["games"] == 1
    assert isinstance(overview["metrics"]["wilson_min_95_pct"], float)
    assert matches["count"] == 1 and len(matches["matches"][0]["participants"]) == 5
    assert len(boards["duos"]) == 10
    assert len(boards["teams_of_five"]) == 1
    assert player["performance"]["wins"] == 1
    assert player["radar"] and player["time_series"][0]["match_id"] == "MATCH_1"
    assert player["items"][0]["games"] == 1
    assert "puuid" not in player["player"]


def test_empty_export_has_valid_empty_documents(tmp_path):
    build_web_data({"matches": []}, tmp_path)
    overview = read_json(tmp_path / "overview.json")
    matches = read_json(tmp_path / "matches.json")
    boards = read_json(tmp_path / "leaderboards.json")

    assert overview["status"] == "EMPTY"
    assert overview["matches_count"] == overview["players_count"] == 0
    assert overview["metrics"]["games"] == 0
    assert overview["metrics"]["wilson_min_95_pct"] == 0.0
    assert overview["recent_matches"] == []
    assert matches["count"] == 0 and matches["matches"] == []
    assert all(not rows for key, rows in boards.items() if isinstance(rows, list))
    assert list((tmp_path / "players").glob("*.json")) == []


def test_incomplete_or_duplicate_roster_is_not_exported(tmp_path):
    incomplete = match()
    incomplete["participants"] = incomplete["participants"][:4]
    duplicate = match("MATCH_2")
    duplicate["participants"][4]["alias"] = duplicate["participants"][0]["alias"]
    result = build_web_data({"matches": [incomplete, duplicate]}, tmp_path)
    assert result["overview"]["matches_count"] == 0


def test_unsafe_alias_is_rejected(tmp_path):
    invalid = match()
    invalid["participants"][0]["alias"] = "../outside"
    with pytest.raises(ValueError):
        build_web_data({"matches": [invalid]}, tmp_path)


def test_remake_is_not_exported(tmp_path):
    result = build_web_data({"matches": [match(result="REMAKE")]}, tmp_path)
    assert result["overview"]["matches_count"] == 0
