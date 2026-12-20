"""Exercise the selected Git bytes through a real loopback HTTP server."""

import subprocess
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch
from urllib.parse import urlsplit

from check_deployed_site import (
    ANCHORS,
    DEFAULT_SCOPE,
    PUBLIC_FILES,
    committed_files,
    read_public_file,
    verify,
)


class ReadbackTest(unittest.TestCase):
    def setUp(self) -> None:
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.assets = {
            path: path.encode()
            for path in (*PUBLIC_FILES, "pages/bod.html", "pages/sab.html")
        }
        for path, data in self.assets.items():
            target = self.root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
        subprocess.run(["git", "init", "--quiet", self.root], check=True)
        subprocess.run(["git", "-C", self.root, "add", "--all"], check=True)
        subprocess.run(
            [
                "git",
                "-C",
                self.root,
                "-c",
                "user.name=Fixture",
                "-c",
                "user.email=fixture@example.invalid",
                "commit",
                "--no-gpg-sign",
                "--quiet",
                "-m",
                "Reviewed site",
            ],
            check=True,
        )
        self.commit = subprocess.check_output(
            ["git", "-C", self.root, "rev-parse", "HEAD"], text=True
        ).strip()

    def readback(
        self, responses: dict[str, bytes], *, drift: bool = False, scope: str = DEFAULT_SCOPE
    ) -> dict:
        requests: dict[str, int] = {}

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                path = urlsplit(self.path).path.removeprefix("/") or ANCHORS[0]
                requests[path] = requests.get(path, 0) + 1
                body = responses.get(path)
                if body is None:
                    self.send_error(404)
                    return
                if drift and path == ANCHORS[0] and requests[path] > 1:
                    body = b"x" * len(body)
                self.send_response(200)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *_args: object) -> None:
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            receiver = Thread(target=server.serve_forever, daemon=True)
            receiver.start()
            try:
                with patch.dict(
                    "os.environ", {"NO_PROXY": "127.0.0.1", "no_proxy": "127.0.0.1"}
                ):
                    return verify(
                        self.root,
                        self.commit,
                        10,
                        origin=f"http://127.0.0.1:{server.server_port}",
                        scope=scope,
                    )
            finally:
                server.shutdown()
                receiver.join(timeout=5)

    def test_verified_receipt_uses_commit_not_checkout_files(self) -> None:
        (self.root / ANCHORS[0]).write_bytes(b"changed worktree")
        receipt = self.readback(self.assets)
        self.assertEqual(receipt["status"], "verified")
        self.assertEqual(receipt["commit"], self.commit)
        self.assertEqual(set(receipt["observed_sha256"]), set(PUBLIC_FILES))

    def test_reviewed_blob_identity_ignores_local_git_replacements(self) -> None:
        git = ["git", "-C", str(self.root)]
        path = ANCHORS[0]
        blob = subprocess.check_output(
            [*git, "rev-parse", f"{self.commit}:{path}"], text=True
        ).strip()
        substitute = subprocess.check_output(
            [*git, "hash-object", "-w", "--stdin"], input=b"local alternative"
        ).decode().strip()
        subprocess.run([*git, "replace", blob, substitute], check=True)
        self.assertEqual(
            subprocess.check_output([*git, "cat-file", "blob", blob]),
            b"local alternative",
        )
        self.assertEqual(committed_files(self.root, self.commit)[path], self.assets[path])

    def test_governance_checks_both_boards_without_simulations(self) -> None:
        paths = {*ANCHORS, "site.css", "pages/bod.html", "pages/sab.html"}
        receipt = self.readback({p: self.assets[p] for p in paths}, scope="governance")
        self.assertEqual(receipt["artifact_scope"], "governance")
        self.assertEqual(receipt["status"], "verified")
        self.assertEqual(set(receipt["observed_sha256"]), paths)

    def test_governance_rejects_swapped_and_missing_boards(self) -> None:
        responses = self.assets.copy()
        responses["pages/sab.html"] = responses.pop("pages/bod.html")
        receipt = self.readback(responses, scope="governance")
        self.assertEqual(receipt["status"], "unverified")
        self.assertEqual(
            {entry["path"]: entry["reason"] for entry in receipt["failures"]},
            {
                "pages/bod.html": "HTTP 404",
                "pages/sab.html": "Bytes differ from the reviewed commit",
            },
        )

    def test_reports_missing_simulation_and_anchor_change(self) -> None:
        responses = self.assets.copy()
        removed = "simulations/arcade.html"
        del responses[removed]
        receipt = self.readback(responses, drift=True)
        self.assertEqual(receipt["status"], "unverified")
        self.assertIn({"path": removed, "reason": "HTTP 404"}, receipt["failures"])
        self.assertIn(
            {"path": ANCHORS[0], "reason": "Bytes differ from the reviewed commit"},
            receipt["failures"],
        )

    def test_large_error_page_preserves_http_status(self) -> None:
        # Some curl builds enforce the size limit before handling --fail.
        result = subprocess.CompletedProcess([], 63, stdout=b"\n404")
        with patch("check_deployed_site.subprocess.run", return_value=result):
            with self.assertRaisesRegex(ValueError, "^HTTP 404$"):
                read_public_file("http://127.0.0.1", ANCHORS[0], self.commit, 10, 1)

    def test_rejects_oversized_successful_response(self) -> None:
        path = "simulations/cochlea.html"
        receipt = self.readback({**self.assets, path: self.assets[path] + b"extra"})
        self.assertEqual(receipt["status"], "unverified")
        self.assertNotIn(path, receipt["observed_sha256"])
        self.assertIn(
            {"path": path, "reason": "Response exceeds the committed size"},
            receipt["failures"],
        )

    def test_requires_an_exact_commit_and_enforces_shared_deadline(self) -> None:
        with self.assertRaisesRegex(ValueError, "exact 40-character"):
            committed_files(self.root, "HEAD")
        with patch("check_deployed_site.monotonic", side_effect=[0.0, 1.0]):
            receipt = verify(self.root, self.commit, 1)
        self.assertEqual(receipt["observed_sha256"], {})
        self.assertEqual(receipt["status"], "unverified")
        self.assertEqual(
            receipt["failures"][0]["reason"], "Shared network deadline exceeded"
        )


if __name__ == "__main__":
    unittest.main()
