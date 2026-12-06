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

    for i in items:
        for v in i['videos']:
            thumb(v, a.year)
    if spec.get('trailer'):
        thumb(spec['trailer'], a.year, large=True)
    for s in spec['streams']:
        thumb(s['video'], a.year, large=True)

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
