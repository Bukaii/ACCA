#!/usr/bin/env python3
"""Enforce one stylesheet owner and one rule per selector/context.

Responsive overrides in different @media contexts are allowed, but all rules
for a selector must remain in the same stylesheet. Repeated rules in one
context and repeated declarations in one rule must be consolidated.
"""

from __future__ import annotations

import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable


ROOT = Path(__file__).resolve().parents[1]
CSS_ROOT = ROOT / "web"


@dataclass(frozen=True)
class Rule:
    source: str
    line: int
    selector: str
    context: str
    body: str


def _normalize_header(value: str, *, at_rule: bool = False) -> str:
    value = re.sub(r"/\*[\s\S]*?\*/", " ", value)
    value = " ".join(value.split())
    if at_rule and value.startswith("@media"):
        value = re.sub(r"\s*([():,])\s*", r"\1", value)
    elif not at_rule:
        value = re.sub(r"\s*,\s*", ",", value)
        value = re.sub(r"\s*([>+~])\s*", r"\1", value)
    return value


def _skip_comment(source: str, index: int) -> int:
    end = source.find("*/", index + 2)
    return len(source) if end < 0 else end + 2


def _skip_string(source: str, index: int) -> int:
    quote = source[index]
    index += 1
    while index < len(source):
        if source[index] == "\\":
            index += 2
        elif source[index] == quote:
            return index + 1
        else:
            index += 1
    return index


def scan_css(source_name: str, source: str) -> list[Rule]:
    """Return qualified CSS rules, retaining their full nesting context."""
    rules: list[Rule] = []
    stack: list[tuple[str, str, int | None, int | None]] = []
    segment_start = 0
    index = 0

    while index < len(source):
        if source.startswith("/*", index):
            index = _skip_comment(source, index)
            continue

        char = source[index]
        if char in ("'", '"'):
            index = _skip_string(source, index)
            continue

        if char == ";":
            segment_start = index + 1
        elif char == "{":
            header = source[segment_start:index]
            normalized_at_rule = _normalize_header(header, at_rule=True)

            if normalized_at_rule.startswith("@"):
                stack.append(("at", normalized_at_rule, None, None))
            else:
                selector = _normalize_header(header)
                if selector:
                    context = " > ".join(value for _, value, _, _ in stack) or "<root>"
                    line = source.count("\n", 0, segment_start) + 1
                    rule_index = len(rules)
                    rules.append(Rule(source_name, line, selector, context, ""))
                    stack.append(("rule", selector, rule_index, index + 1))

            segment_start = index + 1
        elif char == "}":
            if not stack:
                raise ValueError(f"{source_name}: closing brace without an opening block")
            kind, _, rule_index, body_start = stack.pop()
            if kind == "rule" and rule_index is not None and body_start is not None:
                rule = rules[rule_index]
                rules[rule_index] = Rule(
                    rule.source,
                    rule.line,
                    rule.selector,
                    rule.context,
                    source[body_start:index],
                )
            segment_start = index + 1

        index += 1

    if stack:
        unclosed = " > ".join(value for _, value, _, _ in stack)
        raise ValueError(f"{source_name}: unclosed CSS block: {unclosed}")

    return rules


def _declarations(body: str) -> list[tuple[str, str]]:
    # Nested CSS rules have their own declaration scope.
    if "{" in body:
        return []

    segments: list[str] = []
    start = 0
    index = 0
    while index < len(body):
        if body.startswith("/*", index):
            index = _skip_comment(body, index)
            continue
        if body[index] in ("'", '"'):
            index = _skip_string(body, index)
            continue
        if body[index] == ";":
            segments.append(body[start:index])
            start = index + 1
        index += 1
    if start < len(body):
        segments.append(body[start:])

    declarations = []
    for segment in segments:
        segment = re.sub(r"/\*[\s\S]*?\*/", " ", segment).strip()
        if ":" not in segment:
            continue
        property_name, value = segment.split(":", 1)
        property_name = property_name.strip().lower()
        if not re.fullmatch(r"(?:--)?[a-z][\w-]*", property_name):
            continue
        declarations.append((property_name, " ".join(value.strip().split())))
    return declarations


def find_duplicate_declarations(rules: Iterable[Rule]) -> list[dict[str, object]]:
    duplicates = []
    for rule in rules:
        grouped: dict[str, list[str]] = defaultdict(list)
        for property_name, value in _declarations(rule.body):
            grouped[property_name].append(value)

        for property_name, values in sorted(grouped.items()):
            if len(values) < 2:
                continue
            is_display_fallback = (
                property_name == "display"
                and len(values) == 2
                and values[0] == "block"
                and values[1] in {"flex", "grid", "inline-flex", "inline-grid"}
            )
            if not is_display_fallback:
                duplicates.append(
                    {
                        "source": rule.source,
                        "line": rule.line,
                        "selector": rule.selector,
                        "property": property_name,
                        "values": values,
                    }
                )
    return duplicates


def find_duplicate_rules(css_sources: dict[str, str]) -> list[dict[str, object]]:
    rules = [
        rule
        for source_name, source in sorted(css_sources.items())
        for rule in scan_css(source_name, source)
    ]

    by_selector: dict[str, list[Rule]] = defaultdict(list)
    by_context: dict[tuple[str, str], list[Rule]] = defaultdict(list)
    for rule in rules:
        by_selector[rule.selector].append(rule)
        by_context[(rule.context, rule.selector)].append(rule)

    duplicates: list[dict[str, object]] = []
    for selector, occurrences in sorted(by_selector.items()):
        files = {rule.source for rule in occurrences}
        if len(files) > 1:
            duplicates.append(
                {
                    "selector": selector,
                    "context": "<defined in multiple files>",
                    "occurrences": occurrences,
                }
            )

    for (context, selector), occurrences in sorted(by_context.items()):
        if len(occurrences) > 1 and len({rule.source for rule in occurrences}) == 1:
            duplicates.append(
                {
                    "selector": selector,
                    "context": context,
                    "occurrences": occurrences,
                }
            )

    return duplicates


def main() -> int:
    css_files = sorted(CSS_ROOT.rglob("*.css"))
    if not css_files:
        print(f"No CSS files found under {CSS_ROOT.relative_to(ROOT)}.")
        return 0

    css_sources = {
        path.relative_to(ROOT).as_posix(): path.read_text(encoding="utf-8")
        for path in css_files
    }
    try:
        rules = [
            rule
            for name, content in css_sources.items()
            for rule in scan_css(name, content)
        ]
        duplicates = find_duplicate_rules(css_sources)
        declaration_duplicates = find_duplicate_declarations(rules)
    except ValueError as error:
        print(f"CSS audit failed: {error}", file=sys.stderr)
        return 1

    if duplicates or declaration_duplicates:
        print("Repeated CSS selectors or declarations:", file=sys.stderr)
        for duplicate in duplicates:
            print(
                f"  {duplicate['selector']} [{duplicate['context']}]",
                file=sys.stderr,
            )
            for rule in duplicate["occurrences"]:
                print(f"    - {rule.source}:{rule.line}", file=sys.stderr)
        for duplicate in declaration_duplicates:
            print(
                f"  {duplicate['source']}:{duplicate['line']} "
                f"{duplicate['selector']} repeats {duplicate['property']}: "
                f"{duplicate['values']}",
                file=sys.stderr,
            )
        return 1

    print(
        f"CSS duplicate check passed: {len(rules)} rules across "
        f"{len(css_files)} files; selectors have one stylesheet owner, "
        "no repeated selector/context blocks, and no repeated declarations "
        "except the standard display:block fallback."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
