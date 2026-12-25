"""Regression tests for pinned symposium thumbnail provenance."""

import hashlib
import importlib.util
import io
import json
import os
import random
import tempfile
import unittest
from unittest import mock

from PIL import Image

_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "symposium", "build.py")
_spec = importlib.util.spec_from_file_location("symposium_build", _SCRIPT)
build = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(build)

VIDEO = "abcdefghijk"
YEAR = 2026
URL = f"https://i.ytimg.com/vi/{VIDEO}/maxresdefault.jpg"


def _image_bytes(size=(640, 480), seed=0):
    buffer = io.BytesIO()
    pixels = random.Random(seed).randbytes(size[0] * size[1] * 3)
    Image.frombytes("RGB", size, pixels).save(buffer, "PNG")
    return buffer.getvalue()


class _Response:
    def __init__(self, data):
        self._data = data

    def read(self, size=-1):
        return self._data if size < 0 else self._data[:size]

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class ThumbnailProvenanceTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.out = os.path.join(self.temp.name, "assets")
        self.old_out = build.OUT
        build.OUT = self.out
        self.source = _image_bytes()
        self.manifest = self._manifest(self.source)

    def tearDown(self):
        build.OUT = self.old_out
        self.temp.cleanup()

    def _manifest(self, source, *, source_digest=None, source_dims=(640, 480), url=URL):
        with Image.open(io.BytesIO(source)) as image:
            small = build.render_thumbnail(image, 480)
            large = build.render_thumbnail(image, 1280)
        return {
            f"{YEAR}/{VIDEO}": {
                "source_url": url,
                "source_sha256": source_digest or hashlib.sha256(source).hexdigest(),
                "source_dimensions": list(source_dims),
                "outputs": {
                    f"{VIDEO}.webp": {
                        "sha256": hashlib.sha256(small).hexdigest(),
                        "width": 480,
                        "height": 270,
                    },
                    f"{VIDEO}-lg.webp": {
                        "sha256": hashlib.sha256(large).hexdigest(),
                        "width": 1280,
                        "height": 720,
                    },
                },
            }
        }

    def _path(self, name):
        return os.path.join(self.out, str(YEAR), name)

    def test_verified_source_writes_assets(self):
        with mock.patch.object(build.urllib.request, "urlopen", return_value=_Response(self.source)):
            build.thumb(VIDEO, YEAR, large=True, manifest=self.manifest)
        for name in (f"{VIDEO}.webp", f"{VIDEO}-lg.webp"):
            path = self._path(name)
            self.assertTrue(os.path.exists(path))
            with open(path, "rb") as handle:
                self.assertEqual(
                    hashlib.sha256(handle.read()).hexdigest(),
                    self.manifest[f"{YEAR}/{VIDEO}"]["outputs"][name]["sha256"],
                )

    def test_source_digest_mismatch_writes_nothing(self):
        source = _image_bytes(seed=1)
        with mock.patch.object(build.urllib.request, "urlopen", return_value=_Response(source)):
            with self.assertRaisesRegex(build.ThumbnailError, "sha256 mismatch"):
                build.thumb(VIDEO, YEAR, manifest=self.manifest)
        self.assertFalse(os.path.exists(self._path(f"{VIDEO}.webp")))

    def test_source_dimension_mismatch_writes_nothing(self):
        with mock.patch.object(build.urllib.request, "urlopen", return_value=_Response(self.source)):
            manifest = self._manifest(self.source, source_dims=(1280, 720))
            with self.assertRaisesRegex(build.ThumbnailError, "dimension mismatch"):
                build.thumb(VIDEO, YEAR, manifest=manifest)
        self.assertFalse(os.path.exists(self._path(f"{VIDEO}.webp")))

    def test_network_failure_is_explicit(self):
        with mock.patch.object(
            build.urllib.request, "urlopen", side_effect=OSError("connection reset")
        ):
            with self.assertRaisesRegex(build.ThumbnailError, "download failed"):
                build.thumb(VIDEO, YEAR, manifest=self.manifest)
        self.assertFalse(os.path.exists(self._path(f"{VIDEO}.webp")))

    def test_oversized_response_is_rejected(self):
        payload = _image_bytes() + b"x" * (build.MAX_SOURCE_BYTES + 1)
        with mock.patch.object(build.urllib.request, "urlopen", return_value=_Response(payload)):
            with self.assertRaisesRegex(build.ThumbnailError, "exceeds"):
                build.thumb(VIDEO, YEAR, manifest=self.manifest)

    def test_missing_manifest_entry_is_rejected(self):
        with self.assertRaisesRegex(build.ThumbnailError, "no thumbnail manifest entry"):
            build.thumb(VIDEO, YEAR, manifest={})

    def test_untrusted_source_url_is_rejected(self):
        manifest = self._manifest(self.source, url="https://example.org/evil.jpg")
        with self.assertRaisesRegex(build.ThumbnailError, "not an i.ytimg.com still"):
            build.thumb(VIDEO, YEAR, manifest=manifest)

    def test_tampered_existing_asset_is_rejected(self):
        with mock.patch.object(build.urllib.request, "urlopen", return_value=_Response(self.source)):
            build.thumb(VIDEO, YEAR, large=True, manifest=self.manifest)
        with open(self._path(f"{VIDEO}.webp"), "wb") as handle:
            handle.write(b"tampered")
        with self.assertRaisesRegex(build.ThumbnailError, "does not match the manifest"):
            build.thumb(VIDEO, YEAR, large=True, manifest=self.manifest)

    def test_invalid_manifest_file_is_explicit(self):
        path = os.path.join(self.temp.name, "bad.json")
        with open(path, "w", encoding="utf-8") as handle:
            json.dump({"schema": "wrong"}, handle)
        with self.assertRaisesRegex(build.ThumbnailError, "not a aii-symposium-thumbnails/v1"):
            build.load_manifest(path)

    def test_checked_in_manifest_covers_every_video(self):
        manifest = build.load_manifest()
        self.assertGreater(len(manifest), 50)
        for key, entry in manifest.items():
            self.assertRegex(key, r"^\d{4}/[A-Za-z0-9_-]{11}$")
            self.assertRegex(entry["source_url"], r"^https://i\.ytimg\.com/vi/[A-Za-z0-9_-]{11}/(maxresdefault|sddefault|hqdefault)\.jpg$")
            self.assertRegex(entry["source_sha256"], r"^[0-9a-f]{64}$")
            self.assertEqual(len(entry["source_dimensions"]), 2)
            self.assertTrue(entry["outputs"])


if __name__ == "__main__":
    unittest.main()
