#!/usr/bin/env python3
"""`xcodebuild`와 `xcrun simctl`을 직접 부르는 명령을 막고 앱의 mise 태스크로 안내해요.

PreToolUse(Bash) 훅이에요. 글자로만 들어 있는 경우(`grep xcodebuild`)는 막지 않아요.
Xcode에 든 Python 3.9에서도 돌아야 해요.
"""
import json
import os
import re
import shlex
import sys

HEREDOC = re.compile(r"<<-?\s*(['\"]?)(\w+)\1(.*?)\n.*?^\s*\2$", re.DOTALL | re.MULTILINE)
ASSIGNMENT = re.compile(r"\w+=")
SHELLS = {"bash", "sh", "zsh"}
WRAPPERS = {"!", "{", "command", "do", "else", "env", "exec", "if", "nohup", "then", "time", "until", "while", "xargs"}


def simple_commands(command):
    """셸이 따로 실행하는 명령마다 단어의 목록을 돌려줘요."""
    lexer = shlex.shlex(HEREDOC.sub(r"\3", command), posix=True, punctuation_chars=";&|()\n")
    lexer.whitespace = " \t"
    lexer.whitespace_split = True
    lexer.commenters = ""
    commands = [[]]
    for word in lexer:
        if word.strip(";&|()\n"):
            commands[-1].append(word)
        else:
            commands.append([])
    return commands


def runs_xcode(command):
    try:
        return any(starts_xcode(words) for words in simple_commands(command))
    except ValueError:
        return False


def starts_xcode(words):
    while words and (words[0] in WRAPPERS or words[0].startswith("-") or ASSIGNMENT.match(words[0])):
        words = words[1:]
    if not words:
        return False
    name, rest = os.path.basename(words[0]), words[1:]
    if name == "mise" and "--" in rest:
        return starts_xcode(rest[rest.index("--") + 1:])
    if name == "xcrun":
        return any(word in ("simctl", "xcodebuild") for word in rest[:3])
    if name in SHELLS and "-c" in rest[:-1]:
        return runs_xcode(rest[rest.index("-c") + 1])
    return name == "xcodebuild"


def main():
    try:
        command = json.load(sys.stdin)["tool_input"]["command"]
        is_app = os.path.isfile(os.path.join(os.environ["CLAUDE_PROJECT_DIR"], "product", "map.json"))
    except (KeyError, ValueError):
        return 0
    if not is_app or not runs_xcode(command):
        return 0
    print(
        "xcodebuild와 simctl은 직접 부르지 않고 mise 태스크로 돌려요. 빌드는 `mise run build`, 테스트는 "
        "`mise run test`, 일부 테스트는 `mise run test --only <타깃>/<스위트>`, `QA` 폴더가 있으면 시뮬레이터에서 앱을 눌러 보는 일은 `mise run qa`예요. 다른 태스크는 `mise tasks`로 봐요.",
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
