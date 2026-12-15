from scripts.check_css_duplicates import (\n    find_duplicate_declarations,\n    find_duplicate_rules,\n    scan_css,\n)


def test_same_selector_repeated_in_one_context_is_reported():
    duplicates = find_duplicate_rules(
        {"styles.css": ".card { color: red; } .card { padding: 8px; }"}
    )

    assert len(duplicates) == 1
    assert duplicates[0]["selector"] == ".card"
    assert len(duplicates[0]["occurrences"]) == 2


def test_same_selector_in_multiple_files_is_reported_across_contexts():
    duplicates = find_duplicate_rules(
        {
            "layout.css": ".card { display: grid; }",
            "components.css": """
                @media (max-width: 700px) {
                    .card { display: block; }
                }
            """,
        }
    )

    assert len(duplicates) == 1
    assert duplicates[0]["context"] == "<defined in multiple files>"


def test_responsive_override_in_one_file_is_allowed():
    duplicates = find_duplicate_rules(
        {
            "styles.css": """
                .card { display: grid; }
                @media (max-width: 700px) {
                    .card { display: block; }
                }
            """
        }
    )

    assert duplicates == []


def test_nested_parent_rules_have_distinct_contexts():
    duplicates = find_duplicate_rules(
        {
            "styles.css": """
                .profile { .value { color: red; } }
                .match { .value { color: blue; } }
            """
        }
    )

    assert duplicates == []


def test_comments_and_braces_inside_strings_are_ignored():
    rules = scan_css(
        "styles.css",
        '''
        /* } .fake { */
        .tooltip::before { content: "}"; }
        .tooltip { color: red; }
        ''',
    )

    assert [rule.selector for rule in rules] == [".tooltip::before", ".tooltip"]


def test_unbalanced_css_is_rejected():
    try:
        scan_css("broken.css", ".card { color: red;")
    except ValueError as error:
        assert "unclosed CSS block" in str(error)
    else:
        raise AssertionError("Expected unbalanced CSS to raise ValueError")


def test_repeated_declaration_inside_one_rule_is_reported():
    rules = scan_css("styles.css", ".card { gap: 8px; gap: 8px; }")

    duplicates = find_duplicate_declarations(rules)

    assert len(duplicates) == 1
    assert duplicates[0]["property"] == "gap"


def test_standard_display_fallback_is_allowed():
    rules = scan_css("styles.css", ".card { display: block; display: grid; }")

    assert find_duplicate_declarations(rules) == []
