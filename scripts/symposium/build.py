#!/usr/bin/env python3
"""Builds the Symposium viewer's data and thumbnails for one year.

    python3 scripts/symposium/build.py 2026 --program /path/to/Symposium/data/public/2026/program.json

Reads two sources and writes two things:

  in   the Symposium repository's public program (program.json: presentations, sessions, abstracts),
       which is the source of the Presenter Program on Zenodo;
  in   scripts/symposium/videos-YEAR.json: which YouTube video, or which slot in which day stream,
       holds each contribution, the videos' titles as published, and any chapter times read from the
       day streams' descriptions (session id: seconds). This file is edited by hand. Without a
       chapter time, a live session's start is worked out from the published schedule.
  out  assets/symposium/symposium-YEAR.js, the data the page reads;
  out  assets/symposium/YEAR/VIDEO.webp, one thumbnail per video, so the page asks nothing of
       YouTube until someone presses play.

The build fails if a contribution in the program has no video and no session, or if the mapping
names a contribution or session the program does not have. That is the check that nothing from
the Zenodo program is missed.

Needs Python 3 with Pillow. Thumbnails come from YouTube's public still images (i.ytimg.com).
"""
import argparse, io, json, os, sys, urllib.request
from datetime import datetime
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'symposium')

KIND = {  # program contribution types, in the words the page uses
    'Pre-recorded Video presentation': 'Recorded talk',
    'Livestreamed panel or group session': 'Live session',
    'Interactive Workshop': 'Workshop',
    'Keynote & Panel': 'Keynote and panel',
}


def utc(s):
    return datetime.fromisoformat(s.replace('Z', '+00:00'))


def thumb(video, year, large=False):
    """Fetch a video's still once and keep a small webp (and a large one for the screen's poster)."""
    d = os.path.join(OUT, str(year)); os.makedirs(d, exist_ok=True)
    targets = [(os.path.join(d, f'{video}.webp'), 480)] + ([(os.path.join(d, f'{video}-lg.webp'), 1280)] if large else [])
    if all(os.path.exists(p) for p, _ in targets):
        return
    data = None
    for q in ('maxresdefault', 'sddefault', 'hqdefault'):
        try:
            data = urllib.request.urlopen(f'https://i.ytimg.com/vi/{video}/{q}.jpg', timeout=30).read()
            if len(data) > 2000:
                break
        except Exception:
            data = None
    if not data:
        sys.exit(f'no still found for {video}')
    im = Image.open(io.BytesIO(data)).convert('RGB')
    w, h = im.size  # crop letterboxed 4:3 stills to 16:9
    if abs(w / h - 16 / 9) > .05:
        nh = round(w * 9 / 16); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    for path, width in targets:
        im.resize((width, round(width * 9 / 16)), Image.LANCZOS).save(path, 'WEBP', quality=72 if width < 800 else 76, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('year', type=int)
    ap.add_argument('--program', required=True, help='path to the Symposium repository\'s program.json for that year')
    a = ap.parse_args()

    prog = json.load(open(a.program, encoding='utf-8'))
    spec = json.load(open(os.path.join(HERE, f'videos-{a.year}.json'), encoding='utf-8'))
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
        slots = []
        for sid in c['sessions']:
            s = sess[sid]; st = streams[s['start_utc'][:10]]
            if sid in chapters:
                t, src = chapters[sid], 'chapter'
            else:
                t, src = int((utc(s['start_utc']) - utc(st['start_utc'])).total_seconds()), 'schedule'
            slots.append(dict(day=st['day'], start=s['start_utc'], end=s['end_utc'], stream=st['video'], t=max(t, 0), src=src))
        for v in c['videos']:
            thumb(v, a.year)
        items.append(dict(id=p['id'], n=n, title=p['title'].strip(), presenter=p['presenter'], kind=KIND.get(p['contribution_type'], p['contribution_type']),
                          abstract=(p['abstract'] or '').strip() or None, videos=c['videos'], slots=sorted(slots, key=lambda s: s['start'])))

    thumb(spec['trailer'], a.year, large=True)
    for s in spec['streams']:
        thumb(s['video'], a.year, large=True)

    titles = spec.get('video_titles', {})
    data = dict(year=a.year, edition=spec['edition'], program=spec['program'], playlist=spec['playlist'], trailer=spec['trailer'],
                streams=spec['streams'], titles={v: titles[v] for i in items for v in i['videos'] if v in titles} |
                {v: titles[v] for v in [spec['trailer']] + [s['video'] for s in spec['streams']] if v in titles}, items=items)
    path = os.path.join(OUT, f'symposium-{a.year}.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'// Generated by scripts/symposium/build.py from the Symposium program ({spec["program"]["source"]}) and\n'
                f'// scripts/symposium/videos-{a.year}.json. Edit those, not this file.\n')
        f.write(f'(window.AII_SYMPOSIUM = window.AII_SYMPOSIUM || {{}})[{a.year}] = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print(f'{len(items)} contributions, {sum(len(i["videos"]) for i in items)} videos, {sum(len(i["slots"]) for i in items)} live slots -> {os.path.relpath(path, ROOT)}')


if __name__ == '__main__':
    main()
