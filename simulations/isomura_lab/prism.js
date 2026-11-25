/* prism.js: the playroom board. Prism adaptation, played by the visitor, with two model learners throwing alongside:
   one that relearns its rule (the conventional account) and one that keeps several learned rules and re-weights them with an "attention switch"
   (the account proposed by M. Yoshihara and T. Isomura, Communications Biology, 2026; doi 10.1038/s42003-026-11152-5).
   Built from RIKEN's press release of 16 November 2026. The paper itself was not read, so both learners here are toys in the spirit of its description:
   the relearner's step shrinks as its evidence piles up (error falls as a power of the trial number), the switch re-weights by how well each rule
   predicted the last throw (error falls exponentially). */
(() => {
  const EX = window.LabExhibits, kit = window.LabKit, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  EX.prism = L => { const K = kit(L), F = { x: 40, y: 84, w: 470, h: 400 }, SHIFT = 92, RULES = [-1.5, -1, -.5, 0, .5, 1, 1.5]; let on = false, n = 0, tx = 0, marks = [], H = [], re, sw, seed = 11, fly = null, hint = 0;
    const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, newT = () => { tx = F.x + F.w / 2 + (R() - .5) * 150; };
    const reset = () => { on = false; n = 0; marks = []; H = []; re = { b: 0, c: 3 }; sw = { p: RULES.map(b => b === 0 ? .82 : .03) }; newT(); };
    const models = () => { const s = on ? 1 : 0, eRe = s - re.b + (R() - .5) * .05; re.c += 1; re.b += eRe / re.c; const bS = sw.p.reduce((a, p, k) => a + p * RULES[k], 0), eSw = s - bS + (R() - .5) * .05; let z = 0; sw.p = sw.p.map((p, k) => { const e = s - RULES[k], q = p * Math.exp(-e * e / (2 * .5 * .5)); z += q; return q; }); sw.p = sw.p.map(p => .985 * p / z + .015 / RULES.length); return [eRe, eSw]; };
    const shot = (x, y) => { const lx = x + (on ? SHIFT : 0), me = (lx - tx) / SHIFT, m = models(); n++; H.push({ me, re: m[0], sw: m[1], on }); if (H.length > 400) H.shift(); marks.push({ x: lx, y, tx, a: 1 }); if (marks.length > 7) marks.shift(); fly = { x0: F.x + F.w / 2, y0: F.y + F.h - 26, x1: lx, y1: y, t: 0 }; L.click && L.click(Math.abs(me) < .18 ? 880 : 300, .02); newT(); };
    reset();
    return { W: 960, H: 600, live: true,
      step(dt) { if (fly) { fly.t += dt * 5; if (fly.t >= 1) fly = null; } hint += dt; },
      draw(g, W, Hh) { const P = K.P(); K.bg(g, W, Hh); K.t(g, on ? 'Prism glasses ON' : 'Throw at the target', 40, 52, { s: 32, d: 1, c: on ? P.shu : P.ink }); K.t(g, 'throw ' + n, 510, 50, { s: 22, c: P.soft, a: 'right' });
        g.fillStyle = P.paper2; g.fillRect(F.x, F.y, F.w, F.h); if (on) { g.fillStyle = 'rgba(80,170,200,.13)'; g.fillRect(F.x, F.y, F.w, F.h); } g.strokeStyle = on ? P.shu : P.rule; g.lineWidth = on ? 5 : 2; g.strokeRect(F.x, F.y, F.w, F.h);
        const ty = F.y + 86; [38, 26, 14].forEach((r, k) => { g.beginPath(); g.arc(tx, ty, r, 0, 7); g.fillStyle = k === 1 ? P.paper : P.shu; g.fill(); });
        marks.forEach((m, k) => { const last = k === marks.length - 1; if (last && fly) return; g.globalAlpha = last ? 1 : .28; g.fillStyle = P.ink; g.beginPath(); g.arc(m.x, m.y, last ? 9 : 6, 0, 7); g.fill(); if (last) { g.strokeStyle = P.ink; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.tx, ty); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; });
        if (fly) { const u = fly.t, x = fly.x0 + (fly.x1 - fly.x0) * u, y = fly.y0 + (fly.y1 - fly.y0) * u - Math.sin(u * Math.PI) * 30; g.fillStyle = P.ink; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
        g.fillStyle = P.ink; g.beginPath(); g.arc(F.x + F.w / 2, F.y + F.h - 26, 13, 0, 7); g.fill(); K.t(g, 'your hand', F.x + F.w / 2 + 22, F.y + F.h - 20, { s: 18, c: P.soft });
        if (n === 0) K.t(g, 'select the bullseye to throw', F.x + F.w / 2, F.y + F.h / 2 + 30, { s: 24, a: 'center', c: P.soft });
        const lastH = H[H.length - 1]; if (lastH) K.t(g, Math.abs(lastH.me) < .18 ? 'hit' : 'missed to the ' + (lastH.me > 0 ? 'right' : 'left'), F.x + 14, F.y + F.h - 14, { s: 22, w: 700, c: Math.abs(lastH.me) < .18 ? P.moss : P.shu });
        /* errors over throws */ const b = { x: 610, y: 96, w: 310, h: 236 }, show = H.slice(-40), n0 = n - show.length, A = K.plot(g, b, [0, 40], [-1.3, 1.3], { yt: [-1, 0, 1], yf: v => v === 0 ? 'hit' : v > 0 ? 'right' : 'left' });
        let s0 = -1; show.forEach((h, i) => { if (h.on && s0 < 0) s0 = i; if ((!h.on || i === show.length - 1) && s0 >= 0) { const e = h.on ? i + 1 : i; g.fillStyle = 'rgba(80,170,200,.16)'; g.fillRect(A.X(s0), b.y, A.X(e) - A.X(s0), b.h); s0 = -1; } });
        K.line(g, show.map((h, i) => [A.X(i + .5), A.Y(cl(h.re, -1.3, 1.3))]), P.soft, 3); K.line(g, show.map((h, i) => [A.X(i + .5), A.Y(cl(h.sw, -1.3, 1.3))]), P.ai, 3.5); show.forEach((h, i) => { g.beginPath(); g.arc(A.X(i + .5), A.Y(cl(h.me, -1.3, 1.3)), 5, 0, 7); g.fillStyle = P.shu; g.fill(); });
        K.t(g, 'how far each throw missed', b.x, 78, { s: 20, c: P.soft }); K.t(g, 'throws ' + (n0 + 1) + ' to ' + Math.max(n, n0 + 40) + ' · shaded = glasses on', b.x, b.y + b.h + 28, { s: 17, c: P.soft });
        g.fillStyle = P.shu; g.beginPath(); g.arc(618, 392, 6, 0, 7); g.fill(); K.t(g, 'you', 632, 398, { s: 20 }); g.fillStyle = P.soft; g.fillRect(690, 389, 30, 5); K.t(g, 'relearner', 728, 398, { s: 20 }); g.fillStyle = P.ai; g.fillRect(826, 389, 30, 5); K.t(g, 'switch', 864, 398, { s: 20 });
        /* inside the two learners */ K.t(g, 'Relearner: one rule, rewritten each throw', 560, 440, { s: 18, c: P.soft }); g.fillStyle = P.rule; g.fillRect(560, 452, 360, 10); g.fillStyle = P.soft; g.fillRect(560 + 180 + cl(re.b, -1.5, 1.5) / 1.5 * 180 - 5, 446, 10, 22);
        K.t(g, 'Attention switch: seven rules kept, re-weighted', 560, 500, { s: 18, c: P.ai }); const cols = ['#2f6fd0', '#5b8fd8', '#9ab5d9', '#b9b9b9', '#dba596', '#d87058', '#d0402c']; sw.p.forEach((p, k) => { const x = 560 + k * 52; g.fillStyle = P.rule; g.fillRect(x, 512, 44, 62); g.fillStyle = cols[k]; g.fillRect(x, 574 - 62 * cl(p, 0, 1), 44, 62 * cl(p, 0, 1)); });
        K.t(g, 'aim left', 560, 594, { s: 15, c: P.soft }); K.t(g, 'aim right', 916, 594, { s: 15, c: P.soft, a: 'right' });
        K.t(g, on ? 'The glasses shift everything you see. Your hand is where it always was.' : 'Hit it a few times. Then put the glasses on.', 40, 520, { s: 20, c: P.soft }); K.t(g, 'Your job every time: make the ball land on the bullseye.', 40, 548, { s: 20, c: P.soft }); },
      pointer(x, y, k) { if (k !== 'down' || fly) return; if (x > F.x && x < F.x + F.w && y > F.y && y < F.y + F.h - 50) shot(x, y); },
      glasses(v) { if (v === undefined) return on; on = !!v; return on; },
      controls: [{ t: 'toggle', label: 'Prism glasses', get: () => on, set: v => { on = v; } }, { t: 'btn', label: 'Start again', fn: reset }],
      readout: () => n === 0 ? 'Select the bullseye to throw. The two learners throw every time you do.' : (on ? 'Glasses on. ' : 'Glasses off. ') + 'Red dots are your misses; the grey line is a learner that rewrites its one rule; the blue line is a learner that switches between rules it already has. Both learners are toys built from the press release’s description, not the paper’s own model.' }; };
})();
