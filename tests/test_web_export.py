import json

import pytest


@pytest.fixture(autouse=True)
def mock_data_dragon(monkeypatch):
    from acca_stats import web_export
    catalog = {
        1055: {"name": "Espada de Doran", "gold": {"total": 450}, "tags": ["Damage"], "into": ["6670"]},
        6670: {"name": "Fuerza de la Trinidad", "gold": {"total": 3333}, "tags": ["Damage", "Health"], "into": []},
        3340: {"name": "Tótem guardián", "gold": {"total": 0}, "tags": ["Trinket"], "into": []},
    }
    monkeypatch.setattr(web_export, "_load_ddragon_items", lambda patch: catalog)
    web_export._ITEM_CACHE.clear()

from acca_stats.web_export import (
    build_match_document,
    build_web_data,
    registered_profile_metadata,
)


def participant(alias, **overrides):
    row = {
        "alias": alias, "riot_id": None, "profile_icon_id": 100, "summoner_level": 150, "champion": "Champion",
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
    assert overview["schema_version"] == 5
    assert overview["matches_count"] == 1
    assert overview["metrics"]["games"] == 1
    assert isinstance(overview["metrics"]["wilson_min_95_pct"], float)
    assert matches["count"] == 1 and len(matches["matches"][0]["participants"]) == 5
    assert matches["matches"][0]["match_type"] == "flex"
    assert matches["matches"][0]["participants"][0]["profile_icon_id"] == 100
    assert matches["matches"][0]["participants"][0]["summoner_level"] == 150
    assert len(boards["duos"]) == 10
    assert len(boards["teams_of_five"]) == 1
    assert player["performance"]["wins"] == 1
    assert player["player"]["profile_icon_id"] == 100
    assert player["player"]["summoner_level"] == 150
    assert len(player["played_with"]) == 4
    assert player["played_with"][0]["profile_icon_id"] in range(100, 105)
    index = read_json(tmp_path / "players" / "index.json")
    assert index["players"][0]["profile_icon_id"] == 100
    assert player["radar"] and player["time_series"][0]["match_id"] == "MATCH_1"
    assert player["items"][0]["games"] == 1
    assert player["items"][0]["name"] == "Espada de Doran"
    assert player["items"][0]["id"] == 1055
    assert player["items"][0]["gold_total"] == 450
    assert player["items"][0]["is_completed"] is False
    assert player["items"][0]["winrate_pct"] == 100.0
    assert player["items"][0]["wins"] == 1 and player["items"][0]["losses"] == 0
    assert player["items"][0]["wilson_lower_pct"] == player["items"][0]["wilson_min_95_pct"]
    assert player["champions"][0]["kda"] == 5.0
    assert player["roles"][0]["kda"] == 5.0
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
    assert read_json(tmp_path / "players" / "index.json")["players"] == []
    assert len(list((tmp_path / "players").glob("*.json"))) == 1


def test_non_flex_categories_are_stored_separately_from_official_statistics(tmp_path):
    flex = match("FLEX_1")
    scrim = match("SCRIM_1")
    scrim["match_type"] = "scrim"
    tournament = match("TOURNAMENT_1")
    tournament["match_type"] = "tournament"

    result = build_web_data({"matches": [flex, scrim, tournament]}, tmp_path)

    assert result["overview"]["matches_count"] == 1
    assert len(result["matches"]) == 1
    assert result["matches"][0]["match_id"] == "FLEX_1"
    assert result["matches"][0]["match_type"] == "flex"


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



def riot_archive():
    participants = []
    registered = {}
    for index in range(10):
        puuid = f"private-puuid-{index}"
        team_id = 100 if index < 5 else 200
        roles = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"]
        participants.append({
            "participantId": index + 1, "puuid": puuid, "teamId": team_id,
            "profileIcon": 100 + index, "summonerLevel": 150 + index,
            "riotIdGameName": f"RiotName{index}", "riotIdTagline": "LAS",
            "championName": f"Champion{index}", "champLevel": 18, "teamPosition": roles[index % 5],
            "kills": 3 if index < 5 else 2, "deaths": 2, "assists": 5,
            "totalDamageDealtToChampions": 12000, "totalDamageTaken": 15000, "goldEarned": 11000,
            "totalMinionsKilled": 170, "neutralMinionsKilled": 10,
            "visionScore": 24, "wardsPlaced": 8, "wardsKilled": 2, "visionWardsBoughtInGame": 1,
            "item0": 6670, "item1": 1055, "item2": 3340, "item3": 0, "item4": 0, "item5": 0, "item6": 3340,
            "summoner1Id": 4, "summoner2Id": 14,
            "perks": {"styles": [{"description": "primaryStyle", "style": 8000,
                                   "selections": [{"perk": 8005}]},
                                  {"description": "subStyle", "style": 8100,
                                   "selections": [{"perk": 8138}, {"perk": 8135}]}]},
        })
        if index < 5:
            registered[puuid] = f"TestMember{index}"
    match_data = {
        "metadata": {"matchId": "LA2_123456"},
        "info": {
            "gameCreation": 1767225600000, "gameDuration": 1800,
            "gameMode": "CLASSIC", "gameVersion": "16.1.123",
            "participants": participants,
            "teams": [
                {"teamId": 100, "win": True, "objectives": {"dragon": {"kills": 2}, "baron": {"kills": 1}}},
                {"teamId": 200, "win": False, "objectives": {"dragon": {"kills": 1}, "baron": {"kills": 0}}},
            ],
        },
    }
    timeline_data = {"info": {"frames": [{"events": [
        {"timestamp": 60000, "type": "ITEM_PURCHASED", "participantId": 1, "itemId": 1055},
        {"timestamp": 120000, "type": "CHAMPION_KILL", "killerId": 2, "victimId": 8,
         "assistingParticipantIds": [1], "teamId": 100},
    ]}]}}
    return match_data, timeline_data, registered


def test_builds_public_match_from_canonical_archives_without_private_ids():
    match_data, timeline_data, registered = riot_archive()
    document = build_match_document(match_data, timeline_data, registered)

    assert document["match_id"] == "LA2_123456"
    assert document["result"] == "VICTORIA"
    assert document["duration_seconds"] == 1800
    assert len(document["participants"]) == 5
    assert len(document["participants_all"]) == 10
    assert [row["role"] for row in document["participants_all"][:5]] == ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"]
    assert [row["role"] for row in document["participants_all"][5:]] == ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"]
    assert len({row["alias"] for row in document["participants"]}) == 5
    first = document["participants_all"][0]
    assert first["is_acca"] is True and first["team_id"] == 100
    assert first["profile_icon_id"] == 100 and first["summoner_level"] == 150
    assert first["final_items"] == [6670, 1055, 3340, 0, 0, 0, 3340]
    assert first["summoner_spells"] == [4, 14]
    assert first["runes"] == {
        "primary_style": 8000,
        "keystone": 8005,
        "secondary_style": 8100,
        "secondary_selections": [8138, 8135],
    }
    assert {row["id"] for row in document["participants"][0]["items"]} == {1055, 3340, 6670}
    assert next(row for row in document["participants"][0]["items"] if row["id"] == 1055)["purchases"] == 1
    assert document["builds"][0]["alias"] == "TestMember0"
    assert document["objectives"]["acca"]["dragon"] == 2
    serialized = json.dumps(document, ensure_ascii=False)
    assert "private-puuid-" not in serialized
    assert '"puuid"' not in serialized
    assert all("puuid" not in row for row in document["participants_all"])


def test_public_match_export_rejects_incomplete_or_ambiguous_rosters():
    match_data, timeline_data, registered = riot_archive()
    del registered["private-puuid-4"]
    assert build_match_document(match_data, timeline_data, registered) is None

    match_data, timeline_data, registered = riot_archive()
    for index in range(5, 10):
        registered[f"private-puuid-{index}"] = f"OtherTestMember{index}"
    assert build_match_document(match_data, timeline_data, registered) is None


def test_public_match_export_rejects_accounts_linked_to_multiple_profiles():
    match_data, timeline_data, registered = riot_archive()
    registered["private-puuid-0"] = ["TestMember0", "SecondProfile"]

    assert build_match_document(match_data, timeline_data, registered) is None


def test_public_match_export_rejects_accounts_linked_to_multiple_profiles():
    match_data, timeline_data, registered = riot_archive()
    registered["private-puuid-0"] = ["TestMember0", "SecondProfile"]

    assert build_match_document(match_data, timeline_data, registered) is None


def test_public_match_export_rejects_remakes():
    match_data, timeline_data, registered = riot_archive()
    match_data["info"]["participants"][0]["gameEndedInEarlySurrender"] = True
    assert build_match_document(match_data, timeline_data, registered) is None


def test_supabase_document_matches_exported_json_contract(tmp_path):
    match_data, timeline_data, registered = riot_archive()
    document = build_match_document(match_data, timeline_data, registered)
    result = build_web_data({"generated_at": "2026-01-01T00:00:00Z",
                             "matches": [document]}, tmp_path)

    overview = read_json(tmp_path / "overview.json")
    match_doc = read_json(tmp_path / "matches.json")["matches"][0]
    player = read_json(tmp_path / "players" / "TestMember0.json")
    boards = read_json(tmp_path / "leaderboards.json")

    assert set(("schema_version", "generated_at", "status", "matches_count",
                "players_count", "metrics", "recent_matches")) <= set(overview)
    assert set(("match_id", "date_utc", "result", "duration_seconds", "patch",
                "mode", "side", "composition_acca", "composition_rival",
                "participants", "objectives", "events", "builds")) <= set(match_doc)
    assert set(("player", "performance", "radar", "time_series", "champions",
                "roles", "items", "duos", "teams_of_five", "matches")) <= set(player)
    assert set(("players", "champions", "roles", "duos", "teams_of_five",
                "items")) <= set(boards)
    assert result["overview"]["matches_count"] == 1



def test_registered_profile_metadata_merges_icon_and_level_independently():
    aliases = {"account-a": "Bukai_"}
    accounts = [
        {
            "alias_key": "account-a",
            "profile_icon_id": 5911,
            "summoner_level": 0,
            "profile_updated_at": "2026-12-14T08:00:00Z",
        },
        {
            "alias_key": "account-a",
            "profile_icon_id": 0,
            "summoner_level": 143,
            "profile_updated_at": "2026-12-14T08:01:00Z",
        },
        {
            "alias_key": "account-a",
            "profile_icon_id": 1234,
            "summoner_level": 99,
            "profile_updated_at": "2026-12-13T08:00:00Z",
        },
    ]

    assert registered_profile_metadata(accounts, aliases) == {
        "account-a": {"profile_icon_id": 5911, "summoner_level": 143}
    }


def test_registered_profile_metadata_uses_normalized_keys_for_display_aliases():
    aliases = {"cleland": "Cleland", "kyomura": "Kyomura"}
    accounts = [
        {
            "alias_key": "cleland",
            "profile_icon_id": 7331,
            "summoner_level": 427,
            "profile_updated_at": "2026-12-24T16:15:00Z",
        },
        {
            "alias_key": "kyomura",
            "profile_icon_id": 7312,
            "summoner_level": 865,
            "profile_updated_at": "2026-12-24T00:55:00Z",
        },
    ]

    assert registered_profile_metadata(accounts, aliases) == {
        "cleland": {"profile_icon_id": 7331, "summoner_level": 427},
        "kyomura": {"profile_icon_id": 7312, "summoner_level": 865},
    }


def test_registered_players_get_profiles_without_official_matches(tmp_path):
    registry = [
        {
            "alias": "RegisteredNoGames",
            "riot_ids": ["Player#LAS"],
            "profile_icon_id": 987,
            "summoner_level": 321,
            "discord_user_id": "123456789012345678",
        },
        {"alias": "RegisteredWithoutRiot", "riot_ids": []},
    ]
    result = build_web_data({"matches": [], "players": registry}, tmp_path)

    boards = read_json(tmp_path / "leaderboards.json")
    overview = read_json(tmp_path / "overview.json")
    no_games = read_json(tmp_path / "players" / "RegisteredNoGames.json")
    no_riot = read_json(tmp_path / "players" / "RegisteredWithoutRiot.json")

    assert overview["status"] == "EMPTY"
    assert overview["players_count"] == 0
    assert overview["registered_players_count"] == 2
    assert boards["players"] == []
    assert [row["alias"] for row in boards["registered_players"]] == [
        "RegisteredNoGames", "RegisteredWithoutRiot"
    ]
    assert no_games["player"]["riot_ids"] == ["Player#LAS"]
    assert no_games["player"]["profile_icon_id"] == 987
    assert no_games["player"]["summoner_level"] == 321
    assert no_games["player"]["discord_user_id"] == "123456789012345678"
    assert boards["registered_players"][0]["discord_user_id"] == "123456789012345678"
    assert no_games["performance"]["games"] == 0
    assert no_games["radar"] == []
    assert no_games["matches"] == []
    assert no_games["champions"] == []
    assert no_riot["player"]["riot_id"] is None



def test_registered_summoner_profile_takes_precedence_over_match_snapshot(tmp_path):
    latest_match = match()
    latest_match["participants"][0]["profile_icon_id"] = 100
    latest_match["participants"][0]["summoner_level"] = 150
    registry = [{
        "alias": "Member0",
        "riot_ids": ["Player#LAS"],
        "profile_icon_id": 987,
        "summoner_level": 321,
    }]

    build_web_data({"matches": [latest_match], "players": registry}, tmp_path)

    player = read_json(tmp_path / "players" / "Member0.json")
    index = read_json(tmp_path / "players" / "index.json")
    assert player["player"]["profile_icon_id"] == 987
    assert player["player"]["summoner_level"] == 321
    assert index["players"][0]["profile_icon_id"] == 987
    assert index["players"][0]["summoner_level"] == 321

def test_item_metadata_and_ordering_uses_games_then_winrate(tmp_path):
    first = match("ITEM_1", "VICTORIA")
    second = match("ITEM_2", "DERROTA")
    first["participants"][0]["items"] = [{"id": 1055, "purchases": 1}, {"id": 6670, "purchases": 1}]
    second["participants"][0]["items"] = [{"id": 1055, "purchases": 2}]
    build_web_data({"matches": [first, second]}, tmp_path)
    player = read_json(tmp_path / "players" / "Member0.json")
    assert [item["id"] for item in player["items"]] == [1055, 6670]
    assert player["items"][0]["games"] == 2
    assert player["items"][0]["purchases"] == 3
    assert player["items"][0]["winrate_pct"] == 50.0
    assert player["items"][1]["winrate_pct"] == 100.0


def test_match_json_exports_ten_participants_and_public_fields(tmp_path):
    match_data, timeline_data, registered = riot_archive()
    document = build_match_document(match_data, timeline_data, registered)
    build_web_data({"matches": [document]}, tmp_path)
    exported = read_json(tmp_path / "matches.json")["matches"][0]
    assert len(exported["participants"]) == 10
    assert len(exported["acca_players"]) == 5
    assert exported["participants"][0]["role"] == "TOP"
    assert exported["participants"][0]["profile_icon_id"] == 100
    assert exported["participants"][0]["summoner_level"] == 150
    assert exported["participants"][0]["final_items"][0] == 6670
    assert exported["participants"][0]["summoner_spells"] == [4, 14]
    assert exported["participants"][0]["runes"]["keystone"] == 8005
    serialized = json.dumps(exported, ensure_ascii=False)
    assert "private-puuid-" not in serialized
    assert '"puuid"' not in serialized


def test_champion_analytics_and_player_history_include_public_match_roster(tmp_path):
    match_data, timeline_data, registered = riot_archive()
    document = build_match_document(match_data, timeline_data, registered)
    build_web_data({"matches": [document]}, tmp_path)
    player = read_json(tmp_path / "players" / "TestMember0.json")
    champion = player["champions"][0]
    required = {
        "champion_name", "games", "wins", "losses", "winrate_pct",
        "wilson_min_95_pct", "wilson_lower_pct", "kda", "avg_kills", "avg_deaths",
        "avg_assists", "cs_per_min", "gold_per_min", "damage_per_min",
        "kill_participation_pct", "main_role",
    }
    assert required <= set(champion)
    assert champion["games"] == 1
    assert champion["main_role"] == "TOP"
    history = player["matches"][0]
    assert len(history["participants"]) == 10
    assert len(history["participants"][0]["final_items"]) == 7
    assert history["participants"][0]["summoner_spells"] == [4, 14]
    assert history["participants"][0]["runes"]["keystone"] == 8005
    assert history["objectives"]["team_100"]["dragon"] == 2
    assert history["bans"]["team_100"] == []
    assert history["mode"] == "CLASSIC" and history["side"] == document["side"]
    assert "wilson_lower_pct" in champion
    serialized = json.dumps(player, ensure_ascii=False)
    assert '"puuid"' not in serialized
    assert "private-puuid-" not in serialized


def test_champion_default_order_prefers_games_then_winrate(tmp_path):
    first = match("CHAMPION_1", "DERROTA")
    second = match("CHAMPION_2", "VICTORIA")
    third = match("CHAMPION_3", "VICTORIA")
    first["participants"][0]["champion"] = "Akshan"
    second["participants"][0]["champion"] = "Akshan"
    third["participants"][0]["champion"] = "Mel"
    build_web_data({"matches": [first, second, third]}, tmp_path)
    player = read_json(tmp_path / "players" / "Member0.json")
    assert [row["champion_name"] for row in player["champions"][:2]] == ["Akshan", "Mel"]
