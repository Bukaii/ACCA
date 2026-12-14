"""Google Sheets reporting from archived Supabase match data."""
import argparse
import json
import os
import sys
from datetime import datetime, timezone
import gspread
from dotenv import load_dotenv
from .core import TABS, HEADERS_MATCH, HEADERS_PLAYER, parse_match, upsert, summary
from .analytics import EXTRA_TABS, archive, detailed_rows, timeline_rows, associate_builds, replace_by_match, unarchive
from . import supabase_archive
from .presentation import GENERAL, PLAYERS, ensure_tab, write_view, style, hide_legacy, build_general, display_bans
from .web_export import build_web_data, build_match_document

ROUTES = {"LAS":"americas","LAN":"americas","NA":"americas","BR":"americas",
          "EUW":"europe","EUNE":"europe","TR":"europe","RU":"europe",
          "KR":"asia","JP":"asia","OCE":"sea","PH":"sea","SG":"sea","TH":"sea","TW":"sea","VN":"sea"}
def connect(key="GOOGLE_SHEET_ID"):
    sheet_id = os.environ[key]
    if "/spreadsheets/d/" in sheet_id:
        sheet_id = sheet_id.split("/spreadsheets/d/",1)[1].split("/",1)[0]
    raw = os.getenv("GOOGLE_CREDENTIALS_JSON")
    if raw:
        gc = gspread.service_account_from_dict(json.loads(raw), http_client=gspread.BackOffHTTPClient)
    else:
        gc = gspread.service_account(filename=os.environ["GOOGLE_CREDENTIALS_FILE"], http_client=gspread.BackOffHTTPClient)
    try:
        return gc.open_by_key(sheet_id)
    except Exception as exc:
        raise RuntimeError(f"No se puede abrir {key}: {type(exc).__name__}: {exc!r}. Verificá el ID y compartí el archivo con la cuenta de servicio de Google.") from exc

def ensure(book, players_book=None):
    """Add missing columns without moving or deleting existing user data."""
    for name, header in {**{k:v for k,v in TABS.items() if not k.startswith("RAW_")}, **{k:v for k,v in EXTRA_TABS.items() if not k.startswith("RAW_")}}.items():
        try:
            ws = book.worksheet(name)
        except gspread.WorksheetNotFound:
            ws = book.add_worksheet(title=name, rows=100, cols=max(20,len(header)))
            ws.freeze(rows=1)
            ws.format("1:1", {"backgroundColor":{"red":0.10,"green":0.16,"blue":0.27},
                                "textFormat":{"foregroundColor":{"red":1,"green":1,"blue":1},"bold":True},
                                "horizontalAlignment":"CENTER"})
        existing = ws.row_values(1)
        if not existing:
            ws.update(range_name="A1", values=[header])
            if name.startswith("RAW_"):
                ws.set_basic_filter()
            continue
        missing = [col for col in header if col not in existing]
        if missing:
            needed = len(existing) + len(missing)
            if ws.col_count < needed:
                ws.add_cols(needed - ws.col_count)
            from gspread.utils import rowcol_to_a1
            ws.update(range_name=rowcol_to_a1(1,len(existing)+1),
                      values=[missing])
            print(f"{name}: agregadas columnas {', '.join(missing)}; datos preservados")

def setup_players(book, players_book):
    """Copy player registry once; never discard a populated destination registry."""
    dest = ensure_tab(players_book,"JUGADORES",TABS["JUGADORES"])
    source = records(book,"JUGADORES")
    existing = dest.get_all_records()
    if source and not any(str(r.get("ALIAS","")).strip() for r in existing):
        write_rows(players_book,"JUGADORES",TABS["JUGADORES"],
                   [[r.get(k,"") for k in TABS["JUGADORES"]] for r in source])

