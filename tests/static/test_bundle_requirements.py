"""The app's build installs from `desktop/macos/requirements.txt` (`desktop/macos/bundle.py`). A dependency changed in
`pyproject.toml` and not written there again would ship in its old version."""

from __future__ import annotations

import re
import tomllib

from tests.static.conftest import REPO_ROOT


def _name(spec: str) -> str:
    return re.sub(r"[-_.]+", "-", re.split(r"[\[=<>!~; ]", spec, maxsplit=1)[0]).lower()


def test_the_build_installs_the_versions_pyproject_names() -> None:
    declared = tomllib.loads((REPO_ROOT / "pyproject.toml").read_text())["project"]["dependencies"]
    lines = (REPO_ROOT / "desktop/macos/requirements.txt").read_text().splitlines()
    pinned = {_name(m[1]): m[2] for line in lines if (m := re.match(r"([A-Za-z0-9_.-]+)==(\S+)", line))}
    for spec in declared:
        assert "==" in spec, f"{spec} names no exact version"
        assert pinned.get(_name(spec)) == spec.split("==", 1)[1].strip(), f"{spec} is not what requirements.txt installs"
    assert all("--hash=sha256:" in line for line in lines if line.startswith("    ")), "a package has no hash"
