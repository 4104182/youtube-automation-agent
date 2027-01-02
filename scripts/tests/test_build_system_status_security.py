import importlib.util
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "reports" / "build_system_status.py"


def _load_module():
    if "docx" not in sys.modules:
        docx_mod = types.ModuleType("docx")
        docx_mod.Document = object
        for sub in ("enum.table", "enum.text", "oxml", "oxml.ns", "shared"):
            m = types.ModuleType(f"docx.{sub}")
            for name in (
                "WD_TABLE_ALIGNMENT", "WD_CELL_VERTICAL_ALIGNMENT",
                "WD_ALIGN_PARAGRAPH", "OxmlElement", "qn",
                "Inches", "Pt", "RGBColor",
            ):
                setattr(m, name, object)
            sys.modules[f"docx.{sub}"] = m
        sys.modules["docx"] = docx_mod
    spec = importlib.util.spec_from_file_location("build_system_status", MODULE_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class BuildSystemStatusSecurityTests(unittest.TestCase):
    def test_helpers_exist_and_block_symlinks_oversize_and_traversal(self):
        mod = _load_module()
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            real = root / "report.json"
            real.write_text('{"pages": []}', encoding="utf-8")
            link = root / "link.json"
            os.symlink(real, link)
            big = root / "big.json"
            big.write_bytes(b"a" * (1024 * 1024 + 10))

            self.assertEqual(mod._read_regular_nofollow(real), '{"pages": []}')
            with self.assertRaises(OSError):
                mod._read_regular_nofollow(link)
            with self.assertRaises(ValueError):
                mod._read_regular_nofollow(big)

            inside = root / "img.png"
            inside.write_bytes(b"png")
            self.assertEqual(mod._resolve_image_within_root(root, "img.png"), inside.resolve())
            with self.assertRaises(ValueError):
                mod._resolve_image_within_root(root, "../outside.png")
            with self.assertRaises(ValueError):
                mod._resolve_image_within_root(root, str(inside))


if __name__ == "__main__":
    unittest.main()
