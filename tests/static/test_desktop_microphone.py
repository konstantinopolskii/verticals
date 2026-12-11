"""The Mac app gives the microphone to the board's own page only, for a call that leaves voice comments
(docs/design/comments-kit.md): the decision in `desktop/macos/Verticals.swift` is compiled on its own and asked about
the app's page, another port, another host, another scheme and the camera; and the app says why it asks."""

from __future__ import annotations

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

CHECK = """
import Foundation
import WebKit

// DECISION

@main enum MicrophoneCheck {
    static func main() {
        let ui = URL(string: "http://127.0.0.1:8288/")!
        let cases: [(String, String, Int, WKMediaCaptureType, WKPermissionDecision)] = [
            ("http", "127.0.0.1", 8288, .microphone, .grant),
            ("http", "127.0.0.1", 8288, .camera, .deny),
            ("http", "127.0.0.1", 8288, .cameraAndMicrophone, .deny),
            ("http", "127.0.0.1", 8299, .microphone, .deny),
            ("http", "localhost", 8288, .microphone, .deny),
            ("https", "127.0.0.1", 8288, .microphone, .deny),
            ("http", "example.com", 80, .microphone, .deny),
        ]
        var wrong = 0
        for (scheme, host, port, type, expected) in cases {
            let got = mediaDecision(scheme: scheme, host: host, port: port, type: type, ui: ui)
            if got != expected {
                print("wrong: \\(scheme)://\\(host):\\(port) \\(type.rawValue) -> \\(got.rawValue)")
                wrong += 1
            }
        }
        print(wrong == 0 ? "ok" : "failed")
        exit(wrong == 0 ? 0 : 1)
    }
}
"""


@unittest.skipUnless(sys.platform == "darwin", "WebKit requires macOS")
class DesktopMicrophoneTests(unittest.TestCase):
    def test_only_the_boards_own_page_gets_the_microphone(self) -> None:
        source = (ROOT / "desktop/macos/Verticals.swift").read_text()
        start = source.index("// MEDIA_DECISION")
        end = source.index("// END_MEDIA_DECISION")
        with tempfile.TemporaryDirectory(prefix="vertical-microphone-") as directory:
            work = Path(directory)
            swift = work / "check.swift"
            swift.write_text(CHECK.replace("// DECISION", source[start:end]))
            program = work / "check"
            build = subprocess.run(["swiftc", "-parse-as-library", "-target", "arm64-apple-macos13.0",
                                    "-module-cache-path", str(work / "modules"), "-o", str(program), str(swift)],
                                   capture_output=True, text=True, timeout=180)
            self.assertEqual(build.returncode, 0, build.stderr)
            run = subprocess.run([str(program)], capture_output=True, text=True, timeout=60)
            self.assertEqual(run.stdout.strip(), "ok", run.stdout + run.stderr)

    def test_the_app_says_why_it_asks(self) -> None:
        plist = (ROOT / "desktop/macos/bundle.py").read_text()
        self.assertIn("<key>NSMicrophoneUsageDescription</key>", plist)
