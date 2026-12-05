/* cinema.js: the viewing room as a working cinema.
   The room's screen is a mesh in the 3D scene. YouTube's player is an iframe, which cannot be drawn into WebGL, so it is laid over the page
   and bent each frame to the screen's four corners with a CSS matrix3d. Nothing is asked of YouTube until the visitor presses play.
   When the page is opened from a file, or window.LAB_NO_EMBED is set, there is no iframe at all: the storyboard stays and every chapter is a plain link.
   Loaded last. Needs ui.js (Lab) and, for the room itself, world.js (LabWorld.cine). */
(() => {
  'use strict';
  const Lab = window.Lab; if (!Lab) return;
  const W = window.LabWorld || null, T = window.THREE, CINE = W && W.cine && W.cine.screen ? W.cine : null;
  const NO_EMBED = location.protocol === 'file:' || !!window.LAB_NO_EMBED;
  const REDUCED = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ORIGIN = 'https://www.youtube-nocookie.com';

  /* ---------- the programme. Summaries are the lab's own, as on the label; each chapter has one thing to listen for and one stop to go and see. ---------- */
  const FILMS = window.LAB_FILMS = [
    { id: 'YTajc1yReqU', title: 'Takuya Isomura introduces his research', by: 'RIKEN Center for Brain Science · about 12 minutes · five chapters', word: 'Chapter', parts: [
      { t: 0, name: 'Neural dynamics models', sum: 'One way to understand the brain is from its parts. A neuron can be written as an electrical circuit, and there is a cost function whose minimisation gives the neuron’s activity.', listen: 'Listen for what he says a neuron’s activity minimises.', see: 'reverse' },
      { t: 67, name: 'The free-energy principle', sum: 'The other way is from what the brain computes. Seeing an apple half-hidden by a wall, we do not think the apple is cut to the wall’s shape. We infer the hidden part. Minimising a cost function called free energy updates such expectations about the world.', listen: 'Listen for the apple behind the wall, and for what the brain adds to it.', see: 'infer' },
      { t: 167, name: 'Perception and action', sum: 'A dog watches a person. The person’s state of mind is hidden; only what they do can be observed. The dog holds a belief about the hidden state and adjusts it, and its model, to lower free energy. The same scheme gives action: the dog prefers some outcomes, such as being fed, and picks the actions expected to bring them.', listen: 'Listen for how one scheme gives the dog both a belief and an action.', see: 'kalman' },
      { t: 360, name: 'Linking theory to biology', sum: 'The principle is abstract. Neurons obey the Hodgkin–Huxley equations, which reduce to simple rate models; synapses obey timing rules that reduce to Hebb’s rule. Take the equation of neural activity, integrate it, and you get a cost function for the network. Write down a model of the world and you get a free energy. The two have exactly the same form.', listen: 'Listen for the moment the two cost functions turn out to have the same form.', see: 'network' },
      { t: 562, name: 'Future research and goals', sum: 'A standard network with a delayed chemical signal modulating its synapses can solve a maze, and that too reads as inference. The aims: to validate the theory mathematically and experimentally, to say what makes brains better than present artificial intelligence, and to build learning algorithms from it.', listen: 'Listen for the three aims he sets out at the end.', see: 'curves' } ] },
    { id: 'gS_WocoCJvI', title: 'Triple equivalence for the emergence of biological intelligence', by: 'Guest stream at the Active Inference Institute · three short passages', word: 'Passage', parts: [
      { t: 305, end: 455, name: 'The brain as an inference machine', sum: 'About two and a half minutes. The apple behind the wall again, then the step this building depends on: inferring what is hidden can be written as minimising free energy.', listen: 'Listen for the step from inferring what is hidden to minimising free energy.', see: 'free' },
      { t: 1190, end: 1400, name: 'Neurons in a dish', sum: 'About three and a half minutes. Cells from rat embryos on a dish of 64 electrodes, two hidden sources mixed into the stimulation, and cells that come to respond to one source or the other. He then follows the synapses along the free-energy landscape. He speaks of the result as support for the principle; the limits are set out in “Where it strains”, under About.', listen: 'Listen for how the two hidden sources are mixed into the stimulation.', see: 'replay' },
      { t: 2872, name: 'His own summary', sum: 'A little over a minute, from “So in summary” to the end.', listen: 'Listen for what he chooses to say last.', see: 'claims' } ] } ];
  const mmss = s => Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2);
  const watchUrl = (f, p) => 'https://www.youtube.com/watch?v=' + f.id + (p.t ? '&t=' + p.t + 's' : '');
  const embedUrl = (f, p) => ORIGIN + '/embed/' + f.id + '?start=' + p.t + (p.end ? '&end=' + p.end : '') + '&autoplay=1&rel=0&playsinline=1&enablejsapi=1&cc_load_policy=1&origin=' + encodeURIComponent(location.origin);
  const stopIndex = id => Lab.stops.findIndex(s => s.id === id);

  /* ---------- state ---------- */
  const S = { film: 0, part: 0, open: false, playing: false, ended: false, heard: false, api: false, seated: false, t: 0, since: 0 };
  let frameEl = null, iframe = null, bar = null, host = null, panel = null, body = null, ping = 0;
  const film = () => FILMS[S.film], part = () => film().parts[S.part];
  let sit = () => {}, stand = () => {};   /* given bodies below, when there is a room to sit in */

  const send = (func, args) => { if (iframe && iframe.contentWindow) try { iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: args || [] }), ORIGIN); } catch (e) {} };
  const makeFrame = () => { const f = document.createElement('iframe'); f.title = film().title + ', ' + film().word.toLowerCase() + ' ' + (S.part + 1) + ': ' + part().name; f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen'); f.referrerPolicy = 'strict-origin-when-cross-origin'; f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); f.src = embedUrl(film(), part());
    f.addEventListener('load', () => { clearInterval(ping); let n = 0; const hello = () => { if (S.api || ++n > 20 || !iframe) { clearInterval(ping); return; } try { iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), ORIGIN); } catch (e) {} }; ping = setInterval(hello, 400); hello(); });
    return f; };
  const mount = () => { if (iframe) iframe.remove(); S.api = false; S.heard = false; iframe = makeFrame(); (frameEl || panelSlot()).appendChild(iframe); };
  const panelSlot = () => (panel && panel.querySelector('.cine-inline')) || document.body;

  const play = (fi, pi) => { if (fi != null) { S.film = fi; S.part = pi; } S.ended = false; setBoard();
    if (NO_EMBED) { render(); return; }
    const same = S.open && iframe && iframe.dataset.film === film().id;
    S.open = true; S.playing = true; S.since = performance.now();
    if (same && S.api && !part().end && !iframe.dataset.end) { send('seekTo', [part().t, true]); send('playVideo'); } else { mount(); }
    iframe.dataset.film = film().id; if (part().end) iframe.dataset.end = '1';
    document.body.classList.add('cine-on'); if (host) host.hidden = false;
    if (CINE) { CINE.screen.userData.act = () => sit(true); if (!S.seated) sit(true); }
    render(); };
  const stop = () => { if (!S.open) return; S.open = S.playing = false; S.api = false; clearInterval(ping); if (iframe) { iframe.remove(); iframe = null; } document.body.classList.remove('cine-on'); if (host) host.hidden = true; if (CINE) delete CINE.screen.userData.act; stand(); render(); };

  window.addEventListener('message', e => { if (e.origin !== ORIGIN || !iframe || e.source !== iframe.contentWindow) return; let d = e.data; try { if (typeof d === 'string') d = JSON.parse(d); } catch (x) { return; } if (!d) return; S.api = true;
    const info = d.info; if (!info || typeof info !== 'object') return; let changed = false;
    if (typeof info.playerState === 'number') { const st = info.playerState, playing = st === 1 || st === 3, ended = st === 0; S.heard = true; if (playing !== S.playing || ended !== S.ended) { S.playing = playing; S.ended = ended; changed = true; } }
    if (typeof info.currentTime === 'number') { S.t = info.currentTime; const ps = film().parts; if (S.film === 0) { let k = 0; for (let i = 0; i < ps.length; i++) if (S.t >= ps[i].t - .5) k = i; if (k !== S.part) { S.part = k; setBoard(); changed = true; } } }
    if (changed) render(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && S.open && !document.querySelector('dialog[open]')) { e.stopImmediatePropagation(); e.preventDefault(); stop(); } }, true);
  Lab.onVisit.push(i => { const s = Lab.stops[i]; if (S.open && (!s || s.id !== 'talk')) stop(); });

  /* the storyboard on the screen follows the chapter chosen, so the idle screen and the fallback agree with the programme */
  const setBoard = () => { if (S.film !== 0) return; const I = Lab.inst && Lab.inst('talk'); try { if (I && I.ex && I.ex.controls) { I.ex.controls[0].set(S.part); I.dirty = true; } } catch (e) {} };

  /* ---------- the programme, in the label ---------- */
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const btn = (txt, key, fn, cls) => { const b = el('button', cls || ''); b.type = 'button'; b.textContent = txt; b.dataset.key = key; b.onclick = fn; return b; };
  const fill = root => { const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement.dataset.key : null; root.textContent = '';
    root.appendChild(el('p', 'cine-note', NO_EMBED ? 'The film opens on YouTube. Each line below is a link to the right moment, in a new tab. The screen in this room shows the lab’s storyboard of the first film.' : Lab.plain ? 'Choose a film and a chapter. It plays here, in the page. Nothing loads from YouTube until you press play.' : 'Choose a film and a chapter. It plays on the screen in this room, and the lights go down. Nothing loads from YouTube until you press play.'));
    FILMS.forEach((f, fi) => { const box = el('div', 'cine-film'); box.appendChild(el('h4', '', f.title)); box.appendChild(el('p', 'cine-by', f.by)); const ol = el('ol', 'cine-list');
      f.parts.forEach((p, pi) => { const li = el('li'), on = fi === S.film && pi === S.part;
        if (NO_EMBED) { const a = el('a', on ? 'on' : ''); a.href = watchUrl(f, p); a.target = '_blank'; a.rel = 'noopener'; a.dataset.key = 'p' + fi + pi; a.innerHTML = '<b>' + (pi + 1) + ' · ' + p.name + '</b><i>Open on YouTube at ' + mmss(p.t) + ' ↗</i>'; a.addEventListener('click', () => { S.film = fi; S.part = pi; setBoard(); setTimeout(render, 0); }); li.appendChild(a); }
        else { const b = btn('', 'p' + fi + pi, () => { if (S.open) play(fi, pi); else { S.film = fi; S.part = pi; S.ended = false; setBoard(); render(); } }, on ? 'on' : ''); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.innerHTML = '<b>' + (pi + 1) + ' · ' + p.name + '</b><i>' + mmss(p.t) + '</i>'; li.appendChild(b); }
        ol.appendChild(li); }); box.appendChild(ol); root.appendChild(box); });
    const f = film(), p = part(), now = el('div', 'cine-now'); now.appendChild(el('p', 'cine-eyebrow', (S.open ? (S.ended ? 'Finished' : S.playing ? 'Now playing' : 'Paused') : 'Chosen') + ' · ' + f.word + ' ' + (S.part + 1) + ' · from ' + mmss(p.t)));
    now.appendChild(el('h4', '', p.name)); now.appendChild(el('p', '', p.sum));
    if (S.open && !S.ended) now.appendChild(el('p', 'cine-listen', p.listen));
    const si = stopIndex(p.see); if (si >= 0 && (!S.open || S.ended || !S.playing)) { const g = el('p', 'cine-see'); g.appendChild(document.createTextNode(S.ended ? 'Then go and see: ' : S.open ? 'Afterwards, go and see: ' : 'Before or after, go and see: ')); const b = btn(Lab.stops[si].title, 'see', () => Lab.visit(si), 'cine-link'); g.appendChild(b); now.appendChild(g); }
    const row = el('div', 'cine-row');
    if (!NO_EMBED) { if (!S.open) row.appendChild(btn('Play from ' + mmss(p.t), 'play', () => play(), 'pri')); else { if (S.ended) row.appendChild(btn('Play again', 'play', () => play(), 'pri')); if (CINE && !Lab.plain) row.appendChild(btn(S.seated ? 'Stand up' : 'Take a seat', 'seat', () => S.seated ? stand() : sit(true))); row.appendChild(btn('Go to the player', 'focus', () => { if (iframe) { iframe.focus(); } })); row.appendChild(btn('Stop', 'stop', stop)); } }
    const a = el('a', 'cine-yt'); a.href = watchUrl(f, p); a.target = '_blank'; a.rel = 'noopener'; a.dataset.key = 'yt'; a.textContent = 'Open on YouTube at ' + mmss(p.t) + ' ↗'; row.appendChild(a); now.appendChild(row);
    if (S.open && !NO_EMBED) now.appendChild(el('p', 'cine-by', (Lab.plain ? 'Esc stops the film.' : 'Esc stops the film and brings the lights up.') + ' The player has its own controls, with captions.'));
    root.appendChild(now);
    if (keep) { const k = root.querySelector('[data-key="' + keep + '"]') || root.querySelector('[data-key="play"],[data-key="stop"]'); if (k) k.focus({ preventScroll: true }); }
    if (bar) { const sb = bar.querySelector('[data-key="seat"]'); if (sb) sb.textContent = S.seated ? 'Stand up' : 'Take a seat'; const tt = bar.querySelector('span'); if (tt) tt.textContent = f.word + ' ' + (S.part + 1) + ' · ' + p.name; } };
  const render = () => { if (body && body.isConnected) fill(body); else if (bar) { const sb = bar.querySelector('[data-key="seat"]'); if (sb) sb.textContent = S.seated ? 'Stand up' : 'Take a seat'; const tt = bar.querySelector('span'); if (tt) tt.textContent = film().word + ' ' + (S.part + 1) + ' · ' + part().name; } };
  Lab.custom = Lab.custom || {};
  /* in the page-only version the player sits under the programme, in a slot that is never rebuilt, because an iframe taken out of the page starts again */
  Lab.custom.cinema = () => { if (Lab.plain && S.open && panel && !panel.isConnected) { S.open = S.playing = false; iframe = null; } panel = el('div', 'cine-prog'); body = el('div'); panel.appendChild(body); if (Lab.plain && !NO_EMBED) panel.appendChild(el('div', 'cine-inline')); fill(body); return panel; };

  if (!CINE || !T) return;   /* no 3D: the programme above is the whole cinema, with the player in the page */

  /* ---------- the overlay: the player, bent to the screen ---------- */
  const scene = document.getElementById('scene');
  host = el('div', 'cine'); host.hidden = true; frameEl = el('div', 'cine-frame'); host.appendChild(frameEl);
  bar = el('div', 'cine-bar chip'); bar.appendChild(el('span', '', '')); bar.appendChild(btn('Take a seat', 'seat', () => S.seated ? stand() : sit(true))); bar.appendChild(btn('Programme', 'prog', () => { const i = stopIndex('talk'); if (Lab.current !== i) Lab.visit(i); else Lab.openLabel(true); })); bar.appendChild(btn('Stop', 'stop', stop)); host.appendChild(bar);
  scene.parentNode.insertBefore(host, scene.nextSibling);
  const vig = el('div', 'vig'); vig.setAttribute('aria-hidden', 'true'); scene.parentNode.insertBefore(vig, host);

  const scr = CINE.screen, V = T.Vector3, corners = [new V(), new V(), new V(), new V()], C = new V(), N = new V(), tmp = new V(), inv = new T.Matrix4();
  const adj = m => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mm = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; };
  const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const basis = q => { const m = [q[0], q[2], q[4], q[1], q[3], q[5], 1, 1, 1], v = mv(adj(m), [q[6], q[7], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  const FW = 960, FH = 540, SRC = adj(basis([0, 0, FW, 0, 0, FH, FW, FH]));
  /* the four corners of the screen in page pixels: top left, top right, bottom left, bottom right as the audience sees them. null when any is behind the eye. */
  const quad = () => { const cam = W.camera; cam.updateMatrixWorld(); inv.copy(cam.matrixWorld).invert(); scr.updateWorldMatrix(true, false); const hw = CINE.w / 2, hh = CINE.h / 2, r = scene.getBoundingClientRect(), out = [];
    const L = [[-hw, hh], [hw, hh], [-hw, -hh], [hw, -hh]];
    for (let i = 0; i < 4; i++) { const c = corners[i].set(L[i][0], L[i][1], 0); scr.localToWorld(c); tmp.copy(c).applyMatrix4(inv); if (tmp.z > -.15) return null; tmp.applyMatrix4(cam.projectionMatrix); out.push(r.left + (tmp.x + 1) / 2 * r.width, r.top + (1 - tmp.y) / 2 * r.height); }
    /* seen from behind, the quad would be mirrored: the screen has no back */
    const area = (out[2] - out[0]) * (out[5] - out[1]) - (out[4] - out[0]) * (out[3] - out[1]); if (area <= 4) return null; return out; };
  const align = () => { const q = quad(); if (!q) return false; const t = mm(basis(q), SRC); for (let i = 0; i < 9; i++) t[i] /= t[8]; frameEl.style.transform = 'matrix3d(' + [t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].map(v => +v.toFixed(7)).join(',') + ')'; return q; };
  W.cine.quad = quad; W.cine.state = S; W.cine.play = play; W.cine.stop = stop;

  /* ---------- a seat: the eye comes down to bench height, on the screen's axis, far enough back for the whole picture to fit beside the label ---------- */
  const seat = { k: 0, x: 0, z: 0, yaw: 0, eye: new V(), q: new T.Quaternion(), arrived: false }, dummy = new T.Object3D(), qa = new T.Quaternion(), camP = new V();
  const place = () => { scr.updateWorldMatrix(true, false); C.set(0, 0, 0); scr.localToWorld(C); N.set(0, 0, 1).transformDirection(scr.matrixWorld); const cam = W.camera, r = scene.getBoundingClientRect(), lab = document.getElementById('label'), lr = lab.getBoundingClientRect();
    if (!seat.fov0) seat.fov0 = cam.fov; const wide = lr.width >= r.width * .6, side = Lab.labelOpen && !wide ? Math.min(.5, (r.right - lr.left) / r.width) : 0, under = Lab.labelOpen && wide ? Math.min(.6, Math.max(0, (r.bottom - lr.top) / r.height)) : 0;
    let th = Math.tan(seat.fov0 * Math.PI / 360); const fv = Math.max(.3, 1 - under - (under ? 150 : 236) / r.height), need = w => CINE.w / 2 * 1.07 / (w * cam.aspect * (1 - side));
    const d = Math.max(2.7, Math.min(5.0, Math.max(need(th), CINE.h / 2 * 1.1 / (th * fv))));
    /* a tall, narrow window cannot hold the screen from anywhere in the room, so the seated eye takes a wider lens */
    if (need(th) > 5.0) th = Math.min(1.3, th * need(th) / 5.0); seat.fov = Math.atan(th) * 360 / Math.PI; const tw = th * cam.aspect;
    /* the eye looks square at the wall, so the picture stays a true rectangle; the lens is shifted, as a projectionist would, to put it in the clear part of the window */
    seat.eye.copy(C).addScaledVector(N, d); seat.eye.y = 1.14; dummy.position.copy(seat.eye); dummy.lookAt(C.x, seat.eye.y, C.z); dummy.rotateY(Math.PI); seat.q.copy(dummy.quaternion);
    seat.ox = side; seat.oy = (under ? under - .16 : -.07) - (C.y - seat.eye.y) / (d * th);
    let sd = Math.max(3.95, d); while (sd < 5.1 && !W.free(C.x + N.x * sd, C.z + N.z * sd)) sd += .15; seat.x = C.x + N.x * sd; seat.z = C.z + N.z * sd; seat.yaw = Math.atan2(N.x, N.z); };
  sit = quiet => { if (Lab.plain || (W.game && W.game.on)) return; if (W.isFish && W.isFish() && W.setFish) W.setFish(false); place(); S.seated = true; seat.arrived = false;
    if (REDUCED()) { W.pos.x = seat.x; W.pos.z = seat.z; W.look.yaw = seat.yaw; W.look.pitch = 0; seat.k = 1; seat.arrived = true; W.ext.snap = true; } else W.goTo(seat.x, seat.z, seat.yaw, 0, true);
    render(); };
  stand = () => { if (!S.seated) return; S.seated = false; if (REDUCED()) seat.k = 0; render(); };
  window.addEventListener('resize', () => { if (S.seated) place(); });
  let wasLabel = null, shifted = false;

  /* ---------- the room: fabric panels, a masked screen, aisle lights, a projector ---------- */
  const G = new T.Group(); G.position.set(CINE.frame[1], 0, CINE.frame[2]); G.rotation.y = CINE.frame[0]; W.scene.add(G);
  const lin = h => new T.Color(h).convertSRGBToLinear();
  const tex = (w, h, draw, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; return t; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const weave = base => tex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = rnd(); g.fillStyle = v > .5 ? 'rgba(255,255,255,' + (v - .5) * .16 + ')' : 'rgba(0,0,0,' + (.5 - v) * .3 + ')'; g.fillRect(x, y, 2, (x / 2 + y / 2) % 2 ? 1 : 2); } }, 3, 5);
  const drape = tex(256, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const s = .5 + .5 * Math.sin(x / w * Math.PI * 2 * 9 + Math.sin(x * .11) * .6), v = Math.round(14 + s * s * 40); g.fillStyle = 'rgb(' + Math.round(v * .5) + ',' + Math.round(v * .72) + ',' + Math.round(v * 1.25) + ')'; g.fillRect(x, 0, 1, h); } }, 1, 1);
  const mat = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, o));
  const mPanelA = mat({ map: weave('#2a3a4f') }), mPanelB = mat({ map: weave('#3a3f48') }), mDrape = mat({ map: drape }), mDark = mat({ color: lin(0x0b0e12) }), mRail = mat({ color: lin(0x6b5a44), roughness: .55 }), mBody = mat({ color: lin(0x23272c), roughness: .45, metalness: .5 }), mCarpet = mat({ map: weave('#1b2430'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mCarpet.map = mCarpet.map.clone(); mCarpet.map.repeat.set(10, 7); mCarpet.map.needsUpdate = true;
  const add = (geo, m, x, y, z, ry) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; G.add(o); return o; };
  const RX0 = 34, RX1 = 42, RZ0 = 6, RZ1 = 11.4, RH = 2.8, PW = .95, PH = 1.55;
  /* side walls: four fabric panels each, alternating two cloths, on a timber rail */
  [RX0 + .03, RX1 - .03].forEach((x, s) => { [6.75, 7.85, 8.95, 10.05].forEach((z, i) => add(new T.BoxGeometry(.05, PH, PW), (i + s) % 2 ? mPanelA : mPanelB, x, 1.5, z)); add(new T.BoxGeometry(.03, .05, 4.4), mRail, x, 1.5 + PH / 2 + .05, 8.4); add(new T.BoxGeometry(.03, .05, 4.4), mRail, x, 1.5 - PH / 2 - .05, 8.4); });
  /* back wall, clear of the door */
  [34.75, 35.85, 36.95, 38.05, 39.15].forEach((x, i) => add(new T.BoxGeometry(PW, PH, .05), i % 2 ? mPanelB : mPanelA, x, 1.5, RZ0 + .03));
  /* the screen's surround: drapes either side, a low stage below, all dark so that the picture is the brightest thing in the room */
  const dw = (RX1 - RX0 - CINE.w) / 2 - .12; [RX0 + .04 + dw / 2, RX1 - .04 - dw / 2].forEach(x => add(new T.PlaneGeometry(dw, RH - .1), mDrape, x, (RH - .1) / 2, RZ1 - .06, Math.PI));
  add(new T.BoxGeometry(CINE.w + .3, .1, .34), mDark, 38, .05, RZ1 - .19);
  add(new T.PlaneGeometry(RX1 - RX0 - .5, RZ1 - RZ0 - .5).rotateX(-Math.PI / 2), mCarpet, 38, .004, (RZ0 + RZ1) / 2);
  /* aisle lights: small warm markers low on the side walls, each with a pool on the floor */
  const pool = tex(64, 64, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,196,120,.9)'); r.addColorStop(1, 'rgba(255,196,120,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const mAisle = new T.MeshBasicMaterial({ color: 0xffc887 }), mPool = new T.MeshBasicMaterial({ map: pool, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .3, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  [RX0 + .07, RX1 - .07].forEach((x, s) => [7.3, 8.4, 9.5, 10.6].forEach(z => { add(new T.BoxGeometry(.03, .025, .14), mAisle, x, .16, z); const p = add(new T.PlaneGeometry(.7, .8).rotateX(-Math.PI / 2), mPool, x + (s ? -.3 : .3), .008, z); p.raycast = () => {}; }));
  /* the projector, hung from the ceiling behind the benches, and its beam, which shows only while a film runs */
  const PJ = new V(38, RH - .32, 6.95); add(new T.BoxGeometry(.42, .16, .46), mBody, PJ.x, PJ.y, PJ.z); add(new T.BoxGeometry(.06, .2, .06), mBody, PJ.x, RH - .12, PJ.z); const lens = add(new T.CylinderGeometry(.05, .05, .06, 14).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0x1a2430 }), PJ.x, PJ.y, PJ.z + .25);
  const beamGeo = new T.BufferGeometry(), a = [PJ.x, PJ.y, PJ.z + .28], hw = CINE.w / 2, hh = CINE.h / 2, bz = CINE.lz - .08, q = [[38 - hw, CINE.y + hh, bz], [38 + hw, CINE.y + hh, bz], [38 + hw, CINE.y - hh, bz], [38 - hw, CINE.y - hh, bz]], pos = [];
  for (let i = 0; i < 4; i++) pos.push(...a, ...q[i], ...q[(i + 1) % 4]); beamGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const mBeam = new T.MeshBasicMaterial({ color: 0xbcd2ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), beam = new T.Mesh(beamGeo, mBeam); beam.visible = false; beam.raycast = () => {}; beam.userData.dyn = true; G.add(beam);
  G.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.receiveShadow = true; } });

  /* ---------- every frame ---------- */
  const scrMat = scr.material, lamp0 = CINE.lampMat ? CINE.lampMat.color.clone() : null, glow0 = CINE.glow ? CINE.glow.intensity : 0; let out = 0, shown = false, covered = false;
  const prev = W.ext.tick;
  W.ext.tick = (t, dt) => { if (prev) prev(t, dt);
    const here = W.roomAt(W.pos.x, W.pos.z), inRoom = here === 'view', near = Math.abs(W.pos.x - (CINE.frame[1] - 8.7)) < 14 && Math.abs(W.pos.z - (38 + CINE.frame[2])) < 14; G.visible = near;
    /* walking out of the room ends the film */
    if (S.open && !inRoom && !W.gliding()) { out += dt; if (out > .6) stop(); } else out = 0;
    /* the seat */
    if (S.seated) { if (!seat.arrived) { if (!W.gliding()) { seat.arrived = Math.hypot(W.pos.x - seat.x, W.pos.z - seat.z) < .2; if (!seat.arrived) S.seated = false; else { W.look.yaw = seat.yaw; W.look.pitch = 0; } } } else if (Math.hypot(W.pos.x - seat.x, W.pos.z - seat.z) > .12 || Math.abs(W.look.yaw - seat.yaw) > .12 || Math.abs(W.look.pitch) > .1 || (W.isFish && W.isFish())) { S.seated = false; render(); }
      if (S.seated && wasLabel !== Lab.labelOpen) { wasLabel = Lab.labelOpen; place(); } }
    const kt = S.seated && (seat.arrived || W.gliding()) ? 1 : 0; seat.k = REDUCED() ? (S.seated && seat.arrived ? 1 : 0) : seat.k + (kt - seat.k) * Math.min(1, dt * 3.2); if (seat.k < .002 || (!S.seated && Math.hypot(W.pos.x - seat.x, W.pos.z - seat.z) > 2.5)) seat.k = 0;
    if (seat.k > 0) { const c = W.camera, e = seat.k * seat.k * (3 - 2 * seat.k); camP.copy(c.position); qa.copy(c.quaternion); c.position.lerpVectors(camP, seat.eye, e); c.quaternion.copy(qa).slerp(seat.q, e); const r = scene.getBoundingClientRect(); c.fov = seat.fov0 + (seat.fov - seat.fov0) * e; c.setViewOffset(r.width, r.height, seat.ox * e * r.width / 2, seat.oy * e * r.height / 2, r.width, r.height); shifted = true; } else if (shifted) { shifted = false; W.camera.fov = seat.fov0; W.camera.clearViewOffset(); }
    /* house lights, screen glow and beam */
    const dark = S.open && S.playing && !S.ended, target = dark ? .16 : 1, h = CINE.house; if (REDUCED()) { if (h.k !== target) { h.k = target; W.ext.snap = true; } } else h.k += (target - h.k) * Math.min(1, dt * (dark ? 1.1 : 1.8));
    const d = 1 - (h.k - .16) / .84; if (CINE.glow) CINE.glow.intensity = glow0 * (S.open ? 1 + d * (1.1 + .12 * Math.sin(t * 5.3) * Math.sin(t * 1.7)) : 1); if (lamp0) CINE.lampMat.color.copy(lamp0).multiplyScalar(.12 + .88 * h.k);
    beam.visible = d > .02 && inRoom; mBeam.opacity = d * (.05 + .008 * Math.sin(t * 7.1)); lens.material.color.setHex(d > .3 ? 0xdfeaff : 0x1a2430); mPool.opacity = .3 + d * .25;
    /* the player over the screen */
    let vis = false; if (S.open && inRoom && !Lab.plain) { const q = align(); vis = !!q; }
    if (vis !== shown) { shown = vis; frameEl.style.visibility = vis ? 'visible' : 'hidden'; }
    if (S.open !== covered) { covered = S.open; scrMat.color.setScalar(covered ? 0 : 1); }
    const touch = vis && S.seated && seat.k > .9; if (frameEl.dataset.touch !== String(touch)) { frameEl.dataset.touch = String(touch); frameEl.style.pointerEvents = touch ? 'auto' : 'none'; } };
})();
