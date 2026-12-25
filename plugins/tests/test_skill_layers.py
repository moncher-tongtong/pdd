"""플러그인의 스킬이 층을 지키는지 검사해요. 참조는 위에서 아래로만 가요.

진입(세션 시작 훅) → 작업 흐름 스킬 → 지식 스킬 → 그 스킬의 references
"""

import json
import re
import tempfile
import unittest
from pathlib import Path

PLUGIN = Path(__file__).resolve().parents[1] / "swift"

WORKFLOWS = {"add-feature", "change-code", "connect-remote"}
KNOWLEDGE = {"product-map", "scenario", "server", "slop", "structure", "swift", "swiftui", "testing"}

ENTRY_LAYER, WORKFLOW_LAYER, KNOWLEDGE_LAYER, REFERENCE_LAYER = range(4)
SKILL_LAYERS = {
    **dict.fromkeys(WORKFLOWS, WORKFLOW_LAYER),
    **dict.fromkeys(KNOWLEDGE, KNOWLEDGE_LAYER),
}

ENTRY_LIMIT = 250
SKILL_LIMIT = 3000

# Claude Code는 프로젝트 밖에 깔린 플러그인의 파일을 그냥 읽게 해 주지 않아요.
READ_REFERENCES = "allowed-tools: Read(/${CLAUDE_SKILL_DIR}/**)"

SKILL_CALL = re.compile(r"pdd-swift:([\w-]+)")
LINK = re.compile(r"\]\(([^)\s]+)\)")
HOOK_FILE = re.compile(r"\$\{CLAUDE_PLUGIN_ROOT\}/([\w./-]+)")


def violations(plugin):
    entry = plugin / "hooks/session-start.md"
    skills = {path.parent.name: path for path in plugin.glob("skills/*/SKILL.md")}
    found = []

    for name in sorted(skills.keys() ^ SKILL_LAYERS.keys()):
        found.append(f"{name}: 스킬 폴더와 층 목록이 달라요")

    texts = {entry: ENTRY_LAYER}
    for name in skills.keys() & SKILL_LAYERS.keys():
        texts[skills[name]] = SKILL_LAYERS[name]
        for reference in (skills[name].parent / "references").rglob("*.md"):
            texts[reference] = REFERENCE_LAYER

    called_by_workflows = set()
    for path, layer in texts.items():
        text = path.read_text(encoding="utf-8")
        where = path.relative_to(plugin)
        for name in SKILL_CALL.findall(text):
            if SKILL_LAYERS.get(name, ENTRY_LAYER) <= layer:
                found.append(f"{where}: 아래층에 없는 스킬 {name}을 불러요")
            elif layer == WORKFLOW_LAYER:
                called_by_workflows.add(name)
        for name in SKILL_LAYERS:
            if f"`{name}`" in text:
                found.append(f"{where}: {name}을 pdd-swift: 없이 불러요")
        limit = ENTRY_LIMIT if layer == ENTRY_LAYER else SKILL_LIMIT
        if layer != REFERENCE_LAYER and len(text) > limit:
            found.append(f"{where}: {len(text)}자예요. {limit}자를 넘으면 아래층으로 내려요")

    for name in sorted(KNOWLEDGE - called_by_workflows):
        found.append(f"{name}: 부르는 작업 흐름이 없어요")

    for name, skill in skills.items():
        found += skill_file_violations(name, skill)

    for hook_file in HOOK_FILE.findall((plugin / "hooks/hooks.json").read_text(encoding="utf-8")):
        if not (plugin / hook_file).is_file():
            found.append(f"hooks.json: {hook_file}이 없어요")

    return found


def skill_file_violations(name, skill):
    found = []
    text = skill.read_text(encoding="utf-8")
    frontmatter = text.split("---")[1].splitlines()
    references = {path.resolve() for path in skill.parent.glob("references/**/*") if path.is_file()}

    if f"name: {name}" not in frontmatter:
        found.append(f"{name}: 프런트매터의 name이 폴더 이름과 달라요")
    if references and READ_REFERENCES not in frontmatter:
        found.append(f"{name}: references를 읽을 권한이 없어요. `{READ_REFERENCES}`를 적어요")

    links = [link for link in LINK.findall(text) if not link.startswith("https://")]
    linked = {(skill.parent / link).resolve() for link in links}
    for path in sorted(linked - references):
        found.append(f"{name}: {path.name} 링크가 자기 references의 파일을 가리키지 않아요")
    for path in sorted(references - linked):
        found.append(f"{name}: references/{path.name}을 가리키는 링크가 SKILL.md에 없어요")

    for reference in references:
        for link in LINK.findall(reference.read_text(encoding="utf-8")):
            if not link.startswith("https://"):
                found.append(f"{name}: references/{reference.name}이 다른 파일 {link}을 가리켜요")
    return found