def present(book, players_book, matches=None, participants=None, details=None):
    matches = matches if matches is not None else []
    participants = participants if participants is not None else []
    details = details if details is not None else []
    write_view(book,"RESUMEN",GENERAL["RESUMEN"],build_general(matches))
    write_view(book,"PARTIDAS",GENERAL["PARTIDAS"],[[display_bans(m.get(k,""),m.get("VERSION","")) if k in ("BANS_ACCA","BANS_RIVAL") else m.get(k,"") for k in GENERAL["PARTIDAS"]] for m in matches])
    # REGISTRO is the user-facing submission queue; do not overwrite it from a legacy tab.
    # Existing entries and statuses must survive every presentation refresh.
    # CAMPEONES is a generated, normalized table: never mix legacy captions
    # and secondary headers with the actual champion rows.
    champion_rows = summary([
        {"RESULTADO":m["RESULTADO"],"KEY":str(p.get("ALIAS",""))+" | "+str(p.get("CAMPEON",""))}
        for p in participants for m in matches
        if str(p.get("MATCH_ID")) == str(m.get("MATCH_ID"))
        and p.get("ES_ACCA") == "SI" and p.get("EQUIPO_ACCA") == "SI"
        and p.get("ALIAS") and p.get("CAMPEON")],lambda r:r["KEY"])
    champion_header = ["ALIAS","CAMPEON","PARTIDAS","VICTORIAS","DERROTAS","WINRATE_%","WR_MIN_95_%"]
    champion_clean = [[r[0].split(" | ",1)[0],r[0].split(" | ",1)[-1]]+r[1:] for r in champion_rows]
    write_view(book,"CAMPEONES",champion_header,champion_clean)
    champion_ws = book.worksheet("CAMPEONES")
    from gspread.utils import rowcol_to_a1
    if champion_ws.col_count > len(champion_header):
        first_extra = rowcol_to_a1(1,len(champion_header)+1).replace("1","")
        last_extra = rowcol_to_a1(champion_ws.row_count,champion_ws.col_count)
        champion_ws.batch_clear([f"{first_extra}1:{last_extra}"])
    registry_rows=records(players_book,"JUGADORES")
    # Player pages are owned by the immediate Cloudflare publisher.
    # Never overwrite their original multi-section layout with reduced tables.
    alias_tabs={ws.title[2:]:ws.id for ws in players_book.worksheets() if ws.title.startswith("J_")}
    requests=[]
    for index,row in enumerate(registry_rows,1):
        alias=str(row.get("ALIAS",""))
        gid=alias_tabs.get(alias)
        if gid is None: continue
        link="https://docs.google.com/spreadsheets/d/"+players_book.id+"/edit#gid="+str(gid)
        requests.append({"updateCells":{"start":{"sheetId":players_book.worksheet("JUGADORES").id,
            "rowIndex":index,"columnIndex":0},"rows":[{"values":[{
            "userEnteredValue":{"stringValue":alias},
            "userEnteredFormat":{"textFormat":{"link":{"uri":link},
            "foregroundColor":{"red":0.10,"green":0.33,"blue":0.80},"underline":True}}}]}],
            "fields":"userEnteredValue,userEnteredFormat.textFormat.link,userEnteredFormat.textFormat.foregroundColor,userEnteredFormat.textFormat.underline"}})
    # Published summaries are views, not a source of truth.
    # Expose complete, readable copies of the major analytics tables.
    friendly = {
        "STATS_EQUIPOS": "EQUIPOS",
        "STATS_OBJETOS": "OBJETOS",
        "STATS_COMPOSICIONES": "COMPOSICIONES",
    }
    for source, destination in friendly.items():
        source_ws = book.worksheet(source)
        values = source_ws.get_all_values()
        if values:
            write_view(book, destination, values[0], values[1:])
    visible = set(GENERAL) | {"PARTIDAS_PENDIENTES", "CAMPEONES"} | set(friendly.values())
    style(book, visible)
    hide_legacy(book, visible)
    for ws in book.worksheets():
        if ws.title in visible and ws._properties.get("hidden", False):
            book.batch_update({"requests": [{"updateSheetProperties": {"properties": {"sheetId": ws.id, "hidden": False}, "fields": "hidden"}}]})
    # Display the most useful views first, keeping all technical tables intact.
    ordered = ["REGISTRO", "PARTIDAS_PENDIENTES", "RESUMEN", "PARTIDAS",
               "CAMPEONES", "EQUIPOS", "COMPOSICIONES", "OBJETOS"]
    book.batch_update({"requests": [
        {"updateSheetProperties": {
            "properties": {"sheetId": book.worksheet(name).id, "index": index},
            "fields": "index"
        }} for index, name in enumerate(ordered)
    ]})
    # Put navigation and instructions next to their corresponding editable tables.
    player_order = ["JUGADORES"]
    players_book.batch_update({"requests":[{"updateSheetProperties":{"properties":
        {"sheetId":players_book.worksheet(name).id,"index":i},"fields":"index"}}
        for i,name in enumerate(player_order)]})
    for ws in players_book.worksheets():
        if ws.title == "IDENTIDADES" and not ws._properties.get("hidden",False):
            players_book.batch_update({"requests":[{"updateSheetProperties":{
                "properties":{"sheetId":ws.id,"hidden":True},"fields":"hidden"}}]})
    # Restore link styling after the sheet-wide formatting pass.
    for start in range(0,len(requests),100):
        players_book.batch_update({"requests":requests[start:start+100]})
    # All individual player reports must remain visible after every sync.
    for ws in players_book.worksheets():
        if ws.title.startswith("J_") and ws._properties.get("hidden", False):
            players_book.batch_update({"requests": [{"updateSheetProperties": {"properties": {"sheetId": ws.id, "hidden": False}, "fields": "hidden"}}]})

def records(book, tab):
    return book.worksheet(tab).get_all_records()

