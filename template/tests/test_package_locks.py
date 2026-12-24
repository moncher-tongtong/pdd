"""npm 패키지를 어디서나 받을 수 있는지 봐요. npm은 잠금 파일을 만든 컴퓨터의 레지스트리 주소를 적어요."""

import json
import unittest
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[2]
PACKAGES = ["admin", "node", "template/swift/Server"]


class PackageLockTests(unittest.TestCase):
    def test_패키지는_모두_공개_레지스트리에서_받아요(self):
        for package in PACKAGES:
            lock = json.loads((REPOSITORY / package / "package-lock.json").read_text(encoding="utf-8"))
            elsewhere = [
                path
                for path, dependency in lock["packages"].items()
                if path and not dependency["resolved"].startswith("https://registry.npmjs.org/")
            ]
            with self.subTest(package):
                self.assertEqual(elsewhere, [])


if __name__ == "__main__":
    unittest.main()