class SkillLayersTests(unittest.TestCase):
    def test_플러그인의_스킬은_층을_지켜요(self):
        self.assertEqual(violations(PLUGIN), [])


class ViolationsTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.plugin = Path(folder.name)
        self.write("hooks/session-start.md", "pdd-swift:add-feature")
        self.write("hooks/hooks.json", json.dumps({"hooks": {}}))
        for name in SKILL_LAYERS:
            self.write_skill(name)
        self.write_skill("add-feature", " ".join(f"pdd-swift:{name}" for name in KNOWLEDGE))

    def write(self, path, text):
        file = self.plugin / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")

    def write_skill(self, name, body="", frontmatter=READ_REFERENCES):
        self.write(f"skills/{name}/SKILL.md", f"---\nname: {name}\n{frontmatter}\n---\n{body}")

    def assert_only_violation(self, expected):
        found = violations(self.plugin)
        self.assertEqual(len(found), 1, found)
        self.assertIn(expected, found[0])

    def test_층을_지키면_위반이_없어요(self):
        self.write_skill("swift", "[목록](references/a.md) [글](https://example.com)")
        self.write("skills/swift/references/a.md", "글")
        self.assertEqual(violations(self.plugin), [])

    def test_지식_스킬은_작업_흐름을_부르지_못해요(self):
        self.write_skill("swift", "pdd-swift:change-code")
        self.assert_only_violation("change-code을 불러요")

    def test_같은_층의_스킬을_부르지_못해요(self):
        self.write_skill("swift", "pdd-swift:testing")
        self.assert_only_violation("testing을 불러요")

    def test_없는_스킬을_부르지_못해요(self):
        self.write_skill("change-code", "pdd-swift:refactor")
        self.assert_only_violation("refactor을 불러요")

    def test_references는_스킬을_부르지_못해요(self):
        self.write_skill("swift", "[목록](references/a.md)")
        self.write("skills/swift/references/a.md", "pdd-swift:testing")
        self.assert_only_violation("testing을 불러요")

    def test_스킬은_접두사를_붙여서만_불러요(self):
        self.write_skill("change-code", "`swiftui`")
        self.assert_only_violation("pdd-swift: 없이")

    def test_층에_올리지_않은_스킬을_잡아요(self):
        self.write_skill("networking")
        self.assert_only_violation("networking")

    def test_아무_작업_흐름도_부르지_않는_지식_스킬을_잡아요(self):
        called = " ".join(f"pdd-swift:{name}" for name in KNOWLEDGE - {"slop"})
        self.write_skill("add-feature", called)
        self.assert_only_violation("slop")

    def test_긴_스킬과_긴_진입_글을_잡아요(self):
        self.write_skill("swift", "가" * SKILL_LIMIT)
        self.assert_only_violation("skills/swift/SKILL.md")
        self.write_skill("swift")
        self.write("hooks/session-start.md", "가" * (ENTRY_LIMIT + 1))
        self.assert_only_violation("session-start.md")

    def test_끊긴_링크를_잡아요(self):
        self.write_skill("swift", "[목록](references/a.md)")
        self.assert_only_violation("a.md")

    def test_다른_스킬의_파일을_가리키지_못해요(self):
        self.write_skill("testing", "[가짜](references/fakes.md)")
        self.write("skills/testing/references/fakes.md", "글")
        self.write_skill("swift", "[가짜](../testing/references/fakes.md)")
        self.assert_only_violation("swift: fakes.md")

    def test_references끼리_가리키지_못해요(self):
        self.write_skill("swift", "[하나](references/a.md) [둘](references/b.md)")
        self.write("skills/swift/references/a.md", "[둘](b.md)")
        self.write("skills/swift/references/b.md", "글")
        self.assert_only_violation("references/a.md")

    def test_가리켜지지_않는_references를_잡아요(self):
        self.write("skills/swift/references/a.md", "글")
        self.assert_only_violation("references/a.md")

    def test_references를_읽을_권한이_없으면_잡아요(self):
        self.write_skill("swift", "[목록](references/a.md)", frontmatter="description: 글")
        self.write("skills/swift/references/a.md", "글")
        self.assert_only_violation("권한")

    def test_폴더와_다른_이름을_잡아요(self):
        self.write("skills/swift/SKILL.md", "---\nname: swiftui\n---\n")
        self.assert_only_violation("name")

    def test_훅이_없는_파일을_부르면_잡아요(self):
        self.write("hooks/hooks.json", '"${CLAUDE_PLUGIN_ROOT}/hooks/gone.sh"')
        self.assert_only_violation("gone.sh")


if __name__ == "__main__":
    unittest.main()
