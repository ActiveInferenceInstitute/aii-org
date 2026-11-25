/* game.js: things added on top of the building.
   1. Way-finding: a blue line on the corridor floor that runs the one-way loop, and a red marker at the next stop.
   2. A show tank of zebrafish in the fish room.
   3. "Be the fish": the south corridor becomes the fish's virtual tank. Zones and colours follow the preprint's description of the task
      (go: start in blue, red ahead, staying brings the pulse; no-go: start in red, blue ahead, swimming on brings it). */
(() => {
  const W = window.LabWorld, Lab = window.Lab; if (!W || !window.THREE || !W.ext) return;
  const T = THREE, scene = W.scene, pos = W.pos, look = W.look, HP = Math.PI / 2, lin = h => new T.Color(h).convertSRGBToLinear();
  const std = o => new T.MeshStandardMaterial(Object.assign({ roughness: .8, metalness: 0 }, o)), basic = o => new T.MeshBasicMaterial(o);
  const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || scene).add(o); return o; };
  const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const FD = '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif', FB = '"Zen Kaku Gothic New", "Hiragino Sans", system-ui, sans-serif';
  const stopIdx = id => Lab.stops.findIndex(s => s.id === id), curId = () => (Lab.stops[Lab.current] || {}).id;
  const solid = (x0, x1, z0, z1) => W.obstacles.push({ x0, x1, z0, z1 });
  const ticks = [];

  /* ---------- 1a. the line on the floor ---------- */
  (() => { const P = [], I = [], y = .013, hw = .035, quad = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), nx = -dz / l * hw, nz = dx / l * hw, n = P.length / 3; P.push(ax + nx, y, az + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const chev = (x, z, dx, dz) => { const n = P.length / 3, px = -dz, pz = dx; P.push(x + dx * .26, y, z + dz * .26, x - dx * .1 + px * .17, y, z - dz * .1 + pz * .17, x - dx * .1 - px * .17, y, z - dz * .1 - pz * .17); I.push(n, n + 1, n + 2); };
    const C = [[-1.7, -1.7], [-1.7, 17.7], [17.7, 17.7], [17.7, -1.7]];
    C.forEach((a, k) => { const b = C[(k + 1) % 4], dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]), len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); quad(a[0], a[1], b[0], b[1]); for (let d = 1.6; d < len - 1; d += 2.4) chev(a[0] + dx * d, a[1] + dz * d, dx, dz); });
    quad(-5.6, 8, -1.7, 8); chev(-3.0, 8, 1, 0);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const m = new T.Mesh(g, basic({ color: lin(0x1f4e79), transparent: true, opacity: .78, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; scene.add(m); ticks.push(() => { m.visible = !game.on; }); })();

  /* ---------- 1b. the marker at the next stop ---------- */
  const beacon = (() => { const g = new T.Group(), red = lin(0xbf3a22), ring = new T.Mesh(new T.RingGeometry(.3, .42, 40), basic({ color: red, transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -HP; ring.position.y = .02; g.add(ring);
    const disc = new T.Mesh(new T.CircleGeometry(.42, 24), basic({ color: red, transparent: true, opacity: .12, side: T.DoubleSide, depthWrite: false })); disc.rotation.x = -HP; disc.position.y = .018; g.add(disc);
    const gem = new T.Mesh(new T.OctahedronGeometry(.085, 0), basic({ color: red, transparent: true, opacity: .9 })); gem.position.y = 2.05; g.add(gem);
    scene.add(g); g.userData.act = () => { const n = Math.min(Lab.stops.length - 1, Lab.current + 1); Lab.visit(n); }; W.pickables.push(g); let next = -2;
    ticks.push((t) => { const n = Lab.current + 1, s = Lab.stops[n], q = s && W.POSE[s.id]; if (!q || game.on) { g.visible = false; return; } if (n !== next) { next = n; g.position.set(q[0], 0, q[1]); }
      const d = Math.hypot(pos.x - q[0], pos.z - q[1]); g.visible = d > .9; const k = 1 + .12 * Math.sin(t * 3.2); ring.scale.set(k, k, 1); gem.position.y = 2.05 + .06 * Math.sin(t * 2.4); gem.rotation.y = t * 1.5; });
    return g; })();

  /* ---------- 2a. the show tank in the fish room: adults you can actually see ---------- */
  (() => { const Z = window.LabZebrafish; if (!Z) return; const cx = 2.6, cz = 23.2, y0 = .84, L = 1.1, H = .5, D = .42, g = new T.Group(); g.position.set(cx, 0, cz); scene.add(g);
    box(L + .06, y0, D + .06, std({ color: lin(0x6f5236), roughness: .7 }), 0, y0 / 2, 0, g); [[0, D / 2, L + .03, .03], [0, -D / 2, L + .03, .03], [L / 2, 0, .03, D + .03], [-L / 2, 0, .03, D + .03]].forEach(q => box(q[2], .03, q[3], std({ color: lin(0x1d1e21), roughness: .5 }), q[0], y0 + H + .005, q[1], g));
    box(L - .02, .035, D - .02, std({ color: lin(0xb9ad94), roughness: 1 }), 0, y0 + .02, 0, g);
    const plant = std({ color: lin(0x3f8a45), roughness: .9 }); [[-.42, .1, .3], [-.3, -.08, .22], [.38, .06, .34], [.46, -.1, .2], [.05, .12, .18]].forEach(q => { const c = new T.Mesh(new T.ConeGeometry(.035, q[2], 5), plant); c.position.set(q[0], y0 + .03 + q[2] / 2, q[1]); g.add(c); });
    const N = 16, fm = new T.InstancedMesh(Z.geo, Z.mat, N), d = new T.Object3D(), F = []; fm.frustumCulled = false; g.add(fm); let sd = 5; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < N; i++) F.push({ y: y0 + .1 + R() * (H - .2), ax: .18 + R() * .3, az: .04 + R() * .11, w: .35 + R() * .5, ph: R() * 6.28, ph2: R() * 6.28, sc: .85 + R() * .35 });
    const swim = t => { for (let i = 0; i < N; i++) { const f = F[i], a = f.w * t + f.ph, b = f.w * .7 * t + f.ph2; d.position.set(Math.sin(a) * f.ax, f.y + Math.sin(b * .6) * .04, Math.sin(b) * f.az); d.rotation.set(0, Math.atan2(-Math.cos(b) * f.az * .7, Math.cos(a) * f.ax) + Math.sin(t * 9 + f.ph) * .2, 0); d.scale.setScalar(.03 * f.sc); d.updateMatrix(); fm.setMatrixAt(i, d.matrix); } fm.instanceMatrix.needsUpdate = true; }; swim(0);
    box(L - .01, H - .06, D - .01, std({ color: lin(0x8fcbe8), transparent: true, opacity: .2, roughness: .1, depthWrite: false }), 0, y0 + H / 2 - .02, 0, g); box(L, H, D, std({ color: lin(0xdff1f8), transparent: true, opacity: .16, roughness: .05, depthWrite: false }), 0, y0 + H / 2, 0, g);
    const lab = ctex(640, 200, (c, w, h) => { c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f4e79'; c.fillRect(0, 0, 12, h); c.fillStyle = '#17222b'; c.font = '500 46px ' + FD; c.fillText('ゼブラフィッシュ  Zebrafish', 34, 66); c.fillStyle = '#52616b'; c.font = '27px ' + FB; c.fillText('Danio rerio · adults are about 4 cm long', 34, 114); c.fillText('The blue stripes give the fish its name.', 34, 154); });
    const lp = new T.Mesh(new T.PlaneGeometry(.62, .194), basic({ map: lab })); lp.position.set(0, .55, -(D / 2 + .034)); lp.rotation.y = Math.PI; g.add(lp);
    g.userData.stop = 'meet'; W.pickables.push(g); solid(cx - L / 2 - .03, cx + L / 2 + .03, cz - D / 2 - .03, cz + D / 2 + .03);
    ticks.push(t => { if (Math.abs(pos.x - cx) < 9 && Math.abs(pos.z - cz) < 9) swim(t); }); })();

  const game = { on: false };

  /* ---------- the wall board of the task: holding the board itself, or the space bar, beats the tail ---------- */
  (() => { const cv = W.renderer.domElement, ex = () => { const I = Lab.inst('task'); return I && I.ex; }; let on = false; const set = v => { if (v === on) return; on = v; const e = ex(); if (e && e.pointer) e.pointer(0, 0, v ? 'down' : 'up'); };
    cv.addEventListener('pointerdown', e => { if (game.on || curId() !== 'task') return; const h = W.hitAt(e.clientX, e.clientY); if (h && h.stop === 'task') set(true); }); ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => set(false)));
    addEventListener('keydown', e => { if (e.key === ' ' && !game.on && curId() === 'task' && !/INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) set(true); }); addEventListener('keyup', e => { if (e.key === ' ') set(false); }); })();

  W.ext.tick = (t, dt) => { for (const f of ticks) f(t, dt); };
  W.game = game;
})();
