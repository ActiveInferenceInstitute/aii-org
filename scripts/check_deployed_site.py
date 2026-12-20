"""Verify selected static files from a reviewed Git commit at the public site."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from time import monotonic

ORIGIN = "https://activeinference.org"
ANCHORS = ("index.html", "site-components.js")
DEFAULT_SCOPE = "site-shell-and-simulations"
PUBLIC_FILES = (
    *ANCHORS,
    "site.css",
    "pages/simulations.html",
    "simulations/Apple-Frog.html",
    "simulations/arcade.html",
    "simulations/active_inference_network_v2.html",
    "simulations/ant_colony.html",
    "simulations/fep_tutorial.html",
    "simulations/tree_with_quiz.html",
    "simulations/t_maze_fep.html",
    "simulations/t_maze_crr.html",
    "simulations/cochlea.html",
)
SCOPES = {
    DEFAULT_SCOPE: PUBLIC_FILES,
    "governance": (*ANCHORS, "site.css", "pages/sab.html", "pages/bod.html"),
}


def git(root: Path, *args: str) -> bytes:
    return subprocess.check_output(
        ["git", "--no-replace-objects", "-C", str(root), *args],
        env={**os.environ, "GIT_NO_LAZY_FETCH": "1", "GIT_TERMINAL_PROMPT": "0"},
        stdin=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=15,
    )


def committed_files(
    root: Path, commit: str, scope: str = DEFAULT_SCOPE
) -> dict[str, bytes]:
    if scope not in SCOPES:
        raise ValueError(f"Unknown publication scope {scope}")
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Select an exact 40-character Git commit")
    if git(root, "cat-file", "-t", commit).strip() != b"commit":
        raise ValueError("The selected Git object must be a commit")
    # Bind all selected paths to one tree inventory before reading any payload.
    inventory = git(root, "ls-tree", "--full-tree", "-z", commit, "--", *SCOPES[scope])
    blobs = {}
    for row in inventory.split(b"\0"):
        if row:
            metadata, name = row.split(b"\t", 1)
            mode, kind, blob = metadata.decode("ascii").split()
            if mode in {"100644", "100755"} and kind == "blob":
                blobs[name.decode("utf-8")] = blob
    result = {}
    for path in SCOPES[scope]:
        if path not in blobs:
            raise ValueError(
                f"The selected commit lacks the tracked static file {path}"
            )
        result[path] = git(root, "cat-file", "blob", blobs[path])
    return result


def read_public_file(
    origin: str, path: str, commit: str, size: int, budget: float
) -> bytes:
    url_path = "" if path == ANCHORS[0] else path
    result = subprocess.run(
        [
            "curl",
            "--disable",
            "--silent",
            "--globoff",
            "--fail",
            "--proto",
            "=http,https",
            "--max-time",
            str(budget),
            "--max-filesize",
            str(size),
            "--header",
            "Cache-Control: no-cache",
            "--header",
            "Accept-Encoding: identity",
            "--write-out",
            "\n%{http_code}",
            "--url",
            f"{origin}/{url_path}?release={commit}",
        ],
        capture_output=True,
        stdin=subprocess.DEVNULL,
        check=False,
        timeout=budget,
    )
    body, _, status = result.stdout.rpartition(b"\n")
    # An HTTP error page can exceed the size of the missing asset.
    if re.fullmatch(rb"[1-5][0-9]{2}", status) and status != b"200":
        raise ValueError(f"HTTP {status.decode('ascii')}")
    if result.returncode == 63:
        raise ValueError("Response exceeds the committed size")
    if result.returncode or status != b"200":
        raise ValueError("Could not complete an HTTP 200 response")
    return body


def verify(
    root: Path,
    commit: str,
    timeout: float,
    *,
    origin: str = ORIGIN,
    scope: str = DEFAULT_SCOPE,
) -> dict:
    expected = committed_files(root, commit, scope)
    deadline = monotonic() + timeout
    observed = {}
    failures = []
    for path in (*expected, *ANCHORS):
        remaining = deadline - monotonic()
        if remaining <= 0:
            failures.append(
                {"path": path, "reason": "Shared network deadline exceeded"}
            )
            break
        try:
            body = read_public_file(
                origin, path, commit, len(expected[path]), min(remaining, 15)
            )
            observed[path] = hashlib.sha256(body).hexdigest()
            if body != expected[path]:
                raise ValueError("Bytes differ from the reviewed commit")
        except subprocess.TimeoutExpired:
            failures.append({"path": path, "reason": "Network read timed out"})
        except (ValueError, OSError) as error:
            failures.append({"path": path, "reason": str(error)})

    return {
        "schema": "aii-org.public-readback/v1",
        "status": "unverified" if failures else "verified",
        "commit": commit,
        "origin": origin,
        "transport": "configured",
        "artifact_scope": scope,
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "expected": {
            path: {"size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            for path, data in expected.items()
        },
        "observed_sha256": observed,
        "failures": failures,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--commit", required=True, help="Full Git SHA of the reviewed site"
    )
    parser.add_argument(
        "--timeout", type=int, default=90, help="Shared network deadline in seconds"
    )
    parser.add_argument(
        "--scope",
        choices=SCOPES,
        default=DEFAULT_SCOPE,
        help="Compare the site shell with representative simulations or both Board pages",
    )
    args = parser.parse_args()
    if not 1 <= args.timeout <= 180:
        parser.error("--timeout must be between 1 and 180 seconds")
    try:
        receipt = verify(
            Path(__file__).resolve().parents[1], args.commit, args.timeout, scope=args.scope
        )
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        parser.exit(2, f"Cannot bind the reviewed site: {error}\n")
    print(json.dumps(receipt, indent=2))
    return int(receipt["status"] != "verified")


if __name__ == "__main__":
    raise SystemExit(main())
