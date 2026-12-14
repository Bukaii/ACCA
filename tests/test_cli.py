import json

from acca_stats.cli import main


def test_export_web_cli_accepts_processed_input(tmp_path, monkeypatch):
    source = tmp_path / "source.json"
    source.write_text(json.dumps({"matches": []}), encoding="utf-8")
    output = tmp_path / "output"
    monkeypatch.setattr("sys.argv", ["acca_stats", "export-web", "--input", str(source), "--output", str(output)])

    main()

    assert (output / "overview.json").exists()
    assert (output / "matches.json").exists()
    assert json.loads((output / "overview.json").read_text(encoding="utf-8"))["status"] == "EMPTY"