def write_rows(book, tab, header, rows):
    ws = book.worksheet(tab)
    existing = ws.row_values(1)
    # Keep original column order and any user-defined extra columns.
    columns = existing or header
    indexed = {name:i for i,name in enumerate(header)}
    old = ws.get_all_values()[1:]
    output = []
    for n,row in enumerate(rows):
        values = list(old[n]) if n < len(old) else []
        values += [""] * (len(columns)-len(values))
        for j,name in enumerate(columns):
            if name in indexed:
                values[j] = row[indexed[name]] if indexed[name] < len(row) else ""
        output.append(values)
    # No clear(): avoid erasing existing input data before successful writes.
    ws.update(range_name="A1", values=[columns]+output, value_input_option="RAW")
    if len(old) > len(output):
        from gspread.utils import rowcol_to_a1
        ws.batch_clear([f"A{len(output)+2}:{rowcol_to_a1(len(old)+1,len(columns))}"])

def resolve_players(book):
    """Supabase owns the alias/PUUID mapping; preserve legacy Sheet accounts."""
    import requests
    rows = records(book, "JUGADORES")
    url = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/"
    headers = {"apikey": os.environ["SUPABASE_SECRET_KEY"],
               "Authorization": "Bearer " + os.environ["SUPABASE_SECRET_KEY"]}
    players_response = requests.get(url + "acca_players", params={"select": "alias_key,alias"},
                                    headers=headers, timeout=30)
    players_response.raise_for_status()
    aliases = {p["alias_key"]: p["alias"] for p in players_response.json()}
    accounts_response = requests.get(url + "acca_player_accounts",
                                     params={"select": "puuid,alias_key,riot_id"},
                                     headers=headers, timeout=30)
    accounts_response.raise_for_status()
    mapping = {}
    for row in rows:
        puuid = str(row.get("PUUID", "")).strip()
        alias = str(row.get("ALIAS", "")).strip()
        if puuid and alias and str(row.get("ACTIVO", "SI")).upper() != "NO":
            mapping[puuid] = alias
    for account in accounts_response.json():
        alias = aliases.get(account["alias_key"])
        if alias:
            mapping[account["puuid"]] = alias
            if not any(str(r.get("PUUID", "")).strip() == account["puuid"] for r in rows):
                rows.append({"ALIAS": alias, "RIOT_ID": account["riot_id"],
                             "REGION": "", "ACTIVO": "SI", "PUUID": account["puuid"],
                             "ESTADO": "OK", "MENSAJE": ""})
    for row in rows:
        if not str(row.get("ACTIVO","")).strip():
            row["ACTIVO"]="SI"
    write_rows(book, "JUGADORES", TABS["JUGADORES"],
               [[r.get(k, "") for k in TABS["JUGADORES"]] for r in rows])
    return mapping


def rebuild(book, matches=None, participants=None):
    matches = matches if matches is not None else []
    participants = participants if participants is not None else []
    write_rows(book,"DASHBOARD_STATS",TABS["DASHBOARD_STATS"],summary(matches,lambda r:"ACCA"))
    write_rows(book,"STATS_EQUIPOS",TABS["STATS_EQUIPOS"],summary([m for m in matches if m.get("EQUIPO_ACCA") or m.get("INTEGRANTES")],lambda r:str(r.get("EQUIPO_ACCA") or r.get("INTEGRANTES"))))
    by_id = {str(r["MATCH_ID"]):r for r in matches}
    entries = []
    for p in participants:
        if p.get("ES_ACCA") != "SI" or p.get("EQUIPO_ACCA") != "SI":
            continue
        m = by_id.get(str(p["MATCH_ID"]))
        if m:
            entries.append({"RESULTADO":m["RESULTADO"],"KEY":str(p.get("ALIAS",""))+" | "+str(p.get("CAMPEON",""))})
    write_rows(book,"CAMPEONES",TABS["CAMPEONES"],summary(entries,lambda r:r["KEY"]))
    player_entries,role_entries=[],[]
    for p in participants:
        if p.get("ES_ACCA") != "SI" or p.get("EQUIPO_ACCA") != "SI":
            continue
        m = by_id.get(str(p.get("MATCH_ID","")))
        if not m:
            continue
        player_entries.append({"RESULTADO":m["RESULTADO"],"KEY":str(p.get("ALIAS",""))})
        role_entries.append({"RESULTADO":m["RESULTADO"],"KEY":str(p.get("ALIAS",""))+" | "+str(p.get("ROL",""))})
    write_rows(book,"STATS_JUGADORES",EXTRA_TABS["STATS_JUGADORES"],summary(player_entries,lambda r:r["KEY"]))
    write_rows(book,"STATS_ROLES",EXTRA_TABS["STATS_ROLES"],summary(role_entries,lambda r:r["KEY"]))
    # Use Data Dragon localized names in the summary instead of numeric item IDs.
    item_names_by_version = {}
    def item_name(item_id, version):
        patch = ".".join(str(version or "").split(".")[:2])
        if patch not in item_names_by_version:
            try:
                import requests
                response = requests.get(
                    f"https://ddragon.leagueoflegends.com/cdn/{patch}.1/data/es_MX/item.json",
                    timeout=12)
                response.raise_for_status()
                item_names_by_version[patch] = {
                    str(k): v["name"] for k, v in response.json()["data"].items()
                }
            except Exception:
                item_names_by_version[patch] = {}
        return item_names_by_version[patch].get(item_id, "Objeto " + item_id)
    item_entries, comp_entries = [], []
    champions_by_match = {}
    for p in participants:
        if p.get("ES_ACCA") != "SI" or p.get("EQUIPO_ACCA") != "SI":
            continue
        mid = str(p.get("MATCH_ID",""))
        m = by_id.get(mid)
        if not m:
            continue
        alias = str(p.get("ALIAS",""))
        champion = str(p.get("CAMPEON",""))
        champions_by_match.setdefault(mid, []).append(champion)
        items = {item for item in str(p.get("ITEMS","")).split("|") if item.isdigit() and int(item)>0}
        for item in items:
            item_entries.append({"RESULTADO":m["RESULTADO"],"KEY":alias+" | "+champion+" | "+item_name(item, m.get("VERSION",""))})
    # Use the complete five-champion draft from match data when available.
    # Player-derived champions are only a fallback for complete ACCA rosters.
    for mid, match in by_id.items():
        full = str(match.get("COMPOSICION_ACCA", "")).strip()
        if full:
            key = " | ".join(sorted(part.strip() for part in full.split("+") if part.strip()))
            if len([part for part in full.split("+") if part.strip()]) == 5:
                comp_entries.append({"RESULTADO":match["RESULTADO"], "KEY":key})
        elif len(champions_by_match.get(mid, [])) == 5:
            comp_entries.append({"RESULTADO":match["RESULTADO"],
                                 "KEY":" | ".join(sorted(champions_by_match[mid]))})
    write_rows(book,"STATS_OBJETOS",EXTRA_TABS["STATS_OBJETOS"],summary(item_entries,lambda r:r["KEY"]))
    write_rows(book,"STATS_COMPOSICIONES",EXTRA_TABS["STATS_COMPOSICIONES"],summary(comp_entries,lambda r:r["KEY"]))

