from acca_stats.cli import save_submission_queue


class FakeWorksheet:
    def __init__(self, rows):
        self.rows = [list(row) for row in rows]

    def row_values(self, row):
        return self.rows[row - 1] if row <= len(self.rows) else []

    def get_all_values(self):
        return [list(row) for row in self.rows]

    def get_all_records(self):
        if not self.rows:
            return []
        headers = self.rows[0]
        return [
            dict(zip(headers, row))
            for row in self.rows[1:]
        ]

    def update(self, range_name, values, value_input_option=None):
        self.rows = [list(row) for row in values]

    def batch_clear(self, ranges):
        for cell_range in ranges:
            start = int(cell_range.split(":", 1)[0][1:])
            end = int(cell_range.split(":", 1)[1].split(":", 1)[0][1:])
            for row_index in range(start - 1, min(end, len(self.rows))):
                self.rows[row_index] = []


class FakeBook:
    def __init__(self, worksheets):
        self.worksheets_by_name = worksheets

    def worksheet(self, name):
        return self.worksheets_by_name[name]


def test_save_submission_queue_writes_pending_rows_to_both_queue_views():
    headers = ["MATCH_ID", "ESTADO", "MENSAJE", "LADO_ACCA", "PROCESADA_UTC"]
    book = FakeBook({
        "PARTIDAS_PENDIENTES": FakeWorksheet([headers]),
        "REGISTRO": FakeWorksheet([headers, [
            "LA2_100", "PENDIENTE", "Esperando archivo", "", ""
        ]]),
    })

    save_submission_queue(book, [
        {"MATCH_ID": "LA2_100", "ESTADO": "PENDIENTE",
         "MENSAJE": "Faltan 4 jugadores ACCA registrados (1/5)."},
        {"MATCH_ID": "LA2_200", "ESTADO": "PROCESADA",
         "MENSAJE": "", "LADO_ACCA": "AZUL", "PROCESADA_UTC": "2026-01-01T00:00:00Z"},
    ])

    pending = book.worksheet("PARTIDAS_PENDIENTES").rows
    registry = book.worksheet("REGISTRO").rows
    assert pending == [
        headers,
        ["LA2_100", "PENDIENTE", "Faltan 4 jugadores ACCA registrados (1/5).", "", ""],
    ]
    assert registry == [
        headers,
        ["LA2_100", "PENDIENTE", "Faltan 4 jugadores ACCA registrados (1/5).", "", ""],
        ["LA2_200", "PROCESADA", "", "AZUL", "2026-01-01T00:00:00Z"],
    ]


def test_save_submission_queue_preserves_manual_pending_rows_and_excludes_completed():
    headers = ["MATCH_ID", "ESTADO", "MENSAJE", "LADO_ACCA", "PROCESADA_UTC"]
    book = FakeBook({
        "PARTIDAS_PENDIENTES": FakeWorksheet([
            headers, ["LA2_300", "PENDIENTE", "Manual", "", ""]
        ]),
        "REGISTRO": FakeWorksheet([
            headers, ["LA2_300", "PENDIENTE", "Manual", "", ""],
            ["LA2_400", "PROCESADA", "", "ROJO", "2026-01-02T00:00:00Z"],
        ]),
    })

    save_submission_queue(book, [
        {"MATCH_ID": "LA2_300", "ESTADO": "PROCESADA",
         "MENSAJE": "", "LADO_ACCA": "AZUL", "PROCESADA_UTC": "2026-01-03T00:00:00Z"},
    ])

    assert book.worksheet("PARTIDAS_PENDIENTES").rows == [headers]
    assert book.worksheet("REGISTRO").rows == [
        headers,
        ["LA2_300", "PROCESADA", "", "AZUL", "2026-01-03T00:00:00Z"],
        ["LA2_400", "PROCESADA", "", "ROJO", "2026-01-02T00:00:00Z"],
    ]
