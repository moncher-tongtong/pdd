#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""TypeScript 파일을 고친 직후, 이번 편집으로 새로 늘어난 주석 줄을 알려 줘요.

PostToolUse(Edit, Write) 훅이에요. 막지 않고 exit 2와 stderr로 되먹여요.
"""
import difflib
import json
import re
import subprocess
import sys

ALLOWED = [
    re.compile(r"^//\s*(given|when|then)\b", re.IGNORECASE),
    re.compile(r"^//\s*(TODO|FIXME)\b.*-\s*\S+,\s*\d{4}-\d{2}-\d{2}\s*$"),
    re.compile(r"^(//|/\*)\s*(oxlint-disable|prettier-ignore|@ts-expect-error)"),
]


def flagged_comment(line):
    """줄 앞에서 시작하는 주석이면 주석 문장을 돌려줘요. 그냥 두는 주석이나 코드 줄이면 None이에요."""
    stripped = line.strip()
    if not (stripped.startswith("//") or stripped.startswith("/*")) or is_allowed(stripped):
        return None
    return stripped


def is_allowed(comment):
    return any(pattern.search(comment) for pattern in ALLOWED)


def added_comments(old_text, new_text, offsets):
    """new_text에서 새로 늘어난 주석을 편집한 파일의 줄 번호와 함께 돌려줘요. offsets는 파일에 new_text를
    넣은 곳마다 그 앞에 있는 줄 수예요.

    old_text와 줄 단위로 비교해서 바뀐 덩어리마다 주석이 늘어난 만큼만 돌려줘요. 내용만 고친 주석은 늘어난
    것이 아니에요. 한 덩어리 안에서는 앞쪽 주석을 고친 주석으로, 늘어난 뒤쪽 주석을 새 주석으로 봐요.
    """
    old_lines = old_text.splitlines()
    new_lines = new_text.splitlines()
    added = []
    matcher = difflib.SequenceMatcher(a=old_lines, b=new_lines, autojunk=False)
    for tag, old_start, old_end, new_start, new_end in matcher.get_opcodes():
        if tag not in ("insert", "replace"):
            continue
        old_count = sum(1 for line in old_lines[old_start:old_end] if flagged_comment(line))
        new_block = [
            (index, flagged_comment(new_lines[index]))
            for index in range(new_start, new_end)
            if flagged_comment(new_lines[index])
        ]
        added.extend(new_block[old_count:])
    return [(offset + index + 1, comment) for offset in offsets for index, comment in added]


def edited_offsets(tool_input, original, file_text):
    """Edit가 new_string을 넣은 곳마다 그 앞에 있는 줄 수예요.

    편집 전 파일에서 old_string을 찾아 `replace_all`이면 찾은 곳을 모두, 아니면 첫 곳만 써요. 편집 전 파일이
    없으면 편집한 파일에서 new_string이 나오는 곳을 모두 써요.
    """
    old_text = tool_input.get("old_string") or ""
    new_text = tool_input.get("new_string") or ""
    if not original:
        return line_offsets(new_text, file_text)
    found = line_offsets(old_text, original)
    if not tool_input.get("replace_all"):
        found = found[:1]
    shift = new_text.count("\n") - old_text.count("\n")
    return [offset + count * shift for count, offset in enumerate(found)]


def line_offsets(text, file_text):
    """file_text에서 text가 나오는 곳마다 그 앞에 있는 줄 수예요."""
    offsets = []
    start = file_text.find(text) if text else -1
    while start != -1:
        offsets.append(file_text.count("\n", 0, start))
        start = file_text.find(text, start + len(text))
    return offsets


def head_version(path):
    done = subprocess.run(
        ["git", "show", "HEAD:./" + path.rsplit("/", 1)[-1]],
        cwd=path.rsplit("/", 1)[0] or ".",
        capture_output=True,
        text=True,
    )
    return done.stdout if done.returncode == 0 else ""


def main():
    try:
        payload = json.load(sys.stdin)
        tool = payload.get("tool_name")
        tool_input = payload.get("tool_input") or {}
        path = tool_input.get("file_path") or ""
        if not path.endswith((".ts", ".tsx")):
            return 0
        response = payload.get("tool_response")
        original = None
        if isinstance(response, dict) and "originalFile" in response:
            original = response["originalFile"] or ""
        if tool == "Edit":
            old_text = tool_input.get("old_string") or ""
            new_text = tool_input.get("new_string") or ""
            with open(path, encoding="utf-8") as handle:
                file_text = handle.read()
            offsets = edited_offsets(tool_input, original, file_text)
        elif tool == "Write":
            old_text = head_version(path) if original is None else original
            new_text = tool_input.get("content") or ""
            offsets = [0]
        else:
            return 0
        found = added_comments(old_text, new_text, offsets)
    except Exception:
        return 0
    if not found:
        return 0
    lines = ", ".join(f"{number}행" for number, _ in found)
    print(
        f"새 주석 {len(found)}줄({lines}). 임시방편을 설명하는 주석은 관례로 굳어요. "
        "지우고 원인을 고치거나, 이름으로 표현하세요. 바뀐 동작에 맞춰 기존 주석을 고친 것이면 그대로 둬요.",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
