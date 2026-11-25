/* live.js: the experiment as it runs. One engine keeps the session's clock; the apparatus in the imaging room and the four monitors on the
   operator's desk all read from it. Protocol and apparatus follow Torigoe et al., Nat. Commun. 12, 5712 (2021) and the task as restated in
   the 2025 preprint: 15 s interval (white, feedback off), up to 10 s cue, GO = blue here and red ahead, NOGO = red here and blue ahead,
   5 V/cm for 1 s on failure, 20 adaptation trials without shock then 80 training trials. The fish and every signal from it are simulated. */
(() => {
  const EX = window.LabExhibits, TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const RUN = window.LabRun = (() => {
    const S = { speed: 1, learner: true, trial: 0, phase: 'iti', t: 0, go: true, pos: 0, D: 150, gain: 10, freq: 0, fShow: 0, ang: 0, tph: 0, shock: 0, hist: [], know: 0, plan: null, bout: 0, vol: 0, volT: 0, clock: 0, last: 0, cells: [], disp: [], seq: [], done: 0, note: '' };
    let seed = 20210929; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, G = () => { let s = 0; for (let k = 0; k < 6; k++) s += R(); return (s - 3) * 1.414; };
    const cells = () => { S.cells = []; const N = 110; while (S.cells.length < N) { const hx = R() < .5 ? -1 : 1, u = R() * 2 - 1, v = R() * 2 - 1; if (u * u + v * v > 1) continue; const x = hx * (.26 + u * .2), y = v * .36 + .02, m = Math.abs(x), reg = m < .16 ? 'Dm' : m > .36 ? 'Dl' : 'Dc', k = R();
        const w = k < .2 ? [1.3, 0, .1, 0, 0] : k < .4 ? [0, 1.3, .1, 0, 0] : k < .56 ? [.1, .1, 1.2, 0, .2] : k < .7 ? [0, 0, 0, 2.2, 0] : k < .88 ? [0, 0, .2, 0, 1.3] : [.2, .2, .2, .2, .2]; S.cells.push({ x, y, reg, w, c: R() * .1, r: .011 + R() * .006, pl: Math.floor(R() * 3) }); } S.disp = S.cells.map(c => c.c); };
    const block = () => { const b = []; for (let k = 0; k < 20; k++) b.push(k < 10); for (let k = 19; k > 0; k--) { const j = Math.floor(R() * (k + 1)), s = b[k]; b[k] = b[j]; b[j] = s; } return b; };
    const reset = () => { S.trial = 0; S.hist = []; S.know = 0; S.seq = []; for (let k = 0; k < 5; k++) S.seq = S.seq.concat(block()); S.done = 0; cells(); iti(); };
    const iti = () => { S.phase = 'iti'; S.t = 0; S.pos = 0; S.plan = null; S.note = ''; };
    const cue = () => { S.phase = 'cue'; S.t = 0; S.pos = 0; S.go = S.seq[S.trial]; const train = S.trial >= 20, pg = .45 + .5 * S.know, pn = .5 - .43 * S.know, will = R() < (S.go ? pg : pn); S.plan = will ? { at: .7 + R() * (S.go ? 2.2 + 3 * (1 - S.know) : 5), f: 4 + R() * 3, dur: 2.5 + R() * 3 } : null; };
    const end = (ok, why) => { const train = S.trial >= 20; S.hist.push({ go: S.go, ok, shock: !ok && train }); S.note = why; if (train) S.know += S.learner ? (ok ? .05 : .09) * (1 - S.know) : (R() < .25 ? .02 : -.01); S.know = cl(S.know, 0, S.learner ? 1 : .14); S.trial++; if (!ok && train) { S.phase = 'shock'; S.t = 0; } else next(); };
    const next = () => { if (S.trial >= 100) { S.phase = 'over'; S.t = 0; } else iti(); };
    const step = dt => { S.clock += dt; S.t += dt; let f = 0;
      if (S.phase === 'iti') { if (S.bout > 0) { S.bout -= dt; f = 4.5; } else if (R() < dt * .05) S.bout = .6 + R() * .8; if (S.t >= 15) cue(); }
      else if (S.phase === 'cue') { const p = S.plan; if (p && S.t >= p.at && S.t < p.at + p.dur) f = p.f; S.pos += f * S.gain * dt;
        if (S.pos >= S.D) { if (S.go) end(true, 'reached red'); else end(false, 'swam into blue'); } else if (S.t >= 10) { if (S.go) end(false, 'still in blue at 10 s'); else end(true, 'stayed in red'); } }
      else if (S.phase === 'shock') { f = 7; if (S.t >= 1) next(); }
      else if (S.phase === 'over') { if (S.t >= 12) reset(); }
      S.freq = f; S.fShow += (f - S.fShow) * Math.min(1, dt * 6); S.tph += TAU * Math.max(f, .4) * dt; const amp = f > 0 ? 26 : 2; S.ang += ((amp * Math.sin(S.tph)) - S.ang) * Math.min(1, dt * 30); S.shock = S.phase === 'shock' ? 1 : Math.max(0, S.shock - dt * 3);
      /* the cells: calcium follows drive with a lag of about a second */ const cueOn = S.phase === 'cue', x = [cueOn && S.go ? 1 : 0, cueOn && !S.go ? 1 : 0, cueOn && f > 0 ? 1 : 0, S.phase === 'shock' ? 1 : 0, f > 0 ? 1 : 0];
      for (const c of S.cells) { let d = .04; for (let k = 0; k < 5; k++) d += c.w[k] * x[k]; c.c += dt * (-c.c / 1.2 + d * .9) + G() * .012 * Math.sqrt(dt * 20); if (c.c < 0) c.c = 0; }
      S.volT += dt; if (S.volT >= .3) { S.volT -= .3; S.vol++; for (let i = 0; i < S.cells.length; i++) S.disp[i] = S.cells[i].c; } };
    const sync = () => { const now = performance.now(); if (!S.last) S.last = now; let dt = Math.min(.25, (now - S.last) / 1000) * S.speed; S.last = now; while (dt > 1e-6) { const h = Math.min(.05, dt); step(h); dt -= h; } };
    reset();
    return { S, sync, reset, skip() { if (S.phase === 'iti') S.t = 14.6; }, rate(go) { const a = S.hist.filter(h => h.go === go).slice(-10); return a.length ? a.filter(h => h.ok).length / a.length : null; } }; })();

  const BLUE = '#2f6fd0', RED = '#d0402c', WHITE = '#eeeeea', mono = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
  let blob = null; const mkBlob = () => { blob = document.createElement('canvas'); blob.width = blob.height = 48; const g = blob.getContext('2d'), gr = g.createRadialGradient(24, 24, 1, 24, 24, 23); gr.addColorStop(0, 'rgba(120,255,150,1)'); gr.addColorStop(.45, 'rgba(60,220,100,.55)'); gr.addColorStop(1, 'rgba(0,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 48, 48); };
  const head = (g, x, y, w, s, r) => { g.fillStyle = '#1b2026'; g.fillRect(x, y, w, 30); g.fillStyle = '#9fb0bd'; g.font = '600 15px ' + mono; g.textAlign = 'left'; g.fillText(s, x + 10, y + 20); if (r) { g.textAlign = 'right'; g.fillStyle = '#6f808d'; g.fillText(r, x + w - 10, y + 20); g.textAlign = 'left'; } };

  /* pane 1: what the tail camera sees, with the tracking drawn over it */
  const paneCam = (g, x, y, w, h) => { const S = RUN.S; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#26282a'; g.fillRect(x, y, w, h); const cx = x + w * .42, top = y + 78;
    g.strokeStyle = '#3b3e41'; g.lineWidth = 2; g.strokeRect(cx - 150, y + 44, 300, h - 60); /* tank walls */
    g.fillStyle = '#c9cccf'; g.fillRect(cx - 62, top - 14, 124, 16); g.fillRect(cx - 62, top - 14, 14, 46); g.fillRect(cx + 48, top - 14, 14, 46); /* the U-shaped metal piece of the harness */
    g.strokeStyle = 'rgba(210,214,218,.5)'; g.lineWidth = 1.5; g.strokeRect(cx - 40, top + 40, 80, 70); /* plastic ceiling over the trunk */
    g.fillStyle = '#e8eaec'; [-1, 1].forEach(s => g.fillRect(cx + s * 74 - 1.5, top + 36, 3, 150)); /* needle electrodes */
    const N = 22, L = 250, pts = []; for (let i = 0; i <= N; i++) { const u = i / N, bend = u < .42 ? 0 : Math.pow((u - .42) / .58, 1.7), a = S.ang * Math.PI / 180 * bend * 1.3; pts.push([cx + Math.sin(a) * L * (u - .42) * (u > .42 ? 1 : 0), top + u * L, 13 * Math.pow(Math.sin(Math.PI * cl(.08 + u * .9, 0, 1)), .7) + 2]); }
    g.fillStyle = '#b9bcbe'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] - p[2], p[1]) : g.moveTo(p[0] - p[2], p[1])); for (let i = N; i >= 0; i--) g.lineTo(pts[i][0] + pts[i][2], pts[i][1]); g.closePath(); g.fill();
    const tl = pts[N]; g.beginPath(); g.moveTo(tl[0], tl[1] - 6); g.lineTo(tl[0] - 20, tl[1] + 34); g.lineTo(tl[0] + 20, tl[1] + 34); g.closePath(); g.fill(); g.fillStyle = '#6f7275'; [-1, 1].forEach(s => { g.beginPath(); g.arc(cx + s * 9, top + 14, 5, 0, 7); g.fill(); });
    /* tracking overlay: fixed line through the head end, fitted line through the tail end */ g.lineWidth = 2; g.strokeStyle = '#35d0ff'; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[0][0], pts[0][1] + L + 30); g.stroke(); const a5 = pts[N - 4], b5 = pts[N]; g.strokeStyle = '#ffd23a'; g.beginPath(); g.moveTo(a5[0] - (b5[0] - a5[0]) * 2.2, a5[1] - (b5[1] - a5[1]) * 2.2); g.lineTo(b5[0] + (b5[0] - a5[0]) * .6, b5[1] + (b5[1] - a5[1]) * .6); g.stroke();
    g.fillStyle = '#35d0ff'; pts.forEach((p, i) => { if (i % 2 === 0) g.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); });
    if (S.shock > 0) { g.fillStyle = 'rgba(255,255,255,' + (.25 + .35 * Math.random()) * S.shock + ')'; g.fillRect(cx - 76, top + 36, 152, 150); }
    g.font = '15px ' + mono; g.fillStyle = '#d7dde2'; const tx = x + w - 212; [['tail angle', (S.ang >= 0 ? '+' : '') + S.ang.toFixed(1) + '°'], ['beat freq', S.fShow.toFixed(1) + ' Hz'], ['gain', S.phase === 'cue' ? '10' : '0'], ['speed', (S.phase === 'cue' ? S.fShow * S.gain : 0).toFixed(0) + ' a.u./s']].forEach((q, k) => { g.fillStyle = '#8796a2'; g.fillText(q[0], tx, y + 66 + k * 46); g.fillStyle = '#e6ebef'; g.font = '600 22px ' + mono; g.fillText(q[1], tx, y + 90 + k * 46); g.font = '15px ' + mono; });
    g.fillStyle = S.phase === 'shock' ? '#ffd23a' : '#4a545c'; g.fillRect(tx, y + 262, 14, 14); g.fillStyle = S.phase === 'shock' ? '#ffd23a' : '#8796a2'; g.fillText('STIM 5 V/cm, 1 s', tx + 22, y + 275);
    g.fillStyle = '#8796a2'; g.font = '13px ' + mono; g.fillText('cyan: head line (fixed)', tx, y + h - 46); g.fillText('yellow: fit to tail end', tx, y + h - 26);
    head(g, x, y, w, 'TAIL CAMERA · IR 850 nm · from above', '100 ms steps'); g.restore(); };

  /* pane 2: the two-photon image, refreshed once per volume */
  const paneScope = (g, x, y, w, h) => { const S = RUN.S; if (!blob) mkBlob(); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#020403'; g.fillRect(x, y, w, h); const cx = x + w * .4, cy = y + h * .54, sc = 370;
    g.strokeStyle = 'rgba(70,160,95,.35)'; g.lineWidth = 1.5; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(cx + s * .26 * sc, cy + .02 * sc, .23 * sc, .4 * sc, 0, 0, 7); g.stroke(); }); g.fillStyle = 'rgba(40,110,60,.10)'; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(cx + s * .26 * sc, cy + .02 * sc, .23 * sc, .4 * sc, 0, 0, 7); g.fill(); });
    const pl = S.vol % 3; S.cells.forEach((c, i) => { if (c.pl !== pl) return; const a = cl(.18 + S.disp[i] * .9, 0, 1), r = c.r * sc * 2.6; g.globalAlpha = a; g.drawImage(blob, cx + c.x * sc - r, cy + c.y * sc - r, r * 2, r * 2); }); g.globalAlpha = 1;
    const ly = y + 30 + ((S.volT / .3) * (h - 30)); g.fillStyle = 'rgba(140,255,170,.10)'; g.fillRect(x, ly, w * .8, 3);
    g.font = '14px ' + mono; g.fillStyle = 'rgba(150,230,170,.8)'; [['Dm', 0], ['Dc', .26], ['Dl', .47]].forEach(q => g.fillText(q[0], cx + q[1] * sc - 8, y + 54)); g.fillStyle = 'rgba(150,230,170,.5)'; g.fillText('midline', cx - 26, y + h - 12); g.strokeStyle = 'rgba(150,230,170,.25)'; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(cx, y + 62); g.lineTo(cx, y + h - 30); g.stroke(); g.setLineDash([]);
    const sb = 100 / 384.9 * (.8 * sc * 1.08); g.fillStyle = '#d7f5df'; g.fillRect(x + 18, y + h - 22, sb, 3); g.fillText('100 µm', x + 18, y + h - 30);
    const tx = x + w - 186; g.font = '15px ' + mono; [['plane', (pl + 1) + ' / 3'], ['spacing', '16 µm'], ['volume', (S.vol % 100000) + ''], ['rate', '≈3.3 vol/s'], ['laser', '890 nm'], ['field', '385 µm']].forEach((q, k) => { g.fillStyle = '#5f8a6c'; g.fillText(q[0], tx, y + 62 + k * 44); g.fillStyle = '#d7f5df'; g.font = '600 19px ' + mono; g.fillText(q[1], tx, y + 84 + k * 44); g.font = '15px ' + mono; });
    head(g, x, y, w, 'TWO-PHOTON · dorsal telencephalon', 'through the skull'); g.restore(); };

  /* pane 3: the virtual track, as sent to the four displays */
  const track = (g, x, y, w, h, S, alpha) => { const cue = S.phase === 'cue' || S.phase === 'shock', nearC = !cue ? WHITE : S.go ? BLUE : RED, farC = !cue ? WHITE : S.go ? RED : BLUE, ppu = w / 330, fx = x + w * .25, bx = fx + (S.D - S.pos) * ppu; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = nearC; g.fillRect(x, y, w, h); if (bx < x + w) { g.fillStyle = farC; g.fillRect(Math.max(x, bx), y, x + w - Math.max(x, bx), h); } const pitch = 34 * ppu, off = (S.pos * ppu) % pitch; g.fillStyle = '#0b0b0b'; for (let sx = x - off; sx < x + w; sx += pitch) g.fillRect(sx, y, pitch * .34, h); g.restore(); return { fx, bx }; };
  const paneVR = (g, x, y, w, h) => { const S = RUN.S; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#0d1014'; g.fillRect(x, y, w, h); const T = track(g, x + 20, y + 52, w - 40, 150, S), fx = T.fx, fy = y + 127;
    g.fillStyle = '#111'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.ellipse(fx, fy, 30, 11, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(fx - 26, fy); g.lineTo(fx - 50, fy - 12 + S.ang * .3); g.lineTo(fx - 50, fy + 12 + S.ang * .3); g.closePath(); g.fill(); g.stroke();
    g.font = '15px ' + mono; g.fillStyle = '#8796a2'; g.fillText('swim direction →   scenery shifts back on all four displays', x + 20, y + 224);
    const cue = S.phase === 'cue'; g.font = '600 24px ' + mono; g.fillStyle = '#e6ebef'; g.fillText(S.phase === 'iti' ? 'INTERVAL  white · tail feedback off' : S.phase === 'over' ? 'SESSION OVER' : S.go ? 'GO     blue here · red ahead' : 'NOGO   red here · blue ahead', x + 20, y + 268);
    g.font = '15px ' + mono; g.fillStyle = '#8796a2'; g.fillText(S.phase === 'iti' ? 'next trial in ' + Math.max(0, 15 - S.t).toFixed(1) + ' s' : cue ? (S.go ? 'must reach red within 10 s' : 'must stay in red for 10 s') + ' · closed loop, gain 10' : S.phase === 'shock' ? 'failure: ' + S.note + ' → stimulus' : '', x + 20, y + 294);
    const lim = S.phase === 'iti' ? 15 : 10, fr = S.phase === 'iti' || cue ? cl(S.t / lim, 0, 1) : 1; g.fillStyle = '#1b2026'; g.fillRect(x + 20, y + 316, w - 40, 14); g.fillStyle = cue ? '#e6ebef' : '#52606b'; g.fillRect(x + 20, y + 316, (w - 40) * fr, 14); g.fillStyle = '#8796a2'; g.fillText('0', x + 20, y + 352); g.textAlign = 'right'; g.fillText(lim + ' s', x + w - 20, y + 352); g.textAlign = 'left';
    g.fillText('distance ' + S.pos.toFixed(0) + ' / ' + S.D + ' a.u.   (speed = tail-beat frequency × gain)', x + 20, y + 382);
    head(g, x, y, w, 'VIRTUAL TRACK → LCD left · right · front · bottom', ''); g.restore(); };

  /* pane 4: the session so far */
  const paneLog = (g, x, y, w, h) => { const S = RUN.S; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#0d1014'; g.fillRect(x, y, w, h); const n = Math.min(100, S.trial + (S.phase === 'over' ? 0 : 1));
    g.font = '600 26px ' + mono; g.fillStyle = '#e6ebef'; g.fillText('trial ' + n + ' / 100', x + 20, y + 68); g.font = '15px ' + mono; g.fillStyle = S.trial < 20 ? '#8fc2ff' : '#ffd23a'; g.fillText(S.trial < 20 ? 'ADAPTATION · no stimulus is given' : 'TRAINING · failure brings the stimulus', x + 20, y + 94);
    const gx = x + 20, gy = y + 116, cw = 28.5, chh = 26; for (let k = 0; k < 100; k++) { const cxx = gx + (k % 20) * cw, cyy = gy + Math.floor(k / 20) * (chh + 6), hh = S.hist[k]; g.fillStyle = hh ? (hh.ok ? '#3fae5a' : hh.shock ? '#ffd23a' : '#5a646c') : '#151a1f'; g.fillRect(cxx, cyy, cw - 5, chh); g.fillStyle = S.seq[k] ? BLUE : RED; g.fillRect(cxx, cyy + chh - 5, cw - 5, 5); if (k === S.trial && S.phase !== 'over') { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(cxx - 1.5, cyy - 1.5, cw - 2, chh + 3); } }
    g.fillStyle = '#6f808d'; g.font = '13px ' + mono; g.fillText('1–20 adaptation', gx, gy + 5 * (chh + 6) + 10); g.fillText('green safe · yellow stimulus · grey failed (no stimulus) · foot = GO/NOGO', gx, gy + 5 * (chh + 6) + 30);
    const rg = RUN.rate(true), rn = RUN.rate(false), bar = (lab, v, yy, col) => { g.fillStyle = '#8796a2'; g.font = '15px ' + mono; g.fillText(lab, x + 20, yy); g.fillStyle = '#1b2026'; g.fillRect(x + 250, yy - 13, 280, 14); if (v != null) { g.fillStyle = col; g.fillRect(x + 250, yy - 13, 280 * v, 14); g.fillStyle = '#e6ebef'; g.fillText(Math.round(v * 100) + '%', x + 544, yy); } g.strokeStyle = '#8796a2'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 250 + 224, yy - 17); g.lineTo(x + 250 + 224, yy + 5); g.stroke(); };
    bar('GO safe, last 10', rg, y + h - 58, BLUE); bar('NOGO safe, last 10', rn, y + h - 30, RED); g.fillStyle = '#6f808d'; g.font = '12px ' + mono; g.fillText('80% (2021 criterion)', x + 250 + 150, y + h - 78);
    const mm = Math.floor(S.clock / 60), ss = Math.floor(S.clock % 60); head(g, x, y, w, 'SESSION', 'T+' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0') + (S.speed > 1 ? '  ×' + S.speed : '')); g.restore(); };

  EX.live = L => ({ W: 1280, H: 800, live: true, step() { RUN.sync(); },
    draw(g, W, H) { paneCam(g, 0, 0, 640, 400); paneScope(g, 640, 0, 640, 400); paneVR(g, 0, 400, 640, 400); paneLog(g, 640, 400, 640, 400); g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.moveTo(640, 0); g.lineTo(640, 800); g.moveTo(0, 400); g.lineTo(1280, 400); g.stroke(); },
    controls: [{ t: 'choice', options: ['Real time', '×5', '×25'], get: () => RUN.S.speed === 1 ? 0 : RUN.S.speed === 5 ? 1 : 2, set: k => { RUN.S.speed = [1, 5, 25][k]; } }, { t: 'btn', label: 'Skip the interval', fn: () => RUN.skip() },
      { t: 'choice', options: ['A fish that learns', 'One that does not'], get: () => RUN.S.learner ? 0 : 1, set: k => { RUN.S.learner = k === 0; RUN.reset(); } }, { t: 'btn', label: 'New session', fn: () => RUN.reset() }],
    readout: () => { const S = RUN.S; return (S.phase === 'iti' ? 'Interval: white screens, feedback off. ' : S.phase === 'cue' ? (S.go ? 'GO trial: the fish is in blue and must reach red. ' : 'NOGO trial: the fish is in red and must stay. ') : S.phase === 'shock' ? 'Failure: the stimulus is on for one second. ' : 'Session over; a new one begins shortly. ') + 'Trial ' + Math.min(100, S.trial + 1) + ' of 100. The fish and its signals are simulated; the protocol and the apparatus are the published ones.'; } });
  EX.live.track = track;
})();