def normalize_match_id(value):
    """Accept the numeric match ID copied from the LAS client."""
    mid = str(value).strip().upper()
    # Google Sheets may display a pasted numeric ID with thousands separators.
    if mid.count(".") and all(part.isdigit() for part in mid.split(".")) and all(len(part) == 3 for part in mid.split(".")[1:]):
        mid = mid.replace(".", "")
    if mid.isdigit():
        return "LA2_" + mid
    return mid


def merge_submission_rows(*sources):
    """Merge submissions without dropping newly entered rows or prior statuses."""
    merged = {}
    order = []
    for source in sources:
        for raw in source:
            row = dict(raw)
            mid = normalize_match_id(row.get("MATCH_ID", ""))
            if not mid:
                continue
            row["MATCH_ID"] = mid
            if mid not in merged:
                merged[mid] = row
                order.append(mid)
            else:
                prior = merged[mid]
                for key, value in row.items():
                    if value not in ("", None) and (not prior.get(key) or
                            (key in ("ESTADO", "MENSAJE", "PROCESADA_UTC") and
                             str(value).upper() not in ("PENDIENTE",))):
                        prior[key] = value
    return [merged[mid] for mid in order]


def save_submission_queue(book, queue):
    """Re-read both sheets immediately before saving to preserve manual additions."""
    current = merge_submission_rows(records(book, "PARTIDAS_PENDIENTES"),
                                    records(book, "REGISTRO"))
    merged = merge_submission_rows(current, queue)
    updated = {row["MATCH_ID"]: row for row in queue}
    for row in merged:
        latest = updated.get(row["MATCH_ID"])
        if latest and str(latest.get("ESTADO", "")).upper() not in ("", "PENDIENTE"):
            for key in ("ESTADO", "MENSAJE", "PROCESADA_UTC"):
                row[key] = latest.get(key, "")
    pending = [
        row for row in merged
        if str(row.get("ESTADO", "")).strip().upper() == "PENDIENTE"
    ]
    write_rows(book, "PARTIDAS_PENDIENTES", TABS["PARTIDAS_PENDIENTES"],
               [[row.get(key, "") for key in TABS["PARTIDAS_PENDIENTES"]]
                for row in pending])
    write_rows(book, "REGISTRO", GENERAL["REGISTRO"],
               [[row.get(key, "") for key in GENERAL["REGISTRO"]]
                for row in merged])


