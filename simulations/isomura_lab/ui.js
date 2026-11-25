/* ui.js: the tour itself. Stops, the wall label, working boards, the rail. Works with or without the 3D building. */
(() => {
  const STOPS = window.LAB_STOPS, ROOMS = window.LAB_ROOMS, EX = window.LabExhibits || {};
  const $ = id => document.getElementById(id), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const Lab = window.Lab = { stops: STOPS, rooms: ROOMS, current: -1, labelOpen: false, plain: false, sound: false, onVisit: [], onTheme: [], insts: {} };

  /* palette for canvases, read from the page's own tokens so boards follow the theme */
  const readPal = () => { Lab.pal = { paper: css('--paper'), paper2: css('--paper-2'), ink: css('--ink'), soft: css('--ink-soft'), rule: css('--rule'), ai: css('--ai'), shu: css('--shu'), moss: css('--moss'), night: +css('--night') || 0,
    display: css('--display'), body: css('--body') }; };
  readPal();
  const themeChanged = () => { readPal(); Object.values(Lab.insts).forEach(i => { i.dirty = true; }); Lab.onTheme.forEach(f => f()); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeChanged);
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Object.values(Lab.insts).forEach(i => { i.dirty = true; }));

  /* ---------- sound: one shared context, started by the Sound button ---------- */
  let AC = null;
  /* no sound anywhere: these stay as silent stubs so the boards that called them need no change */
  Lab.click = () => {}; Lab.tone = () => {};

  /* ---------- working boards: one instance per exhibit, shared by the label and the 3D screens ---------- */
  Lab.inst = id => { if (Lab.insts[id]) return Lab.insts[id]; if (!EX[id]) return null;
    const ex = EX[id](Lab), c = document.createElement('canvas'); c.width = ex.W || 960; c.height = ex.H || 600; const g = c.getContext('2d');
    const I = Lab.insts[id] = { id, ex, canvas: c, g, dirty: true, last: 0, tex: null,
      frame(now, dt) { if (I.last === now) return; I.last = now; let ch = I.dirty; if (ex.step) ch = ex.step(dt) !== false || ch; if (ch || ex.live) { ex.draw(g, c.width, c.height); I.dirty = false; if (I.tex && now - (I.texT || 0) > 60) { I.tex.needsUpdate = true; I.texT = now; } if (I.out && ex.readout) { const s = ex.readout(); if (s !== I.outS) { I.outS = s; I.out.innerHTML = s; } } } } };
    ex.draw(g, c.width, c.height); return I; };
  const pointer = (I, cv) => { if (!I.ex.pointer) return; const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
    let down = false; cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); const p = at(e); I.ex.pointer(p[0], p[1], 'down'); I.dirty = true; e.preventDefault(); });
    cv.addEventListener('pointermove', e => { const p = at(e); I.ex.pointer(p[0], p[1], down ? 'drag' : 'move'); if (down) I.dirty = true; });
    const up = e => { if (!down) return; down = false; const p = at(e); I.ex.pointer(p[0], p[1], 'up'); I.dirty = true; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); };
  const controls = (I, box) => { const ex = I.ex, row = el('div', 'row'); let any = false; const sync = [];
    (ex.controls || []).forEach((c, k) => { any = true;
      if (c.t === 'btn') { const b = el('button', '', c.label); b.type = 'button'; b.onclick = () => { c.fn(); I.dirty = true; sync.forEach(f => f()); }; row.appendChild(b); }
      else if (c.t === 'toggle') { const b = el('button', '', c.label); b.type = 'button'; const s = () => b.setAttribute('aria-pressed', c.get() ? 'true' : 'false'); s(); sync.push(s); b.onclick = () => { c.set(!c.get()); I.dirty = true; sync.forEach(f => f()); }; row.appendChild(b); }
      else if (c.t === 'choice') { c.options.forEach((o, j) => { const b = el('button', '', o); b.type = 'button'; const s = () => b.setAttribute('aria-pressed', c.get() === j ? 'true' : 'false'); s(); sync.push(s); b.onclick = () => { c.set(j); I.dirty = true; sync.forEach(f => f()); }; row.appendChild(b); }); }
      else if (c.t === 'slider') { const l = el('label', 'sl'), st = el('strong'), inp = el('input'); inp.type = 'range'; inp.id = 'sl-' + I.id + '-' + k; inp.min = c.min; inp.max = c.max; inp.step = c.step || 1; const s = () => { inp.value = c.get(); st.textContent = c.fmt ? c.fmt(c.get()) : c.get(); }; l.append(c.label + ' ', st, inp); s(); sync.push(s); inp.oninput = () => { c.set(+inp.value); st.textContent = c.fmt ? c.fmt(+inp.value) : inp.value; I.dirty = true; }; row.appendChild(l); } });
    if (any) box.appendChild(row); I.sync = () => sync.forEach(f => f()); if (ex.readout) { I.out = el('p', 'out'); I.outS = null; box.appendChild(I.out); } };

  /* ---------- the wall label ---------- */
  const label = $('label'), scroll = $('labelScroll'); let shown = null;
  const roomOf = s => ROOMS.find(r => r.id === s.room) || { name: '', jp: '' };
  const render = i => { const s = STOPS[i], R = roomOf(s); scroll.innerHTML = ''; shown = null;
    scroll.appendChild(el('p', 'where', '<b>' + R.jp + '</b><span>' + R.name + '</span><span>Stop ' + (i + 1) + ' of ' + STOPS.length + (s.min ? ' · about ' + s.min + ' min' : ' · optional') + '</span>'));
    scroll.appendChild(el('h2', '', s.title)); if (s.when) scroll.appendChild(el('p', 'when', s.when)); if (s.nut) scroll.appendChild(el('p', 'nut', '<b>In a nutshell</b>' + s.nut));
    if (s.facts) scroll.appendChild(el('p', 'facts', s.facts.map(f => '<span>' + f + '</span>').join('')));
    (s.sections || []).forEach(sec => { if (sec.h) scroll.appendChild(el('h3', '', sec.h));
      (sec.p || []).forEach(t => scroll.appendChild(el('p', 'r', t)));
      if (sec.do) scroll.appendChild(el('ol', 'do', sec.do.map(t => '<li>' + t + '</li>').join('')));
      if (sec.try && EX[sec.try]) { const I = Lab.inst(sec.try), box = el('div', 'try'), cv = document.createElement('canvas'); cv.width = I.canvas.width; cv.height = I.canvas.height; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', sec.alt || s.title); box.appendChild(cv); controls(I, box); pointer(I, cv); scroll.appendChild(box); I.dirty = true; (shown = shown || []).push({ I, g: cv.getContext('2d'), cv }); if (I.ex.enter) I.ex.enter(); }
      if (sec.custom && Lab.custom && Lab.custom[sec.custom]) scroll.appendChild(Lab.custom[sec.custom]());
      if (sec.kit) scroll.appendChild(el('ul', 'kit', sec.kit.map(k => '<li><b>' + k[0] + (k[1] ? ' <i>' + k[1] + '</i>' : '') + '</b>' + k[2] + '</li>').join('')));
      (sec.eq || []).forEach(q => scroll.appendChild(el('div', 'eq', q[0] + (q[1] ? '<small>' + q[1] + '</small>' : ''))));
      (sec.yes || []).forEach(t => scroll.appendChild(el('p', 'yes', '<b>' + (sec.yesLabel || 'Claimed') + '</b>' + t)));
      (sec.no || []).forEach(t => scroll.appendChild(el('p', 'no', '<b>' + (sec.noLabel || 'Not claimed') + '</b>' + t)));
      if (sec.cite) scroll.appendChild(el('p', 'cite', sec.cite)); });
    if (s.cite) scroll.appendChild(el('p', 'cite', s.cite));
    const nx = STOPS[i + 1]; if (nx) { const b = el('button', 'onward', '<small>Next · ' + roomOf(nx).name + '</small>' + nx.title); b.type = 'button'; b.onclick = () => Lab.visit(i + 1); scroll.appendChild(b); }
    scroll.scrollTop = 0; };
  Lab.openLabel = on => { Lab.labelOpen = on; label.classList.toggle('open', on || Lab.plain); };
  $('labelClose').onclick = () => Lab.openLabel(false);

  /* ---------- rail, clock, rooms ---------- */
  const dots = $('dots'); let lastRoom = null;
  STOPS.forEach((s, i) => { if (lastRoom && lastRoom !== s.room) dots.appendChild(el('span', 'gap')); lastRoom = s.room; const b = el('button', '', (i + 1) + '<small>' + s.short + '</small>'); b.type = 'button'; b.title = s.title; b.setAttribute('aria-label', 'Stop ' + (i + 1) + ': ' + s.title); b.onclick = () => Lab.visit(i); dots.appendChild(b); s._dot = b; });
  const total = STOPS.reduce((a, s) => a + s.min, 0);
  const clock = () => { const i = Math.max(0, Lab.current), left = STOPS.slice(i).reduce((a, s) => a + s.min, 0); $('clock').innerHTML = '<b>' + (Lab.current < 0 ? total + ' min tour' : left ? 'about ' + left + ' min left' : 'back rooms') + '</b>' + STOPS.length + ' stops'; };
  clock();
  Lab.visit = (i, opt) => { i = Math.max(0, Math.min(STOPS.length - 1, i)); if (Lab.current >= 0) { STOPS[Lab.current]._dot.removeAttribute('aria-current'); (shown || []).forEach(q => q.I.ex.leave && q.I.ex.leave()); }
    Lab.current = i; STOPS[i]._dot.setAttribute('aria-current', 'true'); { const dt2 = STOPS[i]._dot; dots.scrollTo({ left: dt2.offsetLeft - dots.clientWidth / 2 + dt2.offsetWidth / 2, behavior: 'smooth' }); const ap = $('app'); ap.scrollLeft = 0; ap.scrollTop = 0; document.documentElement.scrollLeft = 0; document.body.scrollLeft = 0; }
    render(i); Lab.openLabel(true); clock(); $('tourBtn').textContent = 'Stop ' + (i + 1) + ' of ' + STOPS.length; $('hint').classList.add('gone');
    Lab.onVisit.forEach(f => f(i, opt || {})); if (Lab.plain) window.scrollTo({ top: 0 }); };
  $('prev').onclick = () => Lab.visit(Lab.current <= 0 ? 0 : Lab.current - 1); $('next').onclick = () => Lab.visit(Lab.current + 1);
  $('tourBtn').onclick = () => Lab.visit(Lab.current < 0 ? 0 : Lab.current);
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || document.querySelector('dialog[open]')) return; if (e.key === ']' || e.key === 'PageDown') { Lab.visit(Lab.current + 1); e.preventDefault(); } if (e.key === '[' || e.key === 'PageUp') { Lab.visit(Lab.current - 1); e.preventDefault(); } if (e.key === 'Escape') Lab.openLabel(false); });
  
  const rl = $('roomList'); ROOMS.forEach(R => { const ss = STOPS.map((s, i) => [s, i]).filter(q => q[0].room === R.id); if (!ss.length) return; const d = el('section'); d.appendChild(el('h4', '', R.jp + '<span>' + R.name + '</span>')); const w = el('div'); ss.forEach(q => { const b = el('button', '', (q[1] + 1) + ' · ' + q[0].title); b.type = 'button'; b.onclick = () => { $('rooms').close(); Lab.visit(q[1]); }; w.appendChild(b); }); d.appendChild(w); rl.appendChild(d); });
  $('roomsBtn').onclick = () => $('rooms').showModal(); $('roomsDone').onclick = () => $('rooms').close();
  $('aboutBody').innerHTML = window.LAB_ABOUT + '<button class="done" id="aboutDone" type="button">Back to the lab</button>'; $('aboutBtn').onclick = () => $('about').showModal(); $('aboutDone').onclick = () => $('about').close();

  /* ---------- one clock for everything that moves on a board ---------- */
  let prevT = performance.now();
  const tick = now => { const dt = Math.min(.1, (now - prevT) / 1000); prevT = now; Lab.now = now;
    if (shown && (Lab.labelOpen || Lab.plain)) shown.forEach(q => { q.I.frame(now, dt); q.g.drawImage(q.I.canvas, 0, 0); });
    if (Lab.frame) Lab.frame(now, dt); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  $('app').addEventListener('scroll', e => { if (!Lab.plain && e.target === $('app')) { e.target.scrollLeft = 0; e.target.scrollTop = 0; } });
  const nt = $('notice'); if (nt && nt.showModal) { try { nt.showModal(); } catch (e) {} $('noticeDone').onclick = () => nt.close(); }
  Lab.goPlain = () => { Lab.plain = true; document.body.classList.add('plain'); $('fail').hidden = true; label.classList.add('open'); if (Lab.current < 0) Lab.visit(0); };
})();
