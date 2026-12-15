#!/usr/bin/env python3
"""Fail when a CSS selector is declared more than once in the same context.

Responsive overrides in different @media contexts are allowed. A selector may
have one base declaration and one declaration per breakpoint, but two rules
for the same selector in the same context must be merged into one block.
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
        if source[index] == chr(92):
            index += 2
        elif source[index] == quote:
            return index + 1
        else:
            index += 1
    return index


def scan_css(source_name: str, source: str) -> list[Rule]:
    """Return qualified CSS rules, retaining their full nesting context."""
    rules: list[Rule] = []
    stack: list[tuple[str, str]] = []
    index = 0

    while index < len(source):
        if source.startswith("/*", index):
            index = _skip_comment(source, index)
            continue

        char = source[index]
        if char in ("'", '"'):
            index = _skip_string(source, index)
            continue

        if char == "{":
            header_start = index - 1
            while header_start >= 0 and source[header_start] not in "{};":
                header_start -= 1
            header = source[header_start + 1 : index]
            normalized_at_rule = _normalize_header(header, at_rule=True)

            if normalized_at_rule.startswith("@"):
                stack.append(("at", normalized_at_rule))
            else:
                selector = _normalize_header(header)
                if selector:
                    context = " > ".join(value for _, value in stack) or "<root>"
                    line = source.count("\\n", 0, header_start + 1) + 1
                    rules.append(Rule(source_name, line, selector, context))
                    stack.append(("rule", selector))
            index += 1
            continue

        if char == "}":
            if not stack:
                raise ValueError(f"{source_name}: closing brace without an opening block")
            stack.pop()

        index += 1

    if stack:
        unclosed = " > ".join(value for _, value in stack)
        raise ValueError(f"{source_name}: unclosed CSS block: {unclosed}")

    return rules


def find_duplicate_rules(css_sources: dict[str, str]) -> list[dict[str, object]]:
    grouped: dict[tuple[str, str], list[Rule]] = defaultdict(list)
    for source_name, source in sorted(css_sources.items()):
        for rule in scan_css(source_name, source):
            grouped[(rule.context, rule.selector)].append(rule)

    duplicates = []
    for (context, selector), occurrences in sorted(grouped.items()):
        if len(occurrences) > 1:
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
        duplicates = find_duplicate_rules(css_sources)
        rule_count = sum(
            len(scan_css(name, content)) for name, content in css_sources.items()
        )
    except ValueError as error:
        print(f"CSS audit failed: {error}", file=sys.stderr)
        return 1

    if duplicates:
        print("Repeated CSS selectors in the same context:", file=sys.stderr)
        for duplicate in duplicates:
            print(
                f"  {duplicate['selector']} [{duplicate['context']}]",
                file=sys.stderr,
            )
            for rule in duplicate["occurrences"]:
                print(f"    - {rule.source}:{rule.line}", file=sys.stderr)
        return 1

    print(
        f"CSS duplicate check passed: {rule_count} rules across "
        f"{len(css_files)} files; no selector is repeated in the same context."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
