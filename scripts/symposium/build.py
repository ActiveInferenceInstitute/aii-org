#!/usr/bin/env python3
"""Builds the Symposium viewer's data and thumbnails for one year.

    python3 scripts/symposium/build.py 2026 --program /path/to/Symposium/data/public/2026/program.json
    python3 scripts/symposium/build.py 2024

From 2026 the Symposium repository publishes a program (program.json: presentations, sessions,
abstracts), the source of the Presenter Program on Zenodo. For those years the build reads:

  in   the program;
  in   scripts/symposium/videos-YEAR.json: which YouTube video, or which slot in which day stream,
       holds each contribution, the videos' titles as published, and any chapter times read from the
       day streams' descriptions (session id: seconds). This file is edited by hand. Without a
       chapter time, a live session's start is worked out from the published schedule.

and fails if a contribution in the program has no video and no session, or if the mapping names a
contribution or session the program does not have. That is the check that nothing from the Zenodo
program is missed.

Earlier years have no program.json. Their videos-YEAR.json lists the contributions itself, as
transcribed from that year's record on Zenodo (book of abstracts, proceedings or transcript), each
with its videos and its place in the streams: {"day": N, "t": seconds} where the time is known,
{"day": N} where only the part is known, and no place where it has not been found yet.

Either way it writes:

  out  assets/symposium/symposium-YEAR.js, the data the page reads;
  out  assets/symposium/YEAR/VIDEO.webp, one thumbnail per video, so the page asks nothing of
       YouTube until someone presses play.

Needs Python 3 with Pillow. Thumbnails come from YouTube's public still images (i.ytimg.com).
"""
import argparse, hashlib, io, json, os, re, sys, urllib.request
from datetime import datetime
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'symposium')
MANIFEST_PATH = os.path.join(HERE, 'thumbnails.json')
MANIFEST_SCHEMA = 'aii-symposium-thumbnails/v1'
MAX_SOURCE_BYTES = 8 * 1024 * 1024


class ThumbnailError(RuntimeError):
    """A thumbnail could not be pinned, verified, fetched or rendered safely."""


def load_manifest(path=None):
    """Load the pinned thumbnail manifest (source URL, digest and dimensions)."""
    path = path or MANIFEST_PATH
    try:
        with open(path, encoding='utf-8') as f:
            document = json.load(f)
    except (OSError, ValueError) as exc:
        raise ThumbnailError(f'cannot read thumbnail manifest {path}: {exc}') from exc
    if not isinstance(document, dict) or document.get('schema') != MANIFEST_SCHEMA or not isinstance(document.get('entries'), dict):
        raise ThumbnailError(f'{path} is not a {MANIFEST_SCHEMA} manifest')
    return document['entries']


def _sha256(data):
    return hashlib.sha256(data).hexdigest()


def fetch_source(url, *, timeout=30, max_bytes=MAX_SOURCE_BYTES):
    """Download one pinned thumbnail still with a bounded response size."""
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            data = response.read(max_bytes + 1)
    except Exception as exc:
        raise ThumbnailError(f'thumbnail download failed for {url}: {exc}') from exc
    if len(data) > max_bytes:
        raise ThumbnailError(f'thumbnail source exceeds {max_bytes} bytes: {url}')
    if len(data) <= 2000:
        raise ThumbnailError(f'thumbnail source is too small ({len(data)} bytes): {url}')
    return data


def render_thumbnail(image, width):
    """Crop letterboxed stills to 16:9 and encode the pinned WebP size."""
    im = image.convert('RGB')
    w, h = im.size
    if abs(w / h - 16 / 9) > .05:
        nh = round(w * 9 / 16)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    out = io.BytesIO()
    height = round(width * 9 / 16)
    im.resize((width, height), Image.LANCZOS).save(out, 'WEBP', quality=72 if width < 800 else 76, method=6)
    return out.getvalue()

KIND = {  # program contribution types, in the words the page uses
    'Pre-recorded Video presentation': 'Recorded talk',
    'Livestreamed panel or group session': 'Live session',
    'Interactive Workshop': 'Workshop',
    'Keynote & Panel': 'Keynote and panel',
}


def utc(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))