def expanded_match(data, match, members):
    """Populate the existing full RAW_PARTIDAS schema from Riot's payload."""
    info = data["info"]
    ps = info["participants"]
    side = 100 if match[4] == "AZUL" else 200
    own = [p for p in ps if p["teamId"] == side]
    rivals = [p for p in ps if p["teamId"] != side]
    teams = {t["teamId"]: t for t in info.get("teams", [])}
    def objective(team, name):
        return (teams.get(team, {}).get("objectives", {}).get(name) or {}).get("kills", 0)
    def bans(team):
        return "|".join(str(b.get("championId", 0)) for b in teams.get(team, {}).get("bans", []))
    duration = info.get("gameDuration", 0)
    if duration > 100000:
        duration /= 1000
    from datetime import datetime, timezone
    created = info.get("gameCreation", 0)
    date = datetime.fromtimestamp(created / 1000, timezone.utc).strftime("%Y-%m-%d %H:%M:%S") if created else ""
    version = str(info.get("gameVersion", ""))
    values = {
        "MATCH_ID": match[0], "FUENTE": "RIOT", "FECHA_UTC": date,
        "DURACION_SEG": int(duration), "MODO": info.get("gameMode", ""),
        "TIPO": info.get("gameType", ""), "COLA_ID": info.get("queueId", ""),
        "VERSION": ".".join(version.split(".")[:2]), "PARCHE": ".".join(version.split(".")[:2]),
        "PLATAFORMA": str(match[0]).split("_")[0], "LADO_ACCA": match[4],
        "RESULTADO": match[5], "EQUIPO_ACCA": " + ".join(sorted(members[p["puuid"]] for p in own if p.get("puuid") in members)),
        "INTEGRANTES": " + ".join(sorted(members[p["puuid"]] for p in own if p.get("puuid") in members)),
        "N_ACCA": match[7],
        "COMPOSICION_ACCA": " + ".join(sorted(p.get("championName", "") for p in own)),
        "COMPOSICION_RIVAL": " + ".join(sorted(p.get("championName", "") for p in rivals)),
        "BANS_ACCA": bans(side), "BANS_RIVAL": bans(300-side),
        "KILLS_ACCA": sum(p.get("kills", 0) for p in own),
        "KILLS_RIVAL": sum(p.get("kills", 0) for p in rivals),
        "ORO_ACCA": sum(p.get("goldEarned", 0) for p in own),
        "ORO_RIVAL": sum(p.get("goldEarned", 0) for p in rivals),
        "TIMELINE": "SI", "ACTUALIZADA_UTC": datetime.now(timezone.utc).isoformat(),
    }
    for key, objective_name in (("TORRES", "tower"), ("DRAGONES", "dragon"),
                                 ("BARONES", "baron"), ("HERALDOS", "riftHerald"),
                                 ("INHIBIDORES", "inhibitor")):
        values[key + "_ACCA"] = objective(side, objective_name)
        values[key + "_RIVAL"] = objective(300-side, objective_name)
    return values


def expanded_players(data, members, match):
    """Populate all supported RAW_JUGADORES columns by name."""
    info = data["info"]
    side = 100 if match[4] == "AZUL" else 200
    duration = info.get("gameDuration", 0)
    if duration > 100000:
        duration /= 1000
    minutes = max(duration / 60, 1)
    team_kills = {team: sum(p.get("kills", 0) for p in info["participants"] if p["teamId"] == team)
                  for team in (100, 200)}
    output = []
    for p in info["participants"]:
        puuid = p.get("puuid", "")
        kills, deaths, assists = (p.get(k, 0) for k in ("kills", "deaths", "assists"))
        cs = p.get("totalMinionsKilled", 0) + p.get("neutralMinionsKilled", 0)
        items = "|".join(str(p.get(f"item{i}", 0)) for i in range(7))
        values = {
            "MATCH_ID": match[0], "PARTICIPANTE_ID": p.get("participantId", ""),
            "ES_ACCA": "SI" if puuid in members else "NO",
            "ALIAS": members.get(puuid, ""), "RIOT_ID": p.get("riotIdGameName", "") + "#" + p.get("riotIdTagline", ""),
            "PUUID": puuid, "LADO": "AZUL" if p["teamId"] == 100 else "ROJO",
            "EQUIPO_ACCA": "SI" if p["teamId"] == side else "NO",
            "RESULTADO": match[5] if p["teamId"] == side else ("DERROTA" if match[5] == "VICTORIA" else "VICTORIA"),
            "CAMPEON": p.get("championName", ""), "ROL": p.get("teamPosition", ""),
            "KILLS": kills, "DEATHS": deaths, "ASSISTS": assists,
            "KDA": round((kills + assists) / max(deaths, 1), 4),
            "DANO_CAMPEONES": p.get("totalDamageDealtToChampions", 0),
            "DANO": p.get("totalDamageDealtToChampions", 0),
            "DANO_RECIBIDO": p.get("totalDamageTaken", 0),
            "ORO": p.get("goldEarned", 0), "CS": cs, "CS_MIN": round(cs / minutes, 3),
            "VISION": p.get("visionScore", 0), "CENTINELAS_COLOCADOS": p.get("wardsPlaced", 0),
            "CENTINELAS_DESTRUIDOS": p.get("wardsKilled", 0),
            "CONTROL_WARDS": p.get("visionWardsBoughtInGame", 0),
            "NIVEL": p.get("champLevel", 0), "DANO_OBJETIVOS": p.get("damageDealtToObjectives", 0),
            "DANO_TORRES": p.get("damageDealtToTurrets", 0),
            "PARTICIPACION_KILLS": round(100 * (kills + assists) / max(team_kills[p["teamId"]], 1), 2),
            "HECHIZO_1": p.get("summoner1Id", 0), "HECHIZO_2": p.get("summoner2Id", 0),
            "ITEMS_FINALES": items, "ITEMS": items, "TRINKET": p.get("item6", 0),
        }
        output.append(values)
    return output


