"""Isolated release checks. Never write to the checked-out game atlas."""
import hashlib
import json
import runpy
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path("art-source/ashen-labyrinth/suit-paintings")
RUNTIME = Path("assets/resources/art/suit-paintings")
TOOL = Path("tools/author-suit-paintings.py")


class PaintingRelease(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for folder in (SOURCE, RUNTIME):
            shutil.copytree(ROOT / folder, self.root / folder)
        atlas = Path('assets/config/catalogs/card-atlases.json')
        (self.root / atlas).parent.mkdir(parents=True)
        shutil.copy2(ROOT / atlas, self.root / atlas)
        (self.root / TOOL).parent.mkdir()
        shutil.copy2(ROOT / TOOL, self.root / TOOL)

    def snapshot(self):
        return {f.name: hashlib.sha256(f.read_bytes()).hexdigest()
                for f in (self.root / RUNTIME).glob("*") if f.is_file()}

    def bake(self, *sheets):
        return subprocess.run([sys.executable, str(self.root / TOOL), *sheets],
                              cwd=self.root, text=True, capture_output=True)

    def painting(self, code):
        manifest = json.loads((self.root / SOURCE / "approved.json").read_text(encoding="utf-8"))
        return self.root / SOURCE / manifest[code]["file"]

    def test_missing_source_aborts_before_earlier_sheet_writes(self):
        source = self.painting("56")
        source.rename(self.root / "missing.png")
        (self.root / RUNTIME / "foundation.png").write_bytes(b"untouched")
        before = self.snapshot()
        result = self.bake()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(source.name, result.stderr)
        self.assertEqual(before, self.snapshot())

    def test_changed_and_unapproved_sources(self):
        before = self.snapshot()
        self.painting("B1").write_bytes(b"changed")
        self.assertIn("changed", self.bake("foundation").stderr)
        (self.root / SOURCE / "未批准测试稿.png").write_bytes(b"unapproved")
        self.assertIn("Unapproved", self.bake().stderr)
        self.assertEqual(before, self.snapshot())

    def test_interrupted_png_write_keeps_runtime_files_intact(self):
        baker = runpy.run_path(str(self.root / TOOL))
        approved = baker["approved_sources"]()
        before = self.snapshot()

        def interrupted(_image, filename, *args, **kwargs):
            Path(filename).write_bytes(b'incomplete png')
            raise OSError('interrupted encode')

        with patch('PIL.Image.Image.save', interrupted):
            with self.assertRaisesRegex(OSError, 'interrupted encode'):
                baker['bake_sheet']('alchemy', approved)
        self.assertEqual(before, self.snapshot())

    def test_rebake_is_repeatable(self):
        for _ in range(2):
            result = self.bake()
            self.assertEqual(result.returncode, 0, result.stderr)
            current = self.snapshot()
            if _ == 0:
                first = current
            else:
                self.assertEqual(first, current)
        for name in first:
            if not name.endswith(".png"):
                continue
            self.assertEqual((ROOT / RUNTIME / name).read_bytes(), (self.root / RUNTIME / name).read_bytes())


if __name__ == "__main__":
    unittest.main()
