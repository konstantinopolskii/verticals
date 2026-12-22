"""Which release the app updates to, and the Developer Builds tick in the Verticals menu.

Run with `python3 -m unittest tests.static.test_update_builds -v` on macOS.
The app's entry point is omitted only in the temporary test compilation. No network, database or board is used.
"""
from __future__ import annotations

import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(sys.platform == "darwin", "AppKit requires macOS")
class UpdateBuildsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.work = tempfile.TemporaryDirectory(prefix="verticals-builds-test-")
        cls.addClassCleanup(cls.work.cleanup)
        work = Path(cls.work.name)
        source = (ROOT / "desktop/macos/Verticals.swift").read_text()
        delegate, marker, _ = source.rpartition("\n@main enum Main")
        assert marker, "The desktop entry point was not found"
        (work / "Verticals.swift").write_text(delegate)
        program = work / "verticals-builds-check"
        sources = [work / "Verticals.swift", *(ROOT / "desktop/macos" / name for name in
                                               ("AppLinks.swift", "Updater.swift", "UpdateIndicator.swift",
                                                "QuickEntry.swift", "QuickEntryKeys.swift")),
                   ROOT / "tests/static/update_builds_check.swift"]
        build = subprocess.run([shutil.which("swiftc") or "swiftc", "-parse-as-library", "-target",
                                "arm64-apple-macos13.0", "-module-cache-path", str(work / "modules"),
                                "-o", str(program), *(str(p) for p in sources)],
                               capture_output=True, text=True, timeout=180)
        assert build.returncode == 0, build.stderr[-5000:]
        # An inert address: the check a click starts reaches nothing.
        run = subprocess.run([str(program), "-ReleasesAPI", "http://127.0.0.1:9/"],
                             capture_output=True, text=True, timeout=45)
        assert run.returncode == 0, run.stderr[-3000:]
        cls.observed = json.loads(run.stdout)

    def test_the_latest_release_alone_is_taken_as_it_is(self):
        self.assertEqual(self.observed["one"], "0.7.1")

    def test_among_all_releases_the_highest_version_wins(self):
        self.assertEqual(self.observed["devAfterRelease"], "0.7.1.10")
        self.assertEqual(self.observed["releaseAfterDev"], "0.7.2")
        self.assertEqual(self.observed["none"], "")

    def test_developer_builds_is_off_until_clicked_and_the_click_is_kept(self):
        self.assertFalse(self.observed["tickedAtFirst"])
        self.assertTrue(self.observed["tickedAfterClick"])
        self.assertTrue(self.observed["saved"])
        self.assertFalse(self.observed["tickedAfterSecondClick"])

    def test_a_download_made_under_the_other_choice_is_dropped(self):
        self.assertFalse(self.observed["downloadKept"])


if __name__ == "__main__":
    unittest.main()
