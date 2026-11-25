/* exhibits.js: the working boards. Each returns { W, H, step(dt), draw(g,W,H), controls, readout, pointer }.
   Boards marked REAL plot the published recordings (Isomura, Kotani, Jimbo & Friston 2023; data from the authors' public repository). The rest are toys with chosen settings. */
(() => {
  const D = window.LAB_DATA, EX = window.LabExhibits = {};
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sig = x => 1 / (1 + Math.exp(-x));
  const S = D.sample, sBits = b64(S.s), oBits = b64(S.o), xQ = b64(S.x), xpQ = b64(S.xp), raw = b64(S.raw);
  const srcAt = t => [sBits[t] >> 7 & 1, sBits[t] >> 6 & 1], stimAt = (t, i) => oBits[t * 4 + (i >> 3)] >> (7 - (i & 7)) & 1;
  const G1 = new Set(S.g1), G2 = new Set(S.g2);
  window.LabSample = { srcAt, stimAt, raw, G1, G2 };

  /* drawing kit */
  const kit = L => { const P = () => L.pal, K = {
    P, bg(g, W, H) { g.fillStyle = P().paper; g.fillRect(0, 0, W, H); },
    t(g, s, x, y, o) { o = o || {}; g.font = (o.w || 400) + ' ' + (o.s || 26) + 'px ' + (o.d ? P().display : P().body); g.fillStyle = o.c || P().ink; g.textAlign = o.a || 'left'; g.textBaseline = o.b || 'alphabetic'; g.fillText(s, x, y); },
    line(g, pts, c, w, dash) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = c; g.lineWidth = w || 3; g.setLineDash(dash || []); g.lineJoin = 'round'; g.stroke(); g.setLineDash([]); },
    band(g, up, lo, c, a) { g.beginPath(); up.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); for (let i = lo.length - 1; i >= 0; i--) g.lineTo(lo[i][0], lo[i][1]); g.closePath(); g.globalAlpha = a || .18; g.fillStyle = c; g.fill(); g.globalAlpha = 1; },
    /* axes: returns X(), Y() */
    plot(g, b, xr, yr, o) { o = o || {}; const X = v => b.x + (v - xr[0]) / (xr[1] - xr[0]) * b.w, Y = v => b.y + b.h - (v - yr[0]) / (yr[1] - yr[0]) * b.h;
      g.strokeStyle = P().rule; g.lineWidth = 1.5; (o.yt || []).forEach(v => { g.beginPath(); g.moveTo(b.x, Y(v)); g.lineTo(b.x + b.w, Y(v)); g.stroke(); K.t(g, o.yf ? o.yf(v) : String(v), b.x - 10, Y(v), { a: 'right', b: 'middle', s: 22, c: P().soft }); });
      (o.xt || []).forEach(v => { g.beginPath(); g.moveTo(X(v), b.y + b.h); g.lineTo(X(v), b.y + b.h + 8); g.stroke(); K.t(g, String(v), X(v), b.y + b.h + 32, { a: 'center', s: 22, c: P().soft }); });
      g.strokeStyle = P().soft; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.stroke();
      if (o.xl) K.t(g, o.xl, b.x + b.w / 2, b.y + b.h + 64, { a: 'center', s: 24, c: P().soft });
      if (o.yl) { g.save(); g.translate(b.x - 74, b.y + b.h / 2); g.rotate(-Math.PI / 2); K.t(g, o.yl, 0, 0, { a: 'center', s: 24, c: P().soft }); g.restore(); }
      return { X, Y }; },
    key(g, items, x, y) { items.forEach(it => { g.fillStyle = it[1]; g.fillRect(x, y - 14, 34, 6); K.t(g, it[0], x + 44, y - 3, { s: 22, c: P().soft }); x += 60 + g.measureText(it[0]).width; }); },
    rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); } };
    return K; };
  window.LabKit = kit;

  /* ============ 1. inference: a lamp behind a screen (toy) ============ */
  EX.infer = L => { const K = kit(L), R = rng(11); let on = R() < .5, reads = [], lift = false, lo = 0;
    const take = n => { for (let k = 0; k < n; k++) { const r = R() < (on ? .75 : .25) ? 1 : 0; reads.push(r); lo += r ? Math.log(3) : -Math.log(3); L.click(r ? 1200 : 500, .03); } if (reads.length > 60) reads = reads.slice(-60); };
    return { W: 960, H: 560,
      draw(g, W, H) { const P = K.P(); K.bg(g, W, H);
        /* the lamp and screen */
        g.fillStyle = P.paper2; g.fillRect(40, 40, 300, 300); const glow = lift ? (on ? 1 : .08) : 0;
        g.beginPath(); g.arc(190, 170, 62, 0, 7); g.fillStyle = lift ? (on ? P.shu : P.rule) : P.rule; g.globalAlpha = lift ? 1 : .5; g.fill(); g.globalAlpha = 1;
        if (glow > .5) { g.beginPath(); g.arc(190, 170, 96, 0, 7); g.strokeStyle = P.shu; g.globalAlpha = .3; g.lineWidth = 14; g.stroke(); g.globalAlpha = 1; }
        if (!lift) { g.fillStyle = P.ink; g.globalAlpha = .86; g.fillRect(40, 40, 300, 300); g.globalAlpha = 1; K.t(g, '?', 190, 215, { a: 'center', s: 130, c: P.paper, d: 1 }); }
        K.t(g, lift ? (on ? 'the lamp was ON' : 'the lamp was OFF') : 'a lamp, hidden', 190, 378, { a: 'center', s: 26, c: P.soft });
        /* readings */
        K.t(g, 'What the sensor reported', 390, 66, { s: 26, c: P.soft }); reads.forEach((r, i) => { const x = 392 + (i % 20) * 27, y = 86 + Math.floor(i / 20) * 34; g.fillStyle = r ? P.shu : P.rule; g.fillRect(x, y, 21, 26); });
        K.t(g, 'right 3 times in 4', 390, 218, { s: 22, c: P.soft });
        /* belief */
        const p = sig(lo); K.t(g, 'Belief that the lamp is on', 390, 280, { s: 26, c: P.soft }); g.fillStyle = P.paper2; g.fillRect(390, 296, 520, 44); g.fillStyle = P.ai; g.fillRect(390, 296, 520 * p, 44); K.t(g, (p * 100).toFixed(p > .995 || p < .005 ? 1 : 0) + '%', 390 + clamp(520 * p, 60, 440), 328, { a: 'center', s: 28, c: p > .12 ? P.paper : P.ink, w: 700 });
        /* log-odds ruler */
        K.t(g, 'The same belief as a running sum', 40, 440, { s: 26, c: P.soft }); const x0 = 475, sc = 26; g.strokeStyle = P.soft; g.lineWidth = 2; g.beginPath(); g.moveTo(60, 490); g.lineTo(900, 490); g.stroke(); for (let k = -15; k <= 15; k += 5) { g.beginPath(); g.moveTo(x0 + k * sc, 482); g.lineTo(x0 + k * sc, 498); g.stroke(); K.t(g, (k > 0 ? '+' : '') + k, x0 + k * sc, 528, { a: 'center', s: 22, c: P.soft }); }
        const xx = x0 + clamp(lo, -15.5, 15.5) * sc; g.fillStyle = P.shu; g.beginPath(); g.moveTo(xx, 488); g.lineTo(xx - 12, 462); g.lineTo(xx + 12, 462); g.fill(); },
      controls: [{ t: 'btn', label: 'Take one reading', fn: () => take(1) }, { t: 'btn', label: 'Take ten', fn: () => take(10) }, { t: 'toggle', label: 'Lift the screen', get: () => lift, set: v => { lift = v; } }, { t: 'btn', label: 'Hide a new lamp', fn: () => { on = R() < .5; reads = []; lo = 0; lift = false; } }],
      readout: () => reads.length ? 'Readings: ' + reads.length + '. Each “on” adds ln 3 ≈ 1.10 to the sum and each “off” takes 1.10 away. Sum now ' + (lo >= 0 ? '+' : '') + lo.toFixed(2) + ', which is a belief of ' + (sig(lo) * 100).toFixed(1) + '%.' : 'Nothing read yet. The belief starts at 50%: no reason to prefer either.' }; };

  /* ============ 2. free energy: a bound you can slide along (toy) ============ */
  EX.free = L => { const K = kit(L); let q = .5, prior = .5, o = 1;
    const joint = () => { const l1 = o ? .75 : .25, l0 = o ? .25 : .75; return [prior * l1, (1 - prior) * l0]; }, F = (q, j) => (q > 0 ? q * Math.log(q / j[0]) : 0) + (q < 1 ? (1 - q) * Math.log((1 - q) / j[1]) : 0);
    return { W: 960, H: 600,
      draw(g, W, H) { const P = K.P(), j = joint(), ev = j[0] + j[1], sur = -Math.log(ev), post = j[0] / ev; K.bg(g, W, H);
        const b = { x: 120, y: 50, w: 790, h: 400 }, A = K.plot(g, b, [0, 1], [0, 3], { xt: [0, .25, .5, .75, 1], yt: [0, 1, 2, 3], xl: 'your belief that the lamp is on', yl: 'nats' });
        const pts = []; for (let k = 1; k < 200; k++) { const v = k / 200; pts.push([A.X(v), A.Y(Math.min(3, F(v, j)))]); } K.line(g, pts, P.ai, 4);
        K.line(g, [[b.x, A.Y(sur)], [b.x + b.w, A.Y(sur)]], P.shu, 3, [10, 8]); K.t(g, 'surprise  −ln p(reading) = ' + sur.toFixed(2), b.x + b.w - 8, A.Y(sur) + 30, { a: 'right', s: 23, c: P.shu });
        K.t(g, 'free energy F', A.X(.06), A.Y(Math.min(2.9, F(.06, j))) - 12, { s: 23, c: P.ai });
        const f = F(clamp(q, .001, .999), j), x = A.X(q); g.strokeStyle = P.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x, A.Y(sur)); g.lineTo(x, A.Y(Math.min(3, f))); g.stroke(); g.fillStyle = P.ink; g.beginPath(); g.arc(x, A.Y(Math.min(3, f)), 10, 0, 7); g.fill();
        if (f - sur > .06) K.t(g, 'gap ' + (f - sur).toFixed(2), x + (q > .7 ? -18 : 18), A.Y(Math.min(3, f)) - 16, { a: q > .7 ? 'right' : 'left', s: 23 });
        g.fillStyle = P.moss; g.beginPath(); g.moveTo(A.X(post), b.y + b.h); g.lineTo(A.X(post) - 11, b.y + b.h + 20); g.lineTo(A.X(post) + 11, b.y + b.h + 20); g.fill();
        K.t(g, 'the sensor read ' + (o ? '“on”' : '“off”') + ' once; Bayes’ rule lands at the green mark', 120, 575, { s: 23, c: P.soft }); },
      pointer(x, y) { if (y > 30 && y < 480) q = clamp((x - 120) / 790, .01, .99); },
      controls: [{ t: 'slider', label: 'Your belief', min: 1, max: 99, get: () => Math.round(q * 100), set: v => { q = v / 100; }, fmt: v => v + '%' }, { t: 'choice', options: ['Prior 20%', 'Prior 50%', 'Prior 80%'], get: () => [.2, .5, .8].indexOf(prior), set: k => { prior = [.2, .5, .8][k]; } }, { t: 'choice', options: ['Reading “on”', 'Reading “off”'], get: () => 1 - o, set: k => { o = 1 - k; } }],
      readout() { const j = joint(), ev = j[0] + j[1], f = F(q, j); return 'F = ' + f.toFixed(3) + ' nats. Surprise = ' + (-Math.log(ev)).toFixed(3) + '. The gap, ' + (f + Math.log(ev)).toFixed(3) + ', is how far your belief is from the exact answer (' + (j[0] / ev * 100).toFixed(0) + '%). It is never negative, so pushing F down does two jobs at once.'; } }; };

  /* ============ 3. the mixing: two sources, thirty-two electrodes (the protocol's own rule) ============ */
  EX.mix = L => { const K = kit(L), R = rng(5); let s = [1, 0], o = new Array(32).fill(0), mix = 1, auto = true, acc = 0, n = 0, tally = [[0, 0, 0, 0], [0, 0, 0, 0]], cnt = [0, 0, 0, 0], show = true;
    const pm = () => [0, .25, .5][mix], draw1 = () => { s = [R() < .5 ? 1 : 0, R() < .5 ? 1 : 0]; const m = pm(), st = s[0] * 2 + s[1]; cnt[st]++; let a = 0, b = 0; for (let i = 0; i < 32; i++) { const follow = i < 16 ? (R() < m ? 1 : 0) : (R() < m ? 0 : 1); o[i] = s[follow]; if (i < 16) a += o[i]; else b += o[i]; } tally[0][st] += a; tally[1][st] += b; n++; L.click(700, .02); };
    draw1();
    return { W: 960, H: 600, live: false,
      step(dt) { if (!auto) return false; acc += dt; if (acc > 1) { acc = 0; draw1(); return true; } return false; },
      draw(g, W, H) { const P = K.P(); K.bg(g, W, H);
        [0, 1].forEach(k => { const x = 150 + k * 420, c = k ? P.ai : P.shu; g.beginPath(); g.arc(x + 120, 86, 44, 0, 7); g.fillStyle = show ? (s[k] ? c : P.paper2) : P.ink; g.fill(); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); K.t(g, show ? (s[k] ? 'ON' : 'off') : '?', x + 120, 96, { a: 'center', s: 28, c: show ? (s[k] ? P.paper : P.soft) : P.paper, w: 700 }); K.t(g, 'hidden source ' + (k + 1), x + 120, 28, { a: 'center', s: 24, c: P.soft }); });
        /* wires */
        g.lineWidth = 1.5; for (let i = 0; i < 32; i++) { const ex = 76 + (i % 16) * 52 + (i < 16 ? 0 : 0), ey = i < 16 ? 262 : 372; g.strokeStyle = P.rule; g.beginPath(); g.moveTo(270, 130); g.lineTo(ex + 18, ey); g.moveTo(690, 130); g.lineTo(ex + 18, ey); g.stroke(); }
        for (let i = 0; i < 32; i++) { const x = 76 + (i % 16) * 52, y = i < 16 ? 262 : 372; g.fillStyle = o[i] ? P.ink : P.paper2; g.fillRect(x, y, 36, 36); g.strokeStyle = i < 16 ? P.shu : P.ai; g.lineWidth = 3; g.strokeRect(x, y, 36, 36); }
        const m = pm(); K.t(g, 'electrodes 1–16: follow source 1 ' + Math.round((1 - m) * 100) + '% of the time', 76, 246, { s: 23, c: P.shu }); K.t(g, 'electrodes 17–32: follow source 2 ' + Math.round((1 - m) * 100) + '% of the time', 76, 440, { s: 23, c: P.ai });
        /* tally */
        K.t(g, 'Share of each group pulsed, by what the sources were doing', 76, 490, { s: 23, c: P.soft }); ['both on', '1 only', '2 only', 'neither'].forEach((lab, k) => { const st = [3, 2, 1, 0][k], x = 76 + k * 215; K.t(g, lab, x, 528, { s: 23 }); const a = cnt[st] ? tally[0][st] / cnt[st] / 16 : 0, b = cnt[st] ? tally[1][st] / cnt[st] / 16 : 0; g.fillStyle = P.shu; g.fillRect(x, 540, 120 * a, 14); g.fillStyle = P.ai; g.fillRect(x, 562, 120 * b, 14); if (cnt[st]) { K.t(g, Math.round(a * 100) + '%', x + 120 * a + 8, 554, { s: 19, c: P.soft }); K.t(g, Math.round(b * 100) + '%', x + 120 * b + 8, 576, { s: 19, c: P.soft }); } }); },
      controls: [{ t: 'btn', label: 'One more second', fn: () => draw1() }, { t: 'toggle', label: 'Run at 1 per second', get: () => auto, set: v => { auto = v; } }, { t: 'toggle', label: 'Show the sources', get: () => show, set: v => { show = v; } }, { t: 'choice', options: ['0% mix', '25% mix (the experiment)', '50% mix'], get: () => mix, set: k => { mix = k; tally = [[0, 0, 0, 0], [0, 0, 0, 0]]; cnt = [0, 0, 0, 0]; n = 0; draw1(); } }],
      readout: () => n + ' patterns so far. A black square is an electrode that fired a pulse this second. Hide the sources and try to say which were on: you can, roughly, by counting each row. At 50% mix the rows carry no clue at all.' }; };

  /* ============ 4. a month in the warm: the culture growing over the electrodes (toy, drawn to scale) ============ */
  EX.grow = L => { const K = kit(L), R = rng(3), N = 520, cells = [], F = 2.25; let day = 21, t = 0, burst = -9, nextB = 2;
    for (let i = 0; i < N; i++) { const br = []; const nb = 2 + Math.floor(R() * 3); for (let b = 0; b < nb; b++) { let a = R() * 6.283, x = 0, y = 0; const seg = [[0, 0]]; const ln = 6 + Math.floor(R() * 10); for (let s = 0; s < ln; s++) { a += (R() - .5) * 1.1; x += Math.cos(a) * .05; y += Math.sin(a) * .05; seg.push([x, y]); } br.push(seg); } cells.push({ x: R() * F, y: R() * F, br, ph: R(), glia: R() < .35, f: -9 }); }
    return { W: 960, H: 600, live: true,
      step(dt) { t += dt; const sync = clamp((day - 7) / 14, 0, 1); if (t > nextB) { burst = t; nextB = t + (day < 5 ? 99 : 1.2 + (1 - sync) * 2 + Math.sin(t) * .4); if (day >= 5) L.click(300, .015); }
        cells.forEach(c => { if (c.glia || day < 3) return; if (Math.random() < dt * (.15 + .5 * (1 - sync)) * clamp(day / 10, 0, 1)) c.f = t; if (sync > 0 && t - burst < .12 && Math.random() < sync * .6) c.f = t; }); },
      draw(g, W, H) { const P = K.P(), s = 520 / F, ox = 40, oy = 40; K.bg(g, W, H); g.fillStyle = P.night ? '#0a1014' : '#dfe6df'; g.fillRect(ox, oy, 520, 520);
        const grow = clamp(day / 21, 0, 1);
        g.lineWidth = 1; cells.forEach(c => { const x = ox + c.x * s, y = oy + c.y * s; if (day >= 1) { g.strokeStyle = P.ink; g.globalAlpha = .22; c.br.forEach(seg => { const n = Math.max(1, Math.floor(seg.length * grow)); g.beginPath(); for (let k = 0; k < n; k++) { const px = x + seg[k][0] * s, py = y + seg[k][1] * s; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }); g.globalAlpha = 1; } });
        /* electrodes: 50 µm squares on a 250 µm pitch, centred */
        const e0 = (F - 7 * .25) / 2; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const x = ox + (e0 + c * .25) * s, y = oy + (e0 + r * .25) * s, w = .05 * s; g.fillStyle = P.night ? '#000' : '#1d1d1d'; g.fillRect(x - w / 2, y - w / 2, w, w); }
        cells.forEach(c => { const x = ox + c.x * s, y = oy + c.y * s, fl = clamp(1 - (t - c.f) / .25, 0, 1); g.beginPath(); g.arc(x, y, c.glia ? 2.2 : 3.2, 0, 7); g.fillStyle = c.glia ? P.soft : (fl > 0 ? P.shu : P.ai); g.globalAlpha = c.glia ? .5 : .55 + .45 * fl; g.fill(); if (fl > 0 && !c.glia) { g.beginPath(); g.arc(x, y, 3 + 9 * (1 - fl), 0, 7); g.strokeStyle = P.shu; g.globalAlpha = fl * .7; g.lineWidth = 2; g.stroke(); } g.globalAlpha = 1; });
        g.fillStyle = P.ink; g.fillRect(ox + 20, oy + 490, .5 * s, 5); K.t(g, '0.5 mm', ox + 20, oy + 480, { s: 22 });
        K.t(g, 'Day ' + day, 600, 92, { s: 64, d: 1 }); K.t(g, 'in vitro', 600, 128, { s: 26, c: P.soft });
        const stage = day < 1 ? ['Just plated.', 'Round cells settle on', 'the coated glass.'] : day < 5 ? ['First neurites.', 'Each cell sends out', 'thin feelers.'] : day < 10 ? ['Wiring up.', 'Synapses form. Cells', 'fire alone, at random.'] : day < 18 ? ['First bursts.', 'Now and then the whole', 'dish fires together.'] : ['A mature network.', 'Regular bursts sweep', 'the dish. Ready to record.'];
        K.t(g, stage[0], 600, 200, { s: 30, w: 700 }); K.t(g, stage[1], 600, 240, { s: 25, c: P.soft }); K.t(g, stage[2], 600, 274, { s: 25, c: P.soft });
        K.key(g, [['neuron', P.ai]], 600, 360); K.key(g, [['firing', P.shu]], 600, 398); K.key(g, [['glia (support cell)', P.soft]], 600, 436); g.fillStyle = P.night ? '#000' : '#1d1d1d'; g.fillRect(600, 458, 14, 14); K.t(g, 'electrode, 50 µm', 644, 472, { s: 22, c: P.soft });
        K.t(g, 'Recordings were made', 600, 524, { s: 22, c: P.soft }); K.t(g, 'between day 18 and day 83.', 600, 552, { s: 22, c: P.soft }); },
      controls: [{ t: 'slider', label: 'Days since plating', min: 0, max: 40, get: () => day, set: v => { day = v; nextB = t + .5; } }],
      readout: () => 'Drawn to scale: the 8 × 8 grid is 1.75 mm across. Only a sample of cells is shown; the real dish was seeded with 500,000. The positions and firing are invented; the electrode sizes are from the paper and the stages are the usual course of such cultures.' }; };

  /* ============ 5. one pulse, and the 20 ms that are counted (toy) ============ */
  EX.mea = L => { const K = kit(L), R = rng(9); const stimSet = new Set(); while (stimSet.size < 32) stimSet.add(Math.floor(R() * 64)); let fired = -1, t = 9, spikes = [], count = 0;
    const zap = e => { fired = e; t = 0; spikes = []; const ex = e % 8, ey = e >> 3; for (let i = 0; i < 64; i++) { const d = Math.hypot(i % 8 - ex, (i >> 3) - ey), n = Math.round(R() * 5 * Math.exp(-d / 3.2)); for (let k = 0; k < n; k++) spikes.push({ e: i, ms: 1.5 + d * 1.2 + R() * (k ? 26 : 5) + (k ? 6 : 0) }); } count = spikes.filter(s => s.ms >= 10 && s.ms <= 30).length; L.tone(180, .08, .05); };
    return { W: 960, H: 600, live: true,
      step(dt) { if (t < 9) { const before = t; t += dt * .6; spikes.forEach(s => { if (s.ms / 40 * 2.2 > before && s.ms / 40 * 2.2 <= t) L.click(1000, .025); }); } },
      draw(g, W, H) { const P = K.P(), ms = t / 2.2 * 40; K.bg(g, W, H); K.t(g, 'The 8 × 8 grid, magnified', 40, 40, { s: 23, c: P.soft });
        for (let i = 0; i < 64; i++) { const x = 60 + (i % 8) * 50, y = 64 + (i >> 3) * 50, st = stimSet.has(i); g.fillStyle = P.paper2; g.fillRect(x, y, 40, 40); if (st) { g.strokeStyle = P.moss; g.lineWidth = 3; g.strokeRect(x, y, 40, 40); }
          const lit = spikes.filter(s => s.e === i && s.ms <= ms && ms - s.ms < 4).length; if (lit) { g.fillStyle = P.shu; g.globalAlpha = clamp(.4 + lit * .3, 0, 1); g.fillRect(x, y, 40, 40); g.globalAlpha = 1; } if (i === fired && ms < 3) { g.fillStyle = P.ink; g.fillRect(x, y, 40, 40); } }
        g.strokeStyle = P.moss; g.lineWidth = 3; g.strokeRect(60, 478, 26, 26); K.t(g, 'can send a pulse (32 of them)', 98, 500, { s: 22, c: P.soft }); g.fillStyle = P.paper2; g.fillRect(60, 520, 26, 26); K.t(g, 'listens only', 98, 542, { s: 22, c: P.soft });
        /* timeline */
        const x0 = 520, w = 400, X = v => x0 + v / 40 * w; K.t(g, 'After the pulse', x0, 60, { s: 23, c: P.soft }); g.fillStyle = P.rule; g.fillRect(X(0), 80, X(10) - X(0), 330); g.fillStyle = P.moss; g.globalAlpha = .2; g.fillRect(X(10), 80, X(30) - X(10), 330); g.globalAlpha = 1;
        K.t(g, 'ignored', X(5), 104, { a: 'center', s: 20, c: P.soft }); K.t(g, 'counted', X(20), 104, { a: 'center', s: 20, c: P.moss, w: 700 });
        spikes.forEach(s => { if (s.ms > ms || s.ms > 40) return; const y = 118 + s.e * 4.5; g.fillStyle = s.ms >= 10 && s.ms <= 30 ? P.shu : P.soft; g.fillRect(X(s.ms) - 1.5, y, 3, 9); });
        if (t < 2.2) { g.strokeStyle = P.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(X(ms), 80); g.lineTo(X(ms), 410); g.stroke(); }
        [0, 10, 20, 30, 40].forEach(v => K.t(g, v + '', X(v), 440, { a: 'center', s: 22, c: P.soft })); K.t(g, 'milliseconds (slowed 600 times)', x0 + w / 2, 474, { a: 'center', s: 22, c: P.soft });
        K.t(g, fired < 0 ? 'Select a green-edged electrode.' : 'Spikes counted: ' + (t > 1.7 ? count : '…'), x0, 540, { s: 30, w: 700 }); },
      pointer(x, y, k) { if (k !== 'down') return; const c = Math.floor((x - 60) / 50), r = Math.floor((y - 64) / 50); if (c >= 0 && c < 8 && r >= 0 && r < 8) { const e = r * 8 + c; if (stimSet.has(e)) zap(e); } },
      controls: [{ t: 'btn', label: 'Pulse one at random', fn: () => { const a = [...stimSet]; zap(a[Math.floor(Math.random() * 32)]); } }],
      readout: () => 'One pulse is 1 volt for a fraction of a millisecond. Spikes in the first 10 ms are mostly cells the pulse hit directly, so they are left out. The count from 10 to 30 ms is taken as the network’s reply. In the experiment up to 32 electrodes pulse together; this board fires one so you can follow it.' }; };

  /* ============ 6. from a wobbling voltage to a list of spikes (toy) ============ */
  EX.scope = L => { const K = kit(L), R = rng(21), N = 1200; let band = false, thr = false, t = 0; const rawS = new Float32Array(N), filt = new Float32Array(N), sp = [];
    const make = () => { sp.length = 0; let ph = R() * 6; const times = []; for (let k = 0; k < 9; k++) times.push(60 + Math.floor(R() * (N - 120))); for (let i = 0; i < N; i++) { const noise = (R() + R() + R() - 1.5) * 9, drift = 46 * Math.sin(i / 190 + ph) + 20 * Math.sin(i / 47 + 1); let s = 0; times.forEach(tt => { const d = i - tt; if (d >= 0 && d < 14) s += -62 * Math.exp(-d * d / 9) + (d > 4 ? 22 * Math.exp(-(d - 8) * (d - 8) / 14) : 0); }); filt[i] = noise + s; rawS[i] = filt[i] + drift; }
      let m = 0, v = 0; for (let i = 0; i < N; i++) m += filt[i]; m /= N; for (let i = 0; i < N; i++) v += (filt[i] - m) * (filt[i] - m); const sd = Math.sqrt(v / N); make.sd = sd; for (let i = 2; i < N - 2; i++) if (filt[i] < -4 * sd && filt[i] <= filt[i - 1] && filt[i] <= filt[i + 1] && (!sp.length || i - sp[sp.length - 1] > 8)) sp.push(i); };
    make();
    return { W: 960, H: 560, live: true,
      step(dt) { const b = t; t = (t + dt * 260) % N; if (thr) sp.forEach(i => { if (i > b && i <= t) L.click(1100, .04); }); },
      draw(g, W, H) { const P = K.P(), src = band ? filt : rawS, x0 = 60, w = 840, cy = 250, sc = 1.9; g.fillStyle = P.night ? '#060c0a' : '#0d1a16'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,200,160,.14)'; g.lineWidth = 1; for (let k = 0; k <= 10; k++) { g.beginPath(); g.moveTo(x0 + k * w / 10, 40); g.lineTo(x0 + k * w / 10, 460); g.stroke(); } for (let k = 0; k <= 6; k++) { g.beginPath(); g.moveTo(x0, 40 + k * 70); g.lineTo(x0 + w, 40 + k * 70); g.stroke(); }
        g.beginPath(); for (let i = 0; i < N; i++) { const x = x0 + i / N * w, y = clamp(cy - src[i] * sc, 42, 458); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = '#7ff0b4'; g.lineWidth = 2; g.stroke();
        if (thr) { const y = cy + 4 * make.sd * sc; g.strokeStyle = '#ffb38a'; g.setLineDash([10, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); g.setLineDash([]); g.fillStyle = '#ffb38a'; g.font = '22px ' + P.body; g.textAlign = 'right'; g.fillText('4 standard deviations below', x0 + w - 6, y + 28); (band ? sp : []).forEach(i => { const x = x0 + i / N * w; g.fillRect(x - 2, 474, 4, 26); }); }
        const cx = x0 + t / N * w; g.fillStyle = 'rgba(127,240,180,.5)'; g.fillRect(cx, 40, 2, 420);
        g.fillStyle = '#cfe9dc'; g.font = '22px ' + P.body; g.textAlign = 'left'; g.fillText(band ? 'after the 500–2,000 Hz filter' : 'as the amplifier delivers it', x0, 30); g.textAlign = 'right'; g.fillText('48 ms of one electrode · about 50 µV per division', x0 + w, 30);
        g.textAlign = 'left'; g.fillText(thr ? (band ? 'spikes found: ' + sp.length : 'threshold needs the filtered trace: the slow wave would trip it') : 'no spikes marked yet', x0, 532); },
      controls: [{ t: 'toggle', label: 'Band-pass filter', get: () => band, set: v => { band = v; } }, { t: 'toggle', label: 'Threshold at 4 SD', get: () => thr, set: v => { thr = v; } }, { t: 'btn', label: 'Another stretch', fn: make }],
      readout: () => 'A spike near an electrode is a dip of a few tens of millionths of a volt lasting about a millisecond. The slow wave is everything else in the dish. Filter first, then mark every dip that falls well below the noise: 5 standard deviations for most of the recordings, 4 for the newer ones.' }; };

  /* ============ 7. REAL: replay one session of culture no. 19 ============ */
  EX.replay = L => { const K = kit(L); let ses = 0, i = 0, acc = 0, play = true, speed = 6, show = false, sums;
    const reset = () => { i = 0; sums = { a: [0, 0, 0, 0], b: [0, 0, 0, 0] }; }; reset();
    const idx = () => ses * 256 + i, T = () => (ses < 3 ? ses : 94 + ses) * 256 + i, resp = (set, r) => { let s = 0; set.forEach(e => { s += raw[r * 64 + e]; }); return s / set.size; };
    const adv = () => { const s = srcAt(T()), r = idx(); sums.a[s[0] * 2] += resp(G1, r); sums.a[s[0] * 2 + 1]++; sums.b[s[1] * 2] += resp(G2, r); sums.b[s[1] * 2 + 1]++; if (L.sound) { let tot = 0; for (let e = 0; e < 64; e++) tot += raw[r * 64 + e]; L.click(400 + tot * 4, .02); } i++; if (i >= 256) { i = 255; play = false; } };
    return { W: 960, H: 620, live: false,
      step(dt) { if (!play) return false; acc += dt * speed; let ch = false; while (acc > 1 && play) { acc -= 1; adv(); ch = true; } return ch; },
      draw(g, W, H) { const P = K.P(), tt = T(), s = srcAt(tt), r = idx(); K.bg(g, W, H);
        K.t(g, 'Session ' + [1, 2, 3, 98, 99, 100][ses] + ' · second ' + (i + 1) + ' of 256', 40, 44, { s: 30, d: 1 });
        K.t(g, 'pulses sent (32 electrodes)', 40, 92, { s: 22, c: P.soft }); for (let e = 0; e < 32; e++) { const x = 40 + (e % 16) * 27, y = 104 + (e >> 4) * 30; g.fillStyle = stimAt(tt, e) ? P.ink : P.paper2; g.fillRect(x, y, 21, 22); g.fillStyle = e < 16 ? P.shu : P.ai; g.fillRect(x, y + 24, 21, 3); }
        K.t(g, 'hidden sources', 40, 204, { s: 22, c: P.soft }); [0, 1].forEach(k => { g.beginPath(); g.arc(70 + k * 90, 240, 24, 0, 7); g.fillStyle = show ? (s[k] ? (k ? P.ai : P.shu) : P.paper2) : P.ink; g.fill(); K.t(g, show ? String(k + 1) : '?', 70 + k * 90, 249, { a: 'center', s: 24, c: show && !s[k] ? P.soft : P.paper, w: 700 }); });
        K.t(g, 'spikes heard, 10–30 ms later (64 electrodes)', 500, 92, { s: 22, c: P.soft });
        for (let e = 0; e < 64; e++) { const x = 500 + (e % 8) * 52, y = 104 + (e >> 3) * 52, v = raw[r * 64 + e]; g.fillStyle = P.paper2; g.fillRect(x, y, 46, 46); if (v) { g.fillStyle = P.ink; g.globalAlpha = clamp(v / 9, .12, 1); g.fillRect(x, y, 46, 46); g.globalAlpha = 1; } if (G1.has(e) || G2.has(e)) { g.strokeStyle = G1.has(e) ? P.shu : P.ai; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, 42, 42); } }
        K.t(g, 'outlined: prefers source 1 (red) or 2 (blue)', 500, 548, { s: 20, c: P.soft });
        /* running averages */
        K.t(g, 'Average reply so far (spikes per trial)', 40, 318, { s: 22, c: P.soft });
        const bar = (lab, sum, n, y, c) => { const v = n ? sum / n : 0; K.t(g, lab, 40, y + 20, { s: 21 }); g.fillStyle = P.paper2; g.fillRect(262, y, 150, 26); g.fillStyle = c; g.fillRect(262, y, clamp(v / 8, 0, 1) * 150, 26); K.t(g, n ? v.toFixed(2) : '—', 420, y + 21, { s: 21, c: P.soft }); };
        bar('red · source 1 on', sums.a[2], sums.a[3], 336, P.shu); bar('red · source 1 off', sums.a[0], sums.a[1], 370, P.soft); bar('blue · source 2 on', sums.b[2], sums.b[3], 424, P.ai); bar('blue · source 2 off', sums.b[0], sums.b[1], 458, P.soft);
        const da = sums.a[3] && sums.a[1] ? sums.a[2] / sums.a[3] - sums.a[0] / sums.a[1] : 0, db = sums.b[3] && sums.b[1] ? sums.b[2] / sums.b[3] - sums.b[0] / sums.b[1] : 0; K.t(g, 'gap: ' + da.toFixed(2) + ' and ' + db.toFixed(2), 40, 530, { s: 26, w: 700 });
        g.fillStyle = P.paper2; g.fillRect(40, 580, 880, 8); g.fillStyle = P.ai; g.fillRect(40, 580, 880 * (i + 1) / 256, 8); },
      controls: [{ t: 'choice', options: ['Session 1', '2', '3', '98', '99', 'Session 100'], get: () => ses, set: k => { ses = k; reset(); play = true; } }, { t: 'toggle', label: 'Play', get: () => play, set: v => { play = v; if (v && i >= 255) reset(); } }, { t: 'toggle', label: 'Reveal the sources', get: () => show, set: v => { show = v; } }, { t: 'slider', label: 'Speed', min: 1, max: 60, get: () => speed, set: v => { speed = v; }, fmt: v => v + '× real time' }],
      readout: () => 'Recorded data, not a simulation: control culture no. 19 of 30, the paper’s own example. The pulses are the same in every session; only the replies change. The two groups already differ in session 1. The grid is in the file’s electrode order; the file does not say which 32 electrodes carried the pulses.' }; };

  /* ============ 8. REAL: what changed over 100 sessions ============ */
  EX.curves = L => { const K = kit(L); let cond = 0, grp = 0, rel = 0; const names = ['ctrl', 'apv'];
    return { W: 960, H: 600,
      draw(g, W, H) { const P = K.P(), C = D.cond[names[cond]], R0 = C.raw[grp ? 'g2' : 'g1'], R = {}; ['r11', 'r10', 'r01', 'r00'].forEach(k => { R[k] = rel ? R0[k].map(v => v - R0[k][0]) : R0[k]; }); K.bg(g, W, H);
        const all = [].concat(R.r11, R.r10, R.r01, R.r00), top = rel ? 1 : Math.ceil(Math.max.apply(0, all) + .5), bot = rel ? -.5 : 0;
        const b = { x: 120, y: 70, w: 790, h: 400 }, yt = []; if (rel) [-.5, 0, .5, 1].forEach(v => yt.push(v)); else for (let v = 0; v <= top; v += top > 6 ? 2 : 1) yt.push(v);
        const A = K.plot(g, b, [1, 100], [bot, top], { xt: [1, 20, 40, 60, 80, 100], yt, xl: 'session (the same 256 seconds each time; 100 sessions take about 14 hours)', yl: rel ? 'change since session 1' : 'spikes per trial' });
        const pts = a => a.map((v, i) => [A.X(i + 1), A.Y(Math.max(bot, Math.min(top, v)))]), own = grp ? P.ai : P.shu, other = grp ? P.shu : P.ai;
        K.line(g, pts(R.r00), P.rule, 3); K.line(g, pts(R.r11), P.soft, 3, [3, 6]); K.line(g, pts(grp ? R.r10 : R.r01), other, 3); K.line(g, pts(grp ? R.r01 : R.r10), own, 5);
        K.t(g, (grp ? 'Blue' : 'Red') + ' group: electrodes that prefer source ' + (grp + 1) + ' · ' + (cond ? 'with APV' : 'control'), 120, 44, { s: 26, d: 1 });
        K.key(g, [['its own source only', own], ['the other source only', other], ['both', P.soft], ['neither (nothing sent)', P.rule]], 120, 590); },
      controls: [{ t: 'choice', options: ['Control', 'With APV (plasticity blocked)'], get: () => cond, set: k => { cond = k; } }, { t: 'choice', options: ['Red group', 'Blue group'], get: () => grp, set: k => { grp = k; } }, { t: 'choice', options: ['Spikes per trial', 'Change since session 1 (as the paper plots it)'], get: () => rel, set: k => { rel = k; } }],
      readout() { const C = D.cond[names[cond]], R = C.raw[grp ? 'g2' : 'g1'], own = grp ? R.r01 : R.r10, oth = grp ? R.r10 : R.r01, m = (a, i, j) => a.slice(i, j).reduce((x, y) => x + y, 0) / (j - i), g0 = m(own, 0, 10) - m(oth, 0, 10), g1 = m(own, 90, 100) - m(oth, 90, 100); return (cond ? 'APV: ' + C.n + ' recordings' : 'Control: ' + C.n + ' recordings') + ', ' + C.nel[grp] + ' electrodes in this group, pooled. The gap between “own source” and “other source” was ' + g0.toFixed(2) + ' spikes per trial in sessions 1–10 and ' + g1.toFixed(2) + ' in sessions 91–100, a rise of ' + Math.round((g1 / g0 - 1) * 100) + '%. Recorded data.'; } }; };

  /* ============ 9. REAL: reading the network backwards ============ */
  EX.reverse = L => { const K = kit(L); let ses = 100, play = false, acc = 0; const C = D.cond.ctrl; const WMAX = Math.max.apply(0, S.W.concat(S.Wp).map(r => Math.max.apply(0, r.map(Math.abs))));
    return { W: 960, H: 640,
      step(dt) { if (!play) return false; acc += dt * 14; if (acc > 1) { acc = 0; ses++; if (ses > 100) { ses = 100; play = false; } return true; } return false; },
      draw(g, W, H) { const P = K.P(), w = S.W[ses - 1], wp = S.Wp[ses - 1]; K.bg(g, W, H);
        K.t(g, 'Session ' + ses, 40, 46, { s: 32, d: 1 }); K.t(g, ses <= 10 ? 'model being fitted to the data (sessions 1–10)' : 'model running on its own: no recordings used', 250, 44, { s: 23, c: ses <= 10 ? P.soft : P.moss, w: 700 });
        [0, 1].forEach(k => { const y0 = 172 + k * 176, sc = 60 / WMAX; K.t(g, 'Connections into the ' + (k ? 'blue' : 'red') + ' group', 40, y0 - 68, { s: 22, c: k ? P.ai : P.shu, w: 700 }); g.strokeStyle = P.soft; g.lineWidth = 1.5; g.beginPath(); g.moveTo(40, y0); g.lineTo(920, y0); g.stroke();
          for (let i = 0; i < 32; i++) { const x = 46 + i * 27 + (i > 15 ? 14 : 0), v = w[k * 32 + i], p = wp[k * 32 + i]; g.fillStyle = (i < 16) === (k === 0) ? (k ? P.ai : P.shu) : P.soft; g.globalAlpha = .75; g.fillRect(x, y0 - Math.max(0, v) * sc, 20, Math.abs(v) * sc); g.globalAlpha = 1; g.fillStyle = P.ink; g.beginPath(); g.arc(x + 10, y0 - p * sc, 5, 0, 7); g.fill(); }
          if (k) { K.t(g, 'from electrodes 1–16 (mostly source 1)', 46, y0 + 86, { s: 20, c: P.soft }); K.t(g, 'from electrodes 17–32 (mostly source 2)', 492, y0 + 86, { s: 20, c: P.soft }); } K.t(g, 'taller = stronger', 934, y0 - 68, { s: 18, c: P.soft, a: 'right' }); });
        K.key(g, [['bars: strength estimated from the recording', P.soft]], 40, 478); g.fillStyle = P.ink; g.beginPath(); g.arc(560, 469, 6, 0, 7); g.fill(); K.t(g, 'dots: predicted by the model', 576, 475, { s: 22, c: P.soft });
        /* error across all 30 */
        const b = { x: 120, y: 512, w: 790, h: 76 }, A = K.plot(g, b, [1, 100], [0, .08], { xt: [1, 10, 50, 100], yt: [0, .04, .08], yf: v => (v * 100).toFixed(0) + '%' }), m = C.errW[0], e = C.errW[1];
        K.band(g, m.map((v, i) => [A.X(i + 1), A.Y(Math.min(.08, v + e[i]))]), m.map((v, i) => [A.X(i + 1), A.Y(Math.max(0, v - e[i]))]), P.moss, .25); K.line(g, m.map((v, i) => [A.X(i + 1), A.Y(v)]), P.moss, 3);
        g.strokeStyle = P.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(A.X(ses), b.y); g.lineTo(A.X(ses), b.y + b.h); g.stroke(); g.setLineDash([6, 6]); g.strokeStyle = P.soft; g.beginPath(); g.moveTo(A.X(10), b.y); g.lineTo(A.X(10), b.y + b.h); g.stroke(); g.setLineDash([]);
        K.t(g, 'gap between dots and bars, all 30 control recordings', 300, 534, { s: 20, c: P.moss }); },
      controls: [{ t: 'slider', label: 'Session', min: 1, max: 100, get: () => ses, set: v => { ses = Math.max(1, Math.min(100, Math.round(v))); play = false; } }, { t: 'btn', label: 'Run 1 → 100', fn: () => { ses = 1; play = true; } }],
      readout: () => 'Recomputed here from the public data with the authors’ method. In this culture the gap at session ' + ses + ' is ' + (S.errW[ses - 1] * 100).toFixed(2) + '%. Across all 30 it ends at ' + (C.errW[0][99] * 100).toFixed(1) + '% (the paper reports under 4%). After session 10 the dots are computed from the pulse patterns alone. For scale: a forecast of “no change after session 10” scores ' + (D.base.freeze * 100).toFixed(1) + '%, and the model beats it in ' + D.base.modelWins + ' of 30. The errors are a ratio of squares, so 3% is roughly an 18% typical miss.' }; };

  /* ============ 10. REAL: did free energy go down, and what the drugs did ============ */
  EX.energy = L => { const K = kit(L); let view = 0; const on = { ctrl: true, mix0: true, mix50: true, bic: false, dzp: false };
    const meta = P => ({ ctrl: ['control (25% mix)', P.ink], mix0: ['0% mix: easy', P.moss], mix50: ['50% mix: nothing to find', P.soft], bic: ['bicuculline: more excitable', P.shu], dzp: ['diazepam: less excitable', P.ai] });
    return { W: 960, H: 620,
      draw(g, W, H) { const P = K.P(), M = meta(P); K.bg(g, W, H); const b = { x: 130, y: 70, w: 780, h: 400 };
        if (view === 0) { const A = K.plot(g, b, [1, 100], [-1500, 200], { xt: [1, 20, 40, 60, 80, 100], yt: [-1500, -1000, -500, 0], xl: 'session', yl: 'change in free energy (nats)' }); K.t(g, 'Free energy of each session, measured from the recordings', 130, 44, { s: 26, d: 1 });
          Object.keys(on).forEach(n => { if (!on[n]) return; const m = D.cond[n].Lrel[0], e = D.cond[n].Lrel[1]; K.band(g, m.map((v, i) => [A.X(i + 1), A.Y(clamp(v + e[i], -1500, 200))]), m.map((v, i) => [A.X(i + 1), A.Y(clamp(v - e[i], -1500, 200))]), M[n][1], .14); K.line(g, m.map((v, i) => [A.X(i + 1), A.Y(clamp(v, -1500, 200))]), M[n][1], 4); }); }
        else { const A = K.plot(g, b, [1, 100], [-.05, .35], { xt: [1, 20, 40, 60, 80, 100], yt: [0, .1, .2, .3], xl: 'session', yl: 'change in selectivity' }); K.t(g, 'Change since session 1 in (reply, source 1 on − off), authors’ units', 130, 44, { s: 25, d: 1 });
          Object.keys(on).forEach(n => { if (!on[n]) return; const a = D.cond[n].x1on[0], o = D.cond[n].x1off[0]; K.line(g, a.map((v, i) => [A.X(i + 1), A.Y(clamp(v - o[i], -.05, .35))]), M[n][1], 4); }); }
        let x = 130, y = 572; Object.keys(on).forEach(n => { if (!on[n]) return; g.font = '22px ' + P.body; const wd = g.measureText(M[n][0]).width + 70; if (x + wd > 930) { x = 130; y += 30; } g.fillStyle = M[n][1]; g.fillRect(x, y - 14, 34, 6); K.t(g, M[n][0], x + 44, y - 3, { s: 22, c: P.soft }); x += wd; }); },
      controls: [{ t: 'choice', options: ['Free energy', 'Telling the sources apart'], get: () => view, set: k => { view = k; } }].concat(['ctrl', 'mix0', 'mix50', 'bic', 'dzp'].map(n => ({ t: 'toggle', label: { ctrl: 'Control', mix0: '0% mix', mix50: '50% mix', bic: 'Bicuculline', dzp: 'Diazepam' }[n], get: () => on[n], set: v => { on[n] = v; } }))),
      readout() { const f = n => D.cond[n], d = n => { const c = f(n); return c.Ldrop.filter(v => v < 0).length + ' of ' + c.n; }; return 'Free energy fell between the first and last session in ' + d('ctrl') + ' control recordings, ' + d('mix0') + ' at 0% mix, ' + d('mix50') + ' at 50% mix, ' + d('bic') + ' with bicuculline and ' + d('dzp') + ' with diazepam. Recomputed here from the public data; shaded bands are the standard error.'; } }; };

  /* ============ 11. the same test in a fish: a go / no-go track (toy) ============ */
  EX.zebra = L => { const K = kit(L), R = rng(77); let trial = 0, t = 0, pos = 0, go = true, w = 0, run = true, hist = [], learner = true, done = false;
    const start = () => { trial++; t = 0; pos = 0; go = R() < .5; done = false; };
    start();
    return { W: 960, H: 600, live: true,
      step(dt) { if (!run) return; t += dt * 3; const know = learner ? sig((trial - 30) / 9) : .12, pgo = go ? .35 + .6 * know : .55 - .5 * know; if (t > 2.5 && t < 12.5 && R() < dt * 3 * pgo * .9) pos += .12 + R() * .1; if (t >= 12.5 && !done) { done = true; const ok = go ? pos > 1 : pos < 1; hist.push(ok ? 1 : 0); L.tone(ok ? 880 : 220, .12, .03); } if (t > 15) { if (trial >= 100) { run = false; return; } start(); } },
      draw(g, W, H) { const P = K.P(); K.bg(g, W, H); const cue = t > 2.5 && t < 12.5, col = go ? P.ai : P.shu;
        K.t(g, 'Trial ' + trial + ' of 100 · ' + (cue ? (go ? 'walls blue: go' : 'walls red: stay') : 'pause'), 40, 46, { s: 30, d: 1 });
        g.fillStyle = cue ? col : P.paper2; g.globalAlpha = cue ? .22 : 1; g.fillRect(40, 70, 880, 170); g.globalAlpha = 1; for (let k = 0; k < 16; k++) { const x = 40 + ((k * 62 - pos * 300) % 880 + 880) % 880; g.fillStyle = P.rule; g.fillRect(x, 70, 14, 170); }
        const gx = 40 + 880 * .8; g.strokeStyle = P.ink; g.setLineDash([8, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(gx, 70); g.lineTo(gx, 240); g.stroke(); g.setLineDash([]); K.t(g, 'goal line', gx + 8, 96, { s: 20, c: P.soft });
        const fx = 40 + 880 * .8 * clamp(pos, 0, 1.15), wag = Math.sin(t * 24) * (pos > 0 && cue ? 10 : 2); g.fillStyle = P.ink; g.beginPath(); g.ellipse(fx, 155, 34, 13, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(fx - 30, 155); g.lineTo(fx - 58, 155 - 14 + wag); g.lineTo(fx - 58, 155 + 14 + wag); g.fill(); g.fillStyle = P.paper; g.beginPath(); g.arc(fx + 20, 151, 3.5, 0, 7); g.fill();
        K.t(g, 'the fish’s place in its virtual track (its head is held still; only the picture moves)', 40, 270, { s: 20, c: P.soft });
        const b = { x: 110, y: 320, w: 800, h: 200 }, A = K.plot(g, b, [1, 100], [0, 1], { xt: [1, 20, 40, 60, 80, 100], yt: [0, .5, 1], yf: v => v * 100 + '%', xl: 'trial' }); const pts = []; for (let i = 9; i < hist.length; i++) { let s = 0; for (let k = i - 9; k <= i; k++) s += hist[k]; pts.push([A.X(i + 1), A.Y(s / 10)]); } if (pts.length > 1) K.line(g, pts, P.moss, 4); K.t(g, 'correct, last 10 trials', 120, 312, { s: 20, c: P.moss }); },
      controls: [{ t: 'choice', options: ['A fish that learns', 'A fish that does not'], get: () => learner ? 0 : 1, set: k => { learner = !k; trial = 0; hist = []; run = true; start(); } }, { t: 'toggle', label: 'Run', get: () => run, set: v => { run = v; if (v && trial >= 100) { trial = 0; hist = []; start(); } } }],
      readout: () => 'A toy, not the data: the fish recordings are not in the public repository. Cue colours follow the group’s 2021 paper. The real task had 100 trials of 15 seconds, and some fish learned it while others did not, which is what makes predicting each one from its first 20 trials a real test.' }; };
})();
/* the reef in numbers: the tank's own state, drawn side-on */
(() => { const EX = window.LabExhibits;
  EX.reefnum = L => { let own = null, mirror = false, t = 0; const reef = () => L.reef || own || (own = (window.LabReef && window.THREE ? (() => { try { return LabReef.create({ L: 3.2, H: .9, D: .8, base: .85, seed: 7 }); } catch (e) { return null; } })() : null));
    return { W: 960, H: 400, live: true,
      step(dt) { t += dt; if (own) own.step(t, dt); },
      draw(g, W, H) { const r = reef(); if (r && r.draw2d) { try { r.draw2d(g, W, H); return; } catch (e) {} } g.fillStyle = '#0b2a4a'; g.fillRect(0, 0, W, H); g.fillStyle = '#cfe6f5'; g.font = '26px ' + L.pal.body; g.fillText('The reef needs the 3D view.', 40, 60); },
      pointer(x, y, k) { const r = reef(); if (k === 'down' && r) r.feed((x / 960 - .5) * 3.2, (1 - y / 400) * .9); },
      controls: [{ t: 'btn', label: 'Drop food', fn: () => { const r = reef(); if (r) r.feed((Math.random() - .5) * 2.4, .85); } }, { t: 'toggle', label: 'Mirror in the tank', get: () => mirror, set: v => { mirror = v; const r = reef(); if (r) r.setMirror(v); } }],
      readout() { const r = reef(); if (!r) return ''; const s = r.state(); return 'Cleaner wrasse: ' + s.wrasseState + '. Cleanings so far: ' + s.cleanings + '. Visits to the mirror: ' + s.mirrorVisits + '. Food in the water: ' + s.food + '. Invented rules, drawn after the published descriptions.'; } }; };
})();

/* the talk, as a storyboard: five chapters, one drawing each. This lab's paraphrase of Isomura's RIKEN talk, not his slides. */
(() => { const EX = window.LabExhibits;
  const CH = [['Neural dynamics models', '0:00', ['Start from the parts.', 'A neuron can be written as an electrical circuit.', 'Its activity is what minimises a cost function.']],
    ['The free-energy principle', '1:07', ['Start from the job.', 'An apple half-hidden by a wall: we infer the whole apple.', 'Inference minimises a cost function called free energy.']],
    ['Perception and action', '2:47', ['The dog sees only what the person does.', 'It keeps a belief about the hidden state and updates it.', 'It acts to bring about the inputs it prefers.']],
    ['Linking theory to biology', '6:00', ['Integrate the neural equation: a cost function.', 'Model the world: a free energy.', 'The two have exactly the same form.']],
    ['Future research and goals', '9:22', ['A network with delayed reward signals solves a maze.', 'Next: validate the theory by experiment.', 'That experiment is the dish you have just seen.']]];
  EX.talk = L => { let k = 0, t = 0;
    return { W: 960, H: 540, live: true, step(dt) { t += dt; },
      draw(g, W, H) { const P = L.pal, ink = P.night ? '#e3ebe7' : '#17222b', soft = P.night ? '#9aa9ad' : '#52616b', bg = P.night ? '#0c1318' : '#f6f7f4', T = (s, x, y, sz, c, a, d) => { g.font = (d ? '500 ' : '') + sz + 'px ' + (d ? P.display : P.body); g.fillStyle = c || ink; g.textAlign = a || 'left'; g.fillText(s, x, y); };
        g.fillStyle = bg; g.fillRect(0, 0, W, H); T('Takuya Isomura introduces his research · a storyboard', 40, 44, 22, soft); T('Chapter ' + (k + 1) + ' · ' + CH[k][0], 40, 96, 42, ink, 'left', 1); T(CH[k][1], 920, 96, 30, P.ai, 'right');
        let yy = 186; CH[k][2].forEach((s, i) => { g.font = '25px ' + P.body; let ln = ''; s.split(' ').forEach(wd => { if (g.measureText(ln + wd).width > 440) { T(ln, 470, yy, 25, i === 2 ? ink : soft); yy += 34; ln = ''; } ln += wd + ' '; }); T(ln, 470, yy, 25, i === 2 ? ink : soft); yy += 54; }); g.strokeStyle = P.rule; g.lineWidth = 2; g.beginPath(); g.moveTo(440, 150); g.lineTo(440, 430); g.stroke();
        g.save(); g.translate(230, 290); g.lineWidth = 4; g.strokeStyle = ink; g.lineJoin = g.lineCap = 'round';
        if (k === 0) { g.strokeRect(-150, -90, 130, 110); g.fillStyle = bg; g.fillRect(-100, -98, 30, 16); g.strokeRect(-100, -98, 30, 16); g.fillRect(-30, -50, 20, 30); g.beginPath(); g.moveTo(-34, -42); g.lineTo(-6, -42); g.moveTo(-34, -30); g.lineTo(-6, -30); g.stroke(); T('circuit', -85, 50, 22, soft, 'center');
          g.beginPath(); for (let x = -70; x <= 70; x += 4) { const y = 20 - x * x / 70; x === -70 ? g.moveTo(90 + x, y) : g.lineTo(90 + x, y); } g.strokeStyle = P.ai; g.stroke(); const bx = 62 * Math.exp(-(t % 5) * .9) * Math.cos((t % 5) * 3); g.fillStyle = P.shu; g.beginPath(); g.arc(90 + bx, 20 - bx * bx / 70 - 11, 9, 0, 7); g.fill(); T('cost', 90, 50, 22, soft, 'center'); }
        else if (k === 1) { const apple = (x, cut) => { g.save(); g.beginPath(); if (cut) g.rect(x - 60, -70, 60, 140); else g.rect(x - 60, -70, 120, 140); g.clip(); g.beginPath(); g.arc(x, 0, 46, 0, 7); g.fillStyle = P.shu; g.fill(); g.beginPath(); g.moveTo(x, -44); g.quadraticCurveTo(x + 6, -62, x + 16, -64); g.strokeStyle = P.moss; g.stroke(); g.restore(); };
          apple(-95, false); g.fillStyle = soft; g.fillRect(-95, -84, 70, 168); T('what the eye gets', -95, 118, 20, soft, 'center');
          apple(60, true); g.strokeStyle = P.shu; g.beginPath(); g.moveTo(36, 62); g.lineTo(84, 104); g.moveTo(84, 62); g.lineTo(36, 104); g.stroke(); apple(165, false); g.strokeStyle = P.moss; g.beginPath(); g.moveTo(146, 84); g.lineTo(160, 100); g.lineTo(188, 66); g.stroke(); T('cut?', 40, 128, 20, soft, 'center'); T('hidden', 165, 128, 20, soft, 'center'); }
        else if (k === 2) { g.beginPath(); g.arc(120, -70, 22, 0, 7); g.moveTo(120, -48); g.lineTo(120, 30); g.moveTo(120, -20); g.lineTo(90, 10); g.moveTo(120, -20); g.lineTo(150, 10); g.moveTo(120, 30); g.lineTo(100, 80); g.moveTo(120, 30); g.lineTo(140, 80); g.stroke(); g.beginPath(); g.arc(165, -118, 28, 0, 7); g.strokeStyle = soft; g.stroke(); T('?', 165, -106, 34, soft, 'center'); T('hidden state', 165, -158, 20, soft, 'center');
          g.strokeStyle = ink; g.beginPath(); g.ellipse(-110, 40, 46, 26, 0, 0, 7); g.moveTo(-74, 22); g.lineTo(-56, -10); g.stroke(); g.beginPath(); g.arc(-52, -22, 20, 0, 7); g.moveTo(-140, 62); g.lineTo(-144, 90); g.moveTo(-84, 62); g.lineTo(-80, 90); g.moveTo(-154, 30); g.quadraticCurveTo(-176, 10, -170, -8); g.stroke(); g.beginPath(); g.moveTo(-62, -40); g.lineTo(-72, -58); g.lineTo(-50, -44); g.fillStyle = ink; g.fill();
          g.strokeStyle = P.ai; g.beginPath(); g.moveTo(84, -30); g.lineTo(-18, -24); g.moveTo(-18, -24); g.lineTo(-4, -34); g.moveTo(-18, -24); g.lineTo(-6, -14); g.stroke(); T('observation', 34, -44, 20, P.ai, 'center'); g.strokeStyle = P.shu; g.beginPath(); g.moveTo(-50, 62); g.lineTo(78, 62); g.moveTo(78, 62); g.lineTo(64, 52); g.moveTo(78, 62); g.lineTo(64, 72); g.stroke(); T('action', 14, 88, 20, P.shu, 'center'); g.beginPath(); g.arc(-96, -84, 30, 0, 7); g.strokeStyle = soft; g.stroke(); T('belief', -96, -78, 19, soft, 'center'); }
        else if (k === 3) { g.strokeRect(-190, -100, 160, 70); T('neural equation', -110, -58, 20, ink, 'center'); g.strokeRect(-190, 40, 160, 70); T('cost  L', -110, 84, 26, ink, 'center', 1); g.beginPath(); g.moveTo(-110, -26); g.lineTo(-110, 34); g.moveTo(-110, 34); g.lineTo(-120, 20); g.moveTo(-110, 34); g.lineTo(-100, 20); g.stroke(); T('integrate', -98, 10, 18, soft);
          g.strokeRect(30, -100, 160, 70); T('model of the world', 110, -58, 20, ink, 'center'); g.strokeRect(30, 40, 160, 70); T('free energy  F', 110, 84, 26, ink, 'center', 1); g.beginPath(); g.moveTo(110, -26); g.lineTo(110, 34); g.moveTo(110, 34); g.lineTo(100, 20); g.moveTo(110, 34); g.lineTo(120, 20); g.stroke(); T('=', 0, 90, 50, P.shu, 'center', 1); T('same form', 0, 140, 20, P.shu, 'center'); }
        else { const M = ['#########', '#S  #   #', '# # # # #', '# #   # #', '# ##### #', '#      G#', '#########'], cs = 26; g.lineWidth = 1; M.forEach((r, y) => [...r].forEach((ch, x) => { g.fillStyle = ch === '#' ? ink : bg; g.fillRect(-200 + x * cs, -100 + y * cs, cs - 1, cs - 1); })); const path = [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [7, 5]], n = Math.floor((t * 3) % (path.length + 4)); g.fillStyle = P.moss; g.fillRect(-200 + 7 * cs, -100 + 5 * cs, cs - 1, cs - 1); g.fillStyle = P.shu; const p = path[Math.min(n, path.length - 1)]; g.beginPath(); g.arc(-200 + p[0] * cs + cs / 2, -100 + p[1] * cs + cs / 2, 9, 0, 7); g.fill(); T('maze, reward comes late', -84, 112, 20, soft, 'center');
          g.lineWidth = 4; g.strokeStyle = ink; g.strokeRect(80, -60, 100, 100); g.beginPath(); g.arc(130, -10, 30, 0, 7); g.stroke(); g.fillStyle = ink; g.fillRect(124, -16, 12, 12); T('the dish', 130, 70, 20, soft, 'center'); }
        g.restore();
        for (let i = 0; i < 5; i++) { g.fillStyle = i === k ? P.ai : P.rule; g.fillRect(40 + i * 180, 478, 164, 8); T((i + 1) + ' · ' + CH[i][1], 40 + i * 180, 516, 20, i === k ? ink : soft); } },
      pointer(x, y, kind) { if (kind !== 'down') return; if (y > 450) k = Math.max(0, Math.min(4, Math.floor((x - 40) / 180))); else k = (k + 1) % 5; },
      controls: [{ t: 'choice', options: ['1', '2', '3', '4', '5'], get: () => k, set: v => { k = v; } }],
      readout: () => 'Chapter ' + (k + 1) + ' of 5, starting at ' + CH[k][1] + ' in the video. A storyboard drawn by this lab from the talk; the video itself opens on YouTube.' }; };
})();