def thumb(video, year, large=False, manifest=None):
    """Verify pinned source metadata and keep a small webp (and large screen poster)."""
    entries = load_manifest() if manifest is None else manifest
    key = f'{year}/{video}'
    entry = entries.get(key)
    if not isinstance(entry, dict):
        raise ThumbnailError(f'no thumbnail manifest entry for {key}; pin it in scripts/symposium/thumbnails.json')
    source_url = entry.get('source_url')
    expected_url = re.compile(rf'https://i\.ytimg\.com/vi/{re.escape(video)}/(?:maxresdefault|sddefault|hqdefault)\.jpg')
    if not isinstance(source_url, str) or not expected_url.fullmatch(source_url):
        raise ThumbnailError(f'manifest source URL for {key} is not an i.ytimg.com still for {video}: {source_url!r}')
    source_digest = entry.get('source_sha256')
    source_dimensions = entry.get('source_dimensions')
    outputs = entry.get('outputs')
    if not isinstance(source_digest, str) or len(source_digest) != 64 or not isinstance(source_dimensions, list) or len(source_dimensions) != 2:
        raise ThumbnailError(f'manifest entry for {key} lacks source_sha256 or source_dimensions')
    targets = [f'{video}.webp'] + ([f'{video}-lg.webp'] if large else [])
    if not isinstance(outputs, dict) or any(not isinstance(outputs.get(name), dict) for name in targets):
        raise ThumbnailError(f'manifest entry for {key} lacks output metadata for {targets}')
    d = os.path.join(OUT, str(year))
    missing = []
    for name in targets:
        path = os.path.join(d, name)
        expected = outputs[name]
        if os.path.exists(path):
            with open(path, 'rb') as handle:
                data = handle.read()
            if _sha256(data) != expected.get('sha256'):
                raise ThumbnailError(f'existing thumbnail {path} does not match the manifest digest/dimensions')
            try:
                with Image.open(io.BytesIO(data)) as existing:
                    dimensions = list(existing.size)
            except Exception as exc:
                raise ThumbnailError(f'existing thumbnail {path} cannot be read: {exc}') from exc
            if dimensions != [expected.get('width'), expected.get('height')]:
                raise ThumbnailError(f'existing thumbnail {path} does not match the manifest digest/dimensions')
        else:
            missing.append(name)
    if not missing:
        return
    data = fetch_source(source_url)
    actual_digest = _sha256(data)
    if actual_digest != source_digest:
        raise ThumbnailError(f'sha256 mismatch for {source_url}: got {actual_digest}, pinned {source_digest}')
    try:
        with Image.open(io.BytesIO(data)) as source:
            actual_dimensions = list(source.size)
            source_image = source.convert('RGB')
    except Exception as exc:
        raise ThumbnailError(f'thumbnail source is not a readable image: {source_url}: {exc}') from exc
    if actual_dimensions != source_dimensions:
        raise ThumbnailError(f'dimension mismatch for {source_url}: got {actual_dimensions}, pinned {source_dimensions}')
    rendered = []
    for name in missing:
        expected = outputs[name]
        width, height = expected.get('width'), expected.get('height')
        if not isinstance(width, int) or not isinstance(height, int) or width <= 0 or height != round(width * 9 / 16):
            raise ThumbnailError(f'manifest output dimensions for {key} {name} are invalid')
        try:
            payload = render_thumbnail(source_image, width)
        except Exception as exc:
            raise ThumbnailError(f'thumbnail rendering failed for {key} {name}: {exc}') from exc
        with Image.open(io.BytesIO(payload)) as produced:
            if list(produced.size) != [width, height]:
                raise ThumbnailError(f'rendered dimensions for {key} {name} do not match the manifest')
        rendered.append((name, payload))
    os.makedirs(d, exist_ok=True)
    for name, payload in rendered:
        path = os.path.join(d, name)
        with open(path, 'wb') as f:
            f.write(payload)


SESSION_KIND = {'Live Keynote': 'Keynote', 'Workshop': 'Workshop'}  # session kinds the page names on a slot


