#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TypeScript 파일을 고친 직후 이번 편집이 쓴 줄의 oxlint 위반을 알려 줘요.

PostToolUse(Edit, Write) 훅이에요. 막지 않고 exit 2와 stderr로 되먹여요.
Edit는 new_string이 들어간 줄만 보고 Write는 파일 전체를 봐요. 편집하지 않은 줄의 위반은
작업을 마칠 때 `mise run check`가 잡아요.
"""
import json
import os
import re
import subprocess
import sys

MAX_LINES = 20
LOCATION = re.compile(r"^[^:]+:(\d+):")
OXLINT = os.path.join("node_modules", ".bin", "oxlint")


def package_dir(path):
    """path 위로 올라가며 oxlint를 내려받은 패키지 폴더를 찾아요. 없으면 None이에요."""
    folder = os.path.dirname(os.path.abspath(path))
    while not os.path.isfile(os.path.join(folder, OXLINT)):
        parent = os.path.dirname(folder)
        if parent == folder:
            return None
        folder = parent
    return folder


def violations(path, package):
    """oxlint가 path에서 찾은 위반을 한 줄씩 돌려줘요. 경로는 패키지 폴더 기준이에요."""
    done = subprocess.run(
        ["mise", "exec", "--", OXLINT, "--type-aware", "--deny-warnings", "--format", "unix",
         os.path.relpath(path, package)],
        cwd=package,
        capture_output=True,
        text=True,
        timeout=60,
    )
    return [line for line in done.stdout.splitlines() if LOCATION.match(line)]


def edited_lines(tool_name, tool_input, file_text):
    """이번 편집이 쓴 줄 번호 집합. Write는 파일 전체를 쓰니 None을 돌려줘요."""
    if tool_name != "Edit":
        return None
    new_text = tool_input.get("new_string") or ""
    lines = set()
    start = file_text.find(new_text) if new_text else -1
    while start != -1:
        first = file_text.count("\n", 0, start) + 1
        lines.update(range(first, first + new_text.count("\n") + 1))
        start = file_text.find(new_text, start + len(new_text))
    return lines


def in_lines(violation, lines):
    if lines is None:
        return True
    match = LOCATION.match(violation)
    return bool(match) and int(match.group(1)) in lines


def main():
    try:
        payload = json.load(sys.stdin)
        path = (payload.get("tool_input") or {}).get("file_path") or ""
        if not path.endswith((".ts", ".tsx")) or not os.path.isfile(path):
            return 0
        package = package_dir(path)
        if package is None:
            return 0
        with open(path, encoding="utf-8") as handle:
            lines = edited_lines(payload.get("tool_name"), payload.get("tool_input") or {}, handle.read())
        found = [v for v in violations(path, package) if in_lines(v, lines)]
    except Exception:
        return 0
    if not found:
        return 0
    shown = found[:MAX_LINES]
    rest = len(found) - len(shown)
    print(f"oxlint 위반 {len(found)}건. 고친 뒤에 다음으로 넘어가세요.", file=sys.stderr)
    print("\n".join(shown), file=sys.stderr)
    if rest > 0:
        print(f"나머지 {rest}건은 mise run check로 확인하세요.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
