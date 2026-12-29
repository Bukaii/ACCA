import requests

from acca_stats import supabase_archive


def test_list_match_ids_filters_to_flex_by_default(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "test-secret")
    calls = []

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return [{"match_id": "LA2_1"}, {"match_id": "LA2_2"}]

    def fake_get(url, headers, params, timeout):
        calls.append(params)
        return Response()

    monkeypatch.setattr(requests, "get", fake_get)

    assert supabase_archive.list_match_ids() == ["LA2_1", "LA2_2"]
    assert calls[0]["match_type"] == "eq.flex"
    assert calls[0]["is_enabled"] == "eq.true"


def test_list_match_ids_can_select_other_categories(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "test-secret")
    calls = []

    class Response:
        def raise_for_status(self):
            pass

        def json(self):
            return []

    def fake_get(url, headers, params, timeout):
        calls.append(params)
        return Response()

    monkeypatch.setattr(requests, "get", fake_get)

    assert supabase_archive.list_match_ids("scrim") == []
    assert calls[0]["match_type"] == "eq.scrim"
    assert calls[0]["is_enabled"] == "eq.true"
    assert supabase_archive.list_match_ids(None) == []
    assert "match_type" not in calls[1]
    assert calls[1]["is_enabled"] == "eq.true"
    assert supabase_archive.list_match_ids(include_disabled=True) == []
    assert "is_enabled" not in calls[2]