def from_program(prog, spec):
    pres = {p['id']: p for p in prog['presentations']}
    sess = {s['id']: s for s in prog['sessions']}
    streams = {s['date']: s for s in spec['streams']}
    chapters = spec.get('chapters', {})

    mapped = {c['id']: c for c in spec['contributions']}
    missing = [p['title'] for p in prog['presentations'] if p['id'] not in mapped]
    unknown = [i for i in mapped if i not in pres] + [s for c in spec['contributions'] for s in c['sessions'] if s not in sess]
    empty = [c['title'] for c in spec['contributions'] if not c['videos'] and not c['sessions']]
    unused = [s['title'] for s in prog['sessions'] if not any(s['id'] in c['sessions'] for c in spec['contributions'])]
    if missing or unknown or empty or unused:
        sys.exit(f'mapping does not cover the program:\n missing {missing}\n unknown {unknown}\n empty {empty}\n unused sessions {unused}')

    items = []
    for n, p in enumerate(prog['presentations'], 1):
        c = mapped[p['id']]
        title = p['title'].strip()
        slots = []
        for sid in c['sessions']:
            s = sess[sid]; st = streams[s['start_utc'][:10]]
            if sid in chapters:
                t, src = chapters[sid], 'chapter'
            else:
                t, src = int((utc(s['start_utc']) - utc(st['start_utc'])).total_seconds()), 'schedule'
            slot = dict(day=st['day'], start=s['start_utc'], end=s['end_utc'], stream=st['video'], t=max(t, 0), src=src)
            if s.get('kind') in SESSION_KIND:
                slot['kind'] = SESSION_KIND[s['kind']]
            if (s.get('title') or '').strip() not in ('', title):
                slot['session'] = s['title'].strip()
            slots.append(slot)
        items.append(dict(id=p['id'], n=n, title=title, presenter=p['presenter'], kind=KIND.get(p['contribution_type'], p['contribution_type']),
                          abstract=(p['abstract'] or '').strip() or None, videos=c['videos'], slots=sorted(slots, key=lambda s: s['start'])))
    # in the day streams but not in the program (lightning talks): placed by chapter time
    days = {s['day']: s for s in spec['streams']}
    for n, x in enumerate(spec.get('extras', []), 1):
        items.append(dict(id=f'x{n:02d}', n=len(items) + 1, title=x['title'], presenter=x['presenter'], kind=x['kind'], abstract=None, videos=[],
                          slots=[dict(day=x['day'], stream=days[x['day']]['video'], t=x['t'], src='chapter')], book=False))
    return items


def from_record(year, spec):
    streams = {s['day']: s for s in spec['streams']}
    items = []
    for n, c in enumerate(spec['items'], 1):
        slots = []
        for sl in c['slots']:
            if sl['day'] not in streams:
                sys.exit(f'{c["title"]}: no stream for day {sl["day"]}')
            slots.append(dict(day=sl['day'], stream=streams[sl['day']]['video'], t=sl.get('t', 0), src='chapter' if 't' in sl else 'part'))
        item = dict(id=f's{year}-{n:02d}', n=n, title=c['title'], presenter=c['presenter'], kind=c['kind'],
                    abstract=c.get('abstract'), videos=c['videos'], slots=slots)
        if c.get('book') is False:
            item['book'] = False
        if c.get('note'):
            item['note'] = c['note']
        items.append(item)
    return items


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('year', type=int)
    ap.add_argument('--program', help="path to the Symposium repository's program.json for that year (from 2026)")
    a = ap.parse_args()

    spec = json.load(open(os.path.join(HERE, f'videos-{a.year}.json'), encoding='utf-8'))
    if 'contributions' in spec:
        if not a.program:
            sys.exit(f'{a.year} is mapped to a program: pass --program')
        items = from_program(json.load(open(a.program, encoding='utf-8')), spec)
        origin = f'the Symposium program ({spec["program"]["source"]})'
    else:
        items = from_record(a.year, spec)
        origin = 'its record on Zenodo'

    try:
        manifest = load_manifest()
        for i in items:
            for v in i['videos']:
                thumb(v, a.year, manifest=manifest)
        if spec.get('trailer'):
            thumb(spec['trailer'], a.year, large=True, manifest=manifest)
        for s in spec['streams']:
            thumb(s['video'], a.year, large=True, manifest=manifest)
    except ThumbnailError as exc:
        sys.exit(f'thumbnail provenance check failed: {exc}')

    titles = spec.get('video_titles', {})
    used = [v for i in items for v in i['videos']] + ([spec['trailer']] if spec.get('trailer') else []) + [s['video'] for s in spec['streams']]
    data = dict(year=a.year, **{k: spec.get(k) for k in ('edition', 'theme', 'dates', 'source', 'lead', 'playlist', 'trailer', 'streams')},
                titles={v: titles[v] for v in used if v in titles}, items=items)
    path = os.path.join(OUT, f'symposium-{a.year}.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'// Generated by scripts/symposium/build.py from {origin} and\n'
                f'// scripts/symposium/videos-{a.year}.json. Edit those, not this file.\n')
        f.write(f'(window.AII_SYMPOSIUM = window.AII_SYMPOSIUM || {{}})[{a.year}] = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print(f'{a.year}: {len(items)} contributions, {sum(len(i["videos"]) for i in items)} videos, {sum(len(i["slots"]) for i in items)} places in the streams, '
          f'{sum(not i["videos"] and not i["slots"] for i in items)} not yet found -> {os.path.relpath(path, ROOT)}')


if __name__ == '__main__':
    main()