def repair_from_archive(book, members):
    """Repair incomplete imported matches from saved Riot payloads, without network calls."""
    from .analytics import unarchive
    from collections import defaultdict
    chunks = defaultdict(list)
    for row in records(book, "RAW_RIOT_ARCHIVO"):
        if row.get("TIPO") == "MATCH" and row.get("GZIP_BASE64"):
            chunks[str(row["MATCH_ID"])].append([row.get(k) for k in EXTRA_TABS["RAW_RIOT_ARCHIVO"]])
    match_columns = book.worksheet("RAW_PARTIDAS").row_values(1)
    player_columns = book.worksheet("RAW_JUGADORES").row_values(1)
    matches = [[r.get(k, "") for k in match_columns] for r in records(book, "RAW_PARTIDAS")]
    players = [[r.get(k, "") for k in player_columns] for r in records(book, "RAW_JUGADORES")]
    changed = False
    for mid, rows in chunks.items():
        current = next((dict(zip(match_columns, row)) for row in matches if row and row[0] == mid), None)
        if not current or (current.get("COMPOSICION_ACCA") and current.get("DURACION_SEG")):
            continue
        data = unarchive(rows)
        match, _ = parse_match(data, members, current.get("LADO_ACCA") or None)
        match_values = expanded_match(data, match, members)
        matches = upsert(matches, [[match_values.get(k, "") for k in match_columns]])
        players = upsert_participants(players, [[p.get(k, "") for k in player_columns]
                                                for p in expanded_players(data, members, match)])
        changed = True
    if changed:
        write_rows(book, "RAW_PARTIDAS", match_columns, matches)
        write_rows(book, "RAW_JUGADORES", player_columns, players)
    return changed


