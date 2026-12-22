# -*- coding: utf-8 -*-
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from lint_edited_typescript import OXLINT, package_dir  # noqa: E402


class PackageDirTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = os.path.realpath(folder.name)

    def write(self, *parts):
        path = os.path.join(self.root, *parts)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, "w", encoding="utf-8").close()
        return path

    def test_oxlint를_내려받은_가장_가까운_폴더를_찾아요(self):
        self.write("server", OXLINT)
        source = self.write("server", "src", "features", "a.ts")
        self.assertEqual(package_dir(source), os.path.join(self.root, "server"))

    def test_oxlint를_내려받은_곳이_없으면_None이에요(self):
        self.assertIsNone(package_dir(self.write("src", "a.ts")))


if __name__ == "__main__":
    unittest.main()