def sync(book, players_book, ids=(), force=False, refresh_ids=False):
    """Build Google Sheets reports exclusively from Supabase archives."""
    if not supabase_archive.configured():
        raise RuntimeError("Faltan credenciales de Supabase")
    ensure(book)
    setup_players(book,players_book)
    members = resolve_players(players_book)
    queue = merge_submission_rows(records(book,"REGISTRO"))
    existing = {r["MATCH_ID"] for r in queue}
    for supplied in ids:
        mid = normalize_match_id(supplied)
        if mid and mid not in existing:
            queue.append({"MATCH_ID":mid,"ESTADO":"PENDIENTE","MENSAJE":"",
                          "LADO_ACCA":"","PROCESADA_UTC":""})
            existing.add(mid)
        elif mid and refresh_ids:
            for row in queue:
                if row["MATCH_ID"] == mid:
                    row["ESTADO"] = "PENDIENTE"
    # Discord/Cloudflare is the only ingestion path. Sheets never downloads
    # from Riot and never writes original match/timeline archives.
    import requests
    base = os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/"
    auth = {"apikey": os.environ["SUPABASE_SECRET_KEY"],
            "Authorization": "Bearer " + os.environ["SUPABASE_SECRET_KEY"]}
    accounts_response = requests.get(base+"acca_player_accounts",
                                     params={"select":"puuid,alias_key"},
                                     headers=auth,timeout=30)
    accounts_response.raise_for_status()
    registered = {a["puuid"]: a["alias_key"] for a in accounts_response.json()}
    jobs_response = requests.get(base+"acca_match_jobs",
                                 params={"select":"match_id,status,error_message","limit":"10000"},
                                 headers=auth,timeout=30)
    jobs_response.raise_for_status()
    jobs = {j["match_id"]:j for j in jobs_response.json()}
    archived_ids = supabase_archive.list_match_ids()
    archived = set(archived_ids)
    # Pending submissions remain visible, including the reason for missing players.
    for mid, job in jobs.items():
        if mid not in existing:
            queue.append({"MATCH_ID":mid,"ESTADO":job["status"],
                          "MENSAJE":job.get("error_message") or "",
                          "LADO_ACCA":"","PROCESADA_UTC":""})
            existing.add(mid)
    matches,participants,details = [],[],[]
    web_documents = []
    players_response = requests.get(
        base+"acca_players", params={"select":"alias_key,alias"},
        headers=auth, timeout=30
    )
    players_response.raise_for_status()
    account_rows_response = requests.get(
        base+"acca_player_accounts", params={"select":"alias_key,riot_id"},
        headers=auth, timeout=30
    )
    account_rows_response.raise_for_status()
    riot_ids_by_alias = {}
    for account in account_rows_response.json():
        alias_key = str(account.get("alias_key") or "")
        riot_id = str(account.get("riot_id") or "").strip()
        if alias_key and riot_id:
            riot_ids_by_alias.setdefault(alias_key, set()).add(riot_id)
    player_aliases = {
        str(player.get("alias_key") or ""): str(player.get("alias") or "").strip()
        for player in players_response.json() if player.get("alias_key") and player.get("alias")
    }
    public_players = [
        {"alias": alias, "riot_ids": sorted(riot_ids_by_alias.get(alias_key, set()))}
        for alias_key, alias in player_aliases.items()
    ]
    web_registered = {
        str(account.get("puuid") or ""): player_aliases.get(
            str(account.get("alias_key") or ""), str(account.get("alias_key") or "")
        )
        for account in accounts_response.json() if account.get("puuid") and account.get("alias_key")
    }
    eligible = set()
    for mid in archived_ids:
        data = supabase_archive.load(mid,"match")
        timeline = supabase_archive.load(mid,"timeline")
        if data is None or timeline is None:
            raise RuntimeError("Archivo incompleto en Supabase: "+mid)
        web_document = build_match_document(data, timeline, web_registered)
        if web_document is not None:
            web_documents.append(web_document)
        teams = {100:set(),200:set()}
        for p in data.get("info",{}).get("participants",[]):
            alias = registered.get(p.get("puuid"))
            if alias and p.get("teamId") in teams:
                teams[p["teamId"]].add(alias)
        complete = [team for team,aliases in teams.items() if len(aliases)==5]
        if len(complete)!=1:
            maximum = max(len(aliases) for aliases in teams.values())
            reason = ("Ambos equipos tienen 5 jugadores ACCA; no se puede determinar el equipo oficial."
                      if len(complete)>1 else
                      f"Faltan {5-maximum} jugadores ACCA registrados en el mismo equipo ({maximum}/5). Registralos con /jugador.")
            if jobs.get(mid,{}).get("status")!="PENDIENTE" or jobs.get(mid,{}).get("error_message")!=reason:
                response=requests.patch(base+"acca_match_jobs",
                    params={"match_id":"eq."+mid},
                    headers={**auth,"Content-Type":"application/json"},
                    json={"status":"PENDIENTE","error_message":reason},timeout=30)
                response.raise_for_status()
            for row in queue:
                if row["MATCH_ID"]==mid:
                    row["ESTADO"],row["MENSAJE"]="PENDIENTE",reason
            continue
        eligible.add(mid)
        source = next((r for r in queue if r["MATCH_ID"] == mid),{})
        forced = "AZUL" if complete[0]==100 else "ROJO"
        match,_ = parse_match(data,members,forced)
        matches.append(expanded_match(data,match,members))
        participants.extend(expanded_players(data,members,match))
        detail,_ = detailed_rows(data,members,complete[0])
        details.extend(dict(zip(EXTRA_TABS["RAW_DETALLE"],r)) for r in detail)
    for row in queue:
        mid=row["MATCH_ID"]
        if mid in eligible:
            # The Worker is responsible for final ARCHIVADA status after immediate publication.
            job=jobs.get(mid,{})
            if job.get("status")=="ARCHIVADA":
                row["ESTADO"],row["MENSAJE"]="PROCESADA",""
                row["PROCESADA_UTC"]=datetime.now(timezone.utc).isoformat()
            else:
                row["ESTADO"],row["MENSAJE"]="PENDIENTE",job.get("error_message") or "Esperando publicación automática"
        elif mid not in archived:
            job=jobs.get(mid,{})
            row["ESTADO"]=job.get("status") or "PENDIENTE"
            row["MENSAJE"]=job.get("error_message") or "Esperando archivo en Supabase (usá /partida en Discord)"
    save_submission_queue(book, queue)
    rebuild(book,matches,participants)
    present(book,players_book,matches,participants,details)
    snapshots = write_web_snapshots(web_documents, players=public_players)
    pending_count = sum(
        str(row.get("ESTADO", "")).strip().upper() == "PENDIENTE"
        for row in queue
    )
    if not matches:
        print(
            "Sin estadísticas oficiales: no hay partidas que cumplan el roster "
            "ACCA completo de cinco jugadores. "
            f"Partidas archivadas: {len(archived)}; pendientes: {pending_count}; "
            f"cuentas ACCA registradas: {len(registered)}."
        )
    else:
        print(
            f"Sincronización de estadísticas: {len(matches)} partidas oficiales, "
            f"{len({p.get('ALIAS') for p in participants if p.get('ALIAS')})} "
            f"jugadores ACCA."
        )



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
    response = requests.get(base + "acca_player_accounts",
                            params={"select": "puuid,alias_key"},
                            headers=headers, timeout=30)
    response.raise_for_status()
    registered = {
        str(row.get("puuid") or ""): str(row.get("alias_key") or "").strip()
        for row in response.json()
        if row.get("puuid") and row.get("alias_key")
    }
    players_response = requests.get(
        base + "acca_players", params={"select":"alias_key,alias"},
        headers=headers, timeout=30
    )
    players_response.raise_for_status()
    accounts_response = requests.get(
        base + "acca_player_accounts", params={"select":"alias_key,riot_id"},
        headers=headers, timeout=30
    )
    accounts_response.raise_for_status()
    riot_ids_by_alias = {}
    for account in accounts_response.json():
        alias_key = str(account.get("alias_key") or "")
        riot_id = str(account.get("riot_id") or "").strip()
        if alias_key and riot_id:
            riot_ids_by_alias.setdefault(alias_key, set()).add(riot_id)
    player_aliases = {
        str(player.get("alias_key") or ""): str(player.get("alias") or "").strip()
        for player in players_response.json() if player.get("alias_key") and player.get("alias")
    }
    public_players = [
        {"alias": alias, "riot_ids": sorted(riot_ids_by_alias.get(alias_key, set()))}
        for alias_key, alias in player_aliases.items()
    ]
    web_registered = {
        str(account.get("puuid") or ""): player_aliases.get(
            str(account.get("alias_key") or ""), str(account.get("alias_key") or "")
        )
        for account in accounts_response.json() if account.get("puuid") and account.get("alias_key")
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

def upsert_participants(old, new):
    keyed = {(str(r[0]).upper(),str(r[1])):list(r) for r in old if len(r)>1}
    for r in new:
        keyed[(str(r[0]).upper(),str(r[1]))]=list(r)
    return list(keyed.values())

def main():
    load_dotenv()
    parser = argparse.ArgumentParser(description="ACCA LoL Stats")
    sub = parser.add_subparsers(dest="command",required=True)
    for name in ("check","init","players","sync","rebuild"):
        sub.add_parser(name)
    add = sub.add_parser("add-match")
    add.add_argument("ids",nargs="+")
    refresh = sub.add_parser("refresh-match")
    refresh.add_argument("ids",nargs="+")
    sub.add_parser("test-pending", help="Vista temporal de una partida pendiente sin la regla de cinco cuentas")
    export_web = sub.add_parser("export-web", help="Genera JSON públicos desde datos procesados")
    export_web.add_argument("--input", help="JSON local de partidas procesadas; si se omite, lee los archivos canónicos de Supabase")
    export_web.add_argument("--output", default="data/web", help="Directorio de salida")
    args = parser.parse_args()
    if args.command == "test-pending":
        try:
            from .test_pending_bypass import export_pending_match
            export_pending_match()
            return
        except Exception as exc:
            print(f"ERROR: {type(exc).__name__}: {exc!r}", file=sys.stderr)
            sys.exit(1)
    if args.command == "export-web":
        try:
            if args.input:
                with open(args.input, encoding="utf-8") as source_file:
                    source = json.load(source_file)
                result = build_web_data(source, args.output)
                print(f"Dashboard JSON exportados: {result['overview']['matches_count']} partidas.")
            else:
                export_web_from_supabase(args.output)
            return
        except Exception as exc:
            print(f"ERROR: {type(exc).__name__}: {exc!r}", file=sys.stderr)
            sys.exit(1)
    required = ["GOOGLE_SHEET_ID","GOOGLE_SHEET_ID_PLAYERS","SUPABASE_URL","SUPABASE_SECRET_KEY"]
    required += [] if os.getenv("GOOGLE_CREDENTIALS_JSON") else ["GOOGLE_CREDENTIALS_FILE"]
    missing = [k for k in required if not os.getenv(k)]
    if missing:
        parser.error("Faltan variables: "+", ".join(missing))
    try:
        book = connect()
        players_book = connect("GOOGLE_SHEET_ID_PLAYERS")
        if book.id == players_book.id:
            raise ValueError("GOOGLE_SHEET_ID_PLAYERS debe ser una hoja diferente de GOOGLE_SHEET_ID")
        if args.command == "check":
            print("Google Sheets: OK")
            print("Supabase: archivo de partidas es la única fuente de estadísticas")
        elif args.command == "init":
            ensure(book)
            setup_players(book,players_book)
            sync(book,players_book,force=True)
        elif args.command == "players":
            ensure(book)
            setup_players(book,players_book)
            resolve_players(players_book)
            sync(book,players_book,force=True)
        elif args.command == "rebuild":
            ensure(book)
            setup_players(book,players_book)
            members = resolve_players(players_book)
            sync(book,players_book,force=True)
        else:
            sync(book,players_book,getattr(args,"ids",()),args.command in ("sync","refresh-match"),args.command=="refresh-match")
        print("Operación terminada")
    except Exception as exc:
        print(f"ERROR: {type(exc).__name__}: {exc!r}",file=sys.stderr)
        sys.exit(1)
