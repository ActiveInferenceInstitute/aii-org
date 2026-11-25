/* world.js: the building. One corridor, four rooms off it, a hall at the end, a courtyard outside the windows. */
(() => {
  const Lab = window.Lab, STOPS = Lab.stops, canvas = document.getElementById('scene');
  let renderer; try { if (!window.THREE) throw 0; renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { document.getElementById('fail').hidden = false; setTimeout(Lab.goPlain, 1800); return; }
  const P = window.LabProps || {}, HP = Math.PI / 2, lin = h => new THREE.Color(h).convertSRGBToLinear();
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 120); camera.rotation.order = 'YXZ';
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8478, .9), sun = new THREE.DirectionalLight(0xffffff, .5); sun.position.set(3, 6, 4); scene.add(hemi, sun);
  const std = o => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85, metalness: 0 }, o)), basic = o => new THREE.MeshBasicMaterial(o);
  const M = { wall: std({ color: lin(0xe9ece7) }), wallWarm: std({ color: lin(0xe7dfcf) }), wallDark: std({ color: lin(0x1a2733) }), ceil: std({ color: lin(0xf2f3ef) }), ceilDark: std({ color: lin(0x0e151c) }),
    lino: std({ color: lin(0xb4c4b2), roughness: .55 }), wood: std({ color: lin(0xc7a374), roughness: .6 }), woodDark: std({ color: lin(0x6b4a31), roughness: .6 }), stone: std({ color: lin(0x8f9490), roughness: .9 }), floorDark: std({ color: lin(0x131a21), roughness: .5 }),
    frame: std({ color: lin(0x3a3f42), roughness: .5, metalness: .3 }), steel: std({ color: lin(0xb9bec0), roughness: .35, metalness: .7 }), white: std({ color: lin(0xf4f4f0), roughness: .6 }), black: std({ color: lin(0x15181a), roughness: .5 }),
    skirt: std({ color: lin(0x8d968f) }), hinoki: std({ color: lin(0xdcc59a), roughness: .7 }), glass: std({ color: 0xffffff, transparent: true, opacity: .1, roughness: .05, depthWrite: false }), lamp: basic({ color: 0xffffff }),
    gravel: std({ color: lin(0xcfcbc0), roughness: 1 }), moss: std({ color: lin(0x5f7d45), roughness: 1 }), plaster: std({ color: lin(0xece7da), roughness: 1 }), hallWall: std({ color: lin(0xe9dfc8), roughness: 1 }), tile: std({ color: lin(0x3b4347), roughness: .7 }), bark: std({ color: lin(0x4a3b33), roughness: 1 }), rock: std({ color: lin(0x7c7f7d), roughness: 1 }) };
  const texMat = (m, w, h, rep, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; m.map = t; m.color.set(0xffffff); m.userData.rep = rep; return m; };
  const tile = (f, w, d) => { const m = f.material; if (!m.map) return f; const uv = f.geometry.attributes.uv, rp = m.userData.rep || 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * rp, uv.getY(i) * d * rp); return f; };
  const rr = (() => { let s = 99; return () => { s = s * 16807 % 2147483647; return s / 2147483647; }; })();
  const planks = (m, a, b, rep) => texMat(m, 512, 512, rep, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) { const off = (r % 2) * 128 + rr() * 60; for (let x = -256; x < w; x += 256) { const sh = rr() * .1 - .05; g.fillStyle = sh > 0 ? 'rgba(255,255,255,' + sh + ')' : 'rgba(0,0,0,' + (-sh) + ')'; g.fillRect(x + off, r * 64, 256, 64); g.fillStyle = b; g.fillRect(x + off, r * 64, 2, 64); } g.fillStyle = b; g.fillRect(0, r * 64, w, 1.5); for (let k = 0; k < 14; k++) { g.strokeStyle = 'rgba(70,45,20,.07)'; g.beginPath(); const y = r * 64 + rr() * 64; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rr() * 6 - 3, w * .6, y + rr() * 6 - 3, w, y); g.stroke(); } } });
  planks(M.wood, '#c9a877', 'rgba(80,55,30,.35)', 1); planks(M.woodDark, '#6b4b33', 'rgba(20,10,5,.5)', 1);
  texMat(M.lino, 256, 256, 2, (g, w, h) => { g.fillStyle = '#b7c6b5'; g.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { g.fillStyle = rr() < .5 ? 'rgba(255,255,255,.16)' : 'rgba(60,90,70,.12)'; g.fillRect(rr() * w, rr() * h, 1.6, 1.6); } g.strokeStyle = 'rgba(70,95,80,.22)'; g.strokeRect(0, 0, w, h); });
  texMat(M.gravel, 256, 256, 1, (g, w, h) => { g.fillStyle = '#cfcbc0'; g.fillRect(0, 0, w, h); for (let k = 0; k < 5000; k++) { const v = 150 + rr() * 90 | 0; g.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 10) + ')'; g.fillRect(rr() * w, rr() * h, 2.2, 2.2); } for (let y = 6; y < h; y += 16) { g.strokeStyle = 'rgba(90,85,70,.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  texMat(M.stone, 256, 256, 1.6, (g, w, h) => { g.fillStyle = '#8f9490'; g.fillRect(0, 0, w, h); for (let k = 0; k < 1500; k++) { g.fillStyle = rr() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; g.fillRect(rr() * w, rr() * h, 3, 3); } g.strokeStyle = 'rgba(40,45,42,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); });
  M.tatami = std({ color: lin(0xc9cf9a), roughness: .95 }); texMat(M.tatami, 256, 512, .55, (g, w, h) => { g.fillStyle = '#c9cf9a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 3) { g.fillStyle = y % 6 ? 'rgba(120,130,70,.10)' : 'rgba(255,255,220,.10)'; g.fillRect(0, y, w, 1.5); } g.strokeStyle = '#2f3a2a'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); });
  const pickables = [], obstacles = [], steppers = [], live3d = [], FURN = [];
  let ROOT = scene, TF = { c: 1, s: 0, x: 0, z: 0 }; const tfp = (x, z) => [x * TF.c + z * TF.s + TF.x, -x * TF.s + z * TF.c + TF.z], add = (m, parent) => { (parent || ROOT).add(m); return m; }, obs = (x0, x1, z0, z1) => { const a = tfp(x0, z0), b = tfp(x1, z1); obstacles.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }); };
  const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return add(m, parent); };
  const plane = (w, h, mat, x, y, z, rx, ry, parent) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; return add(m, parent); };
  const ctex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const FONT_D = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",serif', FONT_B = '"Zen Kaku Gothic New","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';

  /* ---------- plan ---------- */
  const RH = 2.8, DW = 1.3, DH = 2.15;
  /* A courtyard house (ロの字型). The courtyard (中庭) is the square x 0..16, z 0..16, with a timber corridor 3.4 m wide all the way round it,
     glazed to the garden like an engawa. Every room opens off that corridor, and the four wings are zoned as a building of this kind would be:
       west   the public front: entrance (玄関) in the middle, viewing room and library either side;
       south  the laboratory wing: fish room, imaging room, theory room, in the order the work is done;
       east   the quiet side: the hall of predecessors on the axis from the entrance through the courtyard, with the earlier-work gallery and the common room either side;
       north  the back of house: the dish laboratories, and the reef by the way out.
     The route is a single circuit (回遊), anticlockwise from the entrance. Rooms are furnished in the coordinates they were first built in and carried to their place by a frame (a turn and a shift). */
  const FR = { S: [0, -7, 16], W: [0, -7, 6.3], E: [0, -14.6, 6.3], N: [Math.PI, 30.6, 0], A: [Math.PI, 23.6, 0], V: [-HP, 2.6, -37.4] };
  const ROOMS = { cN: { x0: -3.4, x1: 19.4, z0: -3.4, z1: 0, h: RH }, cS: { x0: -3.4, x1: 19.4, z0: 16, z1: 19.4, h: RH }, cW: { x0: -3.4, x1: 0, z0: 0, z1: 16, h: RH }, cE: { x0: 16, x1: 19.4, z0: 0, z1: 16, h: RH }, yard: { x0: 0, x1: 16, z0: 0, z1: 16, h: RH },
    genkan: { x0: -7, x1: -3.4, z0: 6.3, z1: 9.7, h: RH }, view: { x0: -8.8, x1: -3.4, z0: -3.4, z1: 4.6, h: RH }, lib: { x0: -9.4, x1: -3.4, z0: 10.9, z1: 18.6, h: RH },
    fishA: { x0: -3.4, x1: 4.6, z0: 19.4, z1: 27.4, h: RH }, rig: { x0: 4.6, x1: 11.6, z0: 19.4, z1: 27.4, h: RH }, theory: { x0: 11.6, x1: 19.4, z0: 19.4, z1: 27.4, h: RH },
    common: { x0: 19.4, x1: 26.4, z0: 12.3, z1: 19.4, h: RH }, hall: { x0: 19.4, x1: 27.4, z0: 3.7, z1: 12.3, h: 3.4 }, acor: { x0: 19.4, x1: 27.4, z0: -3.4, z1: 3.7, h: RH },
    culture: { x0: 12, x1: 20, z0: -11.4, z1: -3.4, h: RH }, rec: { x0: 5, x1: 12, z0: -11.4, z1: -3.4, h: RH }, fish: { x0: -3.4, x1: 5, z0: -11.4, z1: -3.4, h: RH } };
  const DOORS = [{ a: 'cN', b: 'cW', x: -1.7, z: 0, ax: 'x', open: true }, { a: 'cN', b: 'cE', x: 17.7, z: 0, ax: 'x', open: true }, { a: 'cS', b: 'cW', x: -1.7, z: 16, ax: 'x', open: true }, { a: 'cS', b: 'cE', x: 17.7, z: 16, ax: 'x', open: true },
    { a: 'cW', b: 'genkan', x: -3.4, z: 8, ax: 'z' }, { a: 'cW', b: 'view', x: -3.4, z: 3.2, ax: 'z' }, { a: 'cW', b: 'lib', x: -3.4, z: 13.6, ax: 'z' },
    { a: 'cS', b: 'fishA', x: .6, z: 19.4, ax: 'x' }, { a: 'cS', b: 'rig', x: 8.1, z: 19.4, ax: 'x' }, { a: 'cS', b: 'theory', x: 15.1, z: 19.4, ax: 'x' }, { a: 'fishA', b: 'rig', x: 4.6, z: 24.2, ax: 'z' },
    { a: 'cE', b: 'common', x: 19.4, z: 14.6, ax: 'z' }, { a: 'cE', b: 'hall', x: 19.4, z: 8, ax: 'z' }, { a: 'cE', b: 'acor', x: 19.4, z: 1.6, ax: 'z' },
    { a: 'cN', b: 'culture', x: 16, z: -3.4, ax: 'x' }, { a: 'cN', b: 'rec', x: 8.5, z: -3.4, ax: 'x' }, { a: 'cN', b: 'fish', x: .8, z: -3.4, ax: 'x' }, { a: 'culture', b: 'rec', x: 12, z: -8.2, ax: 'z' },
    { a: 'cN', b: 'yard', x: 8, z: 0, ax: 'x' }, { a: 'cS', b: 'yard', x: 8, z: 16, ax: 'x' }, { a: 'cW', b: 'yard', x: 0, z: 8, ax: 'z' }, { a: 'cE', b: 'yard', x: 16, z: 8, ax: 'z' }];
  const WALK = Object.values(ROOMS).concat([{ x0: -3.4, x1: 0, z0: -3.4, z1: 19.4 }, { x0: 16, x1: 19.4, z0: -3.4, z1: 19.4 }]);
  const roomAt = (x, z) => { for (const k in ROOMS) { const r = ROOMS[k]; if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return k; } return null; };

  /* walls: each room paints its own inside faces, leaving gaps at doors */
  const wallRun = (r, side, mat, skip) => { const horiz = side === 'N' || side === 'S', a0 = horiz ? r.x0 : r.z0, a1 = horiz ? r.x1 : r.z1, c = side === 'N' ? r.z0 : side === 'S' ? r.z1 : side === 'W' ? r.x0 : r.x1;
    const gaps = DOORS.filter(d => (horiz ? d.ax === 'x' && Math.abs(d.z - c) < .01 && d.x > a0 && d.x < a1 : d.ax === 'z' && Math.abs(d.x - c) < .01 && d.z > a0 && d.z < a1)).map(d => horiz ? d.x : d.z).sort((p, q) => p - q);
    const ry = side === 'N' ? 0 : side === 'S' ? Math.PI : side === 'W' ? HP : -HP, inx = side === 'W' ? .006 : side === 'E' ? -.006 : 0, inz = side === 'N' ? .006 : side === 'S' ? -.006 : 0, seg = (s, e, y0, y1) => { if (e - s < .01) return; const m = (s + e) / 2; plane(e - s, y1 - y0, mat, horiz ? m : c, (y0 + y1) / 2, horiz ? c : m, 0, ry); if (y0 === 0 && mat !== M.wallDark) plane(e - s, .09, M.skirt, (horiz ? m : c) + inx, .045, (horiz ? c : m) + inz, 0, ry); };
    let s = a0; if (skip) { seg(a0, skip[0], 0, r.h); s = skip[1]; } gaps.forEach(gp => { seg(s, gp - DW / 2, 0, r.h); seg(gp - DW / 2, gp + DW / 2, DH, r.h); s = gp + DW / 2; }); seg(s, a1, 0, r.h); };
  const room = (k, o) => { const r = ROOMS[k], w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const f = plane(w, d, o.floor, cx, 0, cz, -HP); tile(f, w, d); f.userData.floor = true; pickables.push(f); plane(w, d, o.ceil || M.ceil, cx, r.h, cz, HP);
    'NSWE'.split('').forEach(sd => { if (o.open && o.open.includes(sd)) return; wallRun(r, sd, o.wall || M.wall, o.skip && o.skip[sd]); });
    if (o.lights !== false) { const nx = Math.max(1, Math.round(w / 3.4)), nz = Math.max(1, Math.round(d / 3.6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = r.x0 + (i + .5) * w / nx, z = r.z0 + (j + .5) * d / nz; plane(1.2, .3, M.lamp, x, r.h - .012, z, HP); box(1.3, .03, .4, M.white, x, r.h - .0, z); } } };
  room('cN', { floor: M.wood, open: 'S' }); room('cS', { floor: M.wood, open: 'N' }); room('cW', { floor: M.wood, open: 'NSE' }); room('cE', { floor: M.wood, open: 'NSW' }); room('genkan', { floor: M.wood });
  room('lib', { floor: M.wood, wall: M.wallWarm }); room('fishA', { floor: M.lino }); room('rig', { floor: M.lino }); room('acor', { floor: M.wood, wall: M.wallWarm });  room('common', { floor: M.tatami, wall: M.wallWarm }); room('culture', { floor: M.lino }); room('rec', { floor: M.lino }); room('theory', { floor: M.wood, wall: M.wallWarm });
  room('fish', { floor: M.floorDark, wall: M.wallDark, ceil: M.ceilDark, lights: false }); room('hall', { floor: M.woodDark, wall: M.hallWall, lights: false }); room('view', { floor: M.woodDark, wall: M.wallDark, ceil: M.ceilDark, lights: false });
  /* door frames, sliding doors stood open, and room signs */
  const signTex = (jp, en) => ctex(512, 160, (g, w, h) => { g.fillStyle = '#16191b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.font = '500 76px ' + FONT_D; g.fillText(jp, w / 2, 86); g.font = '26px ' + FONT_B; g.fillText(en.toUpperCase(), w / 2, 132); });
  const SIGN = { fishA: ['飼育室', 'Fish room'], rig: ['イメージング室', 'Imaging room'], acor: ['資料室', 'Earlier work'], lib: ['プリズム室', 'Prism playroom'], common: ['談話室', 'Common room'], culture: ['培養室', 'Culture room'], rec: ['計測室', 'Recording room'], theory: ['理論室', 'Theory room'], fish: ['水槽室', 'Reef'], hall: ['図書室', 'Library'], view: ['視聴室', 'Viewing room'] }, signs = [];
  DOORS.forEach(d => { if (d.open) return; const g = new THREE.Group(); g.position.set(d.x, 0, d.z); if (d.ax === 'z') g.rotation.y = HP; scene.add(g); const ra = ROOMS[d.a], sg = d.ax === 'x' ? ((ra.z0 + ra.z1) / 2 < d.z ? -1 : 1) : ((ra.x0 + ra.x1) / 2 < d.x ? 1 : -1);
    [-1, 1].forEach(s => box(.07, DH, .2, M.hinoki, s * (DW / 2 + .035), DH / 2, 0, g)); box(DW + .14, .07, .2, M.hinoki, 0, DH + .035, 0, g);
    if (d.ax === 'x' && ['fishA', 'theory', 'fish', 'culture', 'rec'].includes(d.b)) { /* the sliding leaf stands open on the corridor side, clear of the boards inside */ const leaf = new THREE.Group(); leaf.position.set(DW + .06, 0, sg * .13); g.add(leaf); box(DW, DH - .02, .04, M.hinoki, 0, DH / 2, 0, leaf); box(.5, 1.0, .05, M.glass, .1, 1.35, 0, leaf); box(.03, .3, .07, M.steel, -DW / 2 + .12, 1.05, 0, leaf); box(DW * 2 + .2, .05, .06, M.frame, DW / 2, DH + .1, 0, g).position.z = sg * .13; }
    if (SIGN[d.b]) { const t = signTex(SIGN[d.b][0], SIGN[d.b][1]), m = basic({ map: t }), s = plane(.62, .2, m, 0, DH + .34, d.ax === 'x' ? sg * .6 : 0, 0, d.ax === 'x' ? HP : 0, g); if (d.ax === 'z') { s.position.set(0, DH + .34, sg * .5); s.rotation.y = HP; } box(.02, .06, .02, M.frame, s.position.x, DH + .47, s.position.z, g); const s2 = s.clone(); s2.rotation.y = s.rotation.y + Math.PI; g.add(s2); signs.push(s); } });
  /* skirtings */
  Object.keys(ROOMS).forEach(k => { const r = ROOMS[k]; if (k === 'fish') return; });

  /* ---------- the cloister: glazed walls on all four sides of the courtyard, each with a doorway into it ---------- */
  (() => { const glass2 = M.glass.clone(); glass2.side = THREE.DoubleSide;
    const run = (ax, c, a0, a1, gap) => { const mk = (s, e, y0, y1, th, mat) => { const m = (s + e) / 2, len = e - s; return ax === 'x' ? box(len, y1 - y0, th, mat, m, (y0 + y1) / 2, c) : box(th, y1 - y0, len, mat, c, (y0 + y1) / 2, m); };
      [[a0, gap - DW / 2 - .07], [gap + DW / 2 + .07, a1]].forEach(q => { mk(q[0], q[1], 0, .45, .16, M.wall); mk(q[0], q[1], .45, .5, .26, M.hinoki); const n = Math.max(1, Math.round((q[1] - q[0]) / 1.55)); for (let k = 0; k <= n; k++) { const p = q[0] + (q[1] - q[0]) * k / n; ax === 'x' ? box(.09, 1.95, .11, M.woodDark, p, 1.475, c) : box(.11, 1.95, .09, M.woodDark, c, 1.475, p); }
        const gl = ax === 'x' ? plane(q[1] - q[0], 1.95, glass2, (q[0] + q[1]) / 2, 1.475, c, 0, 0) : plane(q[1] - q[0], 1.95, glass2, c, 1.475, (q[0] + q[1]) / 2, 0, HP); gl.renderOrder = 8; });
      mk(a0, a1, 2.45, RH + .3, .18, M.wall); mk(gap - DW / 2 - .07, gap + DW / 2 + .07, DH + .07, 2.45, .16, M.wall); };
    run('x', 0, 0, 16, 8); run('x', 16, 0, 16, 8); run('z', 0, 0, 16, 8); run('z', 16, 0, 16, 8);
    [[0, 0], [16, 0], [0, 16], [16, 16]].forEach(q => box(.22, RH + .3, .22, M.wall, q[0], (RH + .3) / 2, q[1]));
    /* eaves: a thin dark roof edge reaching a metre over the garden, with rafter ends under it */ const ev = M.tile; box(18.2, .1, 1.1, ev, 8, RH + .36, .45); box(18.2, .1, 1.1, ev, 8, RH + .36, 15.55); box(1.1, .1, 16, ev, .45, RH + .36, 8); box(1.1, .1, 16, ev, 15.55, RH + .36, 8);
    for (let k = 0; k < 20; k++) { const p = .4 + k * .8; box(.07, .1, 1.0, M.woodDark, p, RH + .26, .5); box(.07, .1, 1.0, M.woodDark, p, RH + .26, 15.5); box(1.0, .1, .07, M.woodDark, .5, RH + .26, p); box(1.0, .1, .07, M.woodDark, 15.5, RH + .26, p); } })();
  /* ---------- the entrance, on the west side: stone floor, a step up, glass doors, the line on the wall ---------- */
  const frame = (f) => { const g = new THREE.Group(); g.rotation.y = f[0]; g.position.set(f[1], 0, f[2]); scene.add(g); ROOT = g; TF = { c: Math.round(Math.cos(f[0])), s: Math.round(Math.sin(f[0])), x: f[1], z: f[2] }; return g; }, unframe = () => { ROOT = scene; TF = { c: 1, s: 0, x: 0, z: 0 }; };
  let yardTree = null;
  /* ---------- the courtyard, at the centre: gravel, moss, four cherry trees, a lantern, and the mirror ---------- */
  const yard = (() => { const g = new THREE.Group(); scene.add(g); const gf = tile(plane(16, 16, M.gravel, 8, -.004, 8, -HP, 0, g), 16, 16); gf.userData.floor = true; pickables.push(gf);
    const R = (() => { let s = 4242; return () => { s = s * 16807 % 2147483647; return s / 2147483647; }; })();
    const mound = (x, z, r, hgt) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 10, 0, 6.283, 0, HP), M.moss); m.scale.y = hgt / r; m.position.set(x, -.02, z); g.add(m); };
    mound(3.3, 3.3, 2.3, .3); mound(12.7, 3.5, 2.1, .28); mound(3.5, 12.7, 2.1, .28); mound(12.6, 12.5, 2.3, .3);
    [[5.6, 5.0, .42], [10.9, 4.6, .34], [11.3, 11.6, .5], [4.6, 9.9, .3]].forEach(q => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(q[2], 1), M.rock); m.scale.set(1.3, .6, 1); m.rotation.y = q[0]; m.position.set(q[0], q[2] * .2, q[1]); g.add(m); });
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.34, .36, .05, 9), M.rock); const a = Math.floor(i / 3), k = i % 3, d = 2.6 + k * 1.25 + (i === 8 ? 0 : 0), dir = [[0, -1], [0, 1], [-1, 0]][a]; m.position.set(8 + dir[0] * (d + 1.6), .0, 8 + dir[1] * (d + 1.6)); m.scale.x = 1.15; g.add(m); } [3.2, 4.45, 5.7].forEach(d => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.34, .36, .05, 9), M.rock); m.position.set(8 + d + 1.0, 0, 8); g.add(m); });
    const season = 'spring', blossomMats = [];
    const tree = (x, z, kind) => { const t = new THREE.Group(); t.position.set(x, .25, z); g.add(t); const tips = [];
      const grow = (p, dir, len, rad, lvl) => { const e = p.clone().add(dir.clone().multiplyScalar(len)), m = new THREE.Mesh(new THREE.CylinderGeometry(rad * .68, rad, len, 6), M.bark); m.position.copy(p).add(e).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); t.add(m); if (lvl >= (kind === 'ginkgo' ? 3 : 4)) { tips.push(e); return; } const n = lvl === 0 ? 3 : 2; for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R() * 2, sp = kind === 'ginkgo' ? .32 : .62, d2 = dir.clone().add(new THREE.Vector3(Math.cos(a) * sp, kind === 'ginkgo' ? .25 : -.05 + R() * .2, Math.sin(a) * sp)).normalize(); grow(e, d2, len * (.68 + R() * .12), rad * .62, lvl + 1); } if (lvl > 1) tips.push(e); };
      grow(new THREE.Vector3(), new THREE.Vector3(.05, 1, 0).normalize(), kind === 'ginkgo' ? 2.1 : 1.5, kind === 'ginkgo' ? .17 : .2, 0);
      const col = kind === 'cherry' ? { spring: 0xf6d5df, summer: 0x4f7a3a, autumn: 0xb8552f, winter: null }[season] : { spring: 0x9cc063, summer: 0x5b8a3a, autumn: 0xe9bf2e, winter: null }[season];
      if (col != null) { const geo = new THREE.IcosahedronGeometry(1, 1), bm = std({ color: lin(col), roughness: 1, transparent: true, opacity: .93 }), im = new THREE.InstancedMesh(geo, bm, tips.length * 3), mt = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0; tips.forEach(p => { for (let k = 0; k < 3; k++) { const s = (kind === 'ginkgo' ? .34 : .42) * (.6 + R() * .7); mt.compose(new THREE.Vector3(p.x + (R() - .5) * .7, p.y + (R() - .3) * .5, p.z + (R() - .5) * .7), q, new THREE.Vector3(s, s * .7, s)); im.setMatrixAt(n++, mt); } }); t.add(im);
        /* fallen petals or leaves on the gravel */ if (season === 'spring' || season === 'autumn') { blossomMats.push(bm); const pg = new THREE.CircleGeometry(.05, 5), pmm = std({ color: lin(col), side: THREE.DoubleSide, roughness: 1 }), pm = new THREE.InstancedMesh(pg, pmm, 160); blossomMats.push(pmm); for (let k = 0; k < 160; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * 3.4; mt.compose(new THREE.Vector3(Math.cos(a) * r, -.24 + (r < 2.4 ? .06 : 0), Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(-HP + (R() - .5) * .3, 0, R() * 6)), new THREE.Vector3(1, 1, 1)); pm.setMatrixAt(k, mt); } t.add(pm); } }
      return t; };
    [[3.3, 3.3], [12.7, 3.5], [3.5, 12.7], [12.6, 12.5]].forEach(q => { tree(q[0], q[1], 'cherry'); obstacles.push({ x0: q[0] - .3, x1: q[0] + .3, z0: q[1] - .3, z1: q[1] + .3 }); }); obstacles.push({ x0: 6.9, x1: 9.1, z0: 6.9, z1: 9.1 }, { x0: 4.6, x1: 5.2, z0: 10.6, z1: 11.2 });
    /* a stone lantern */
    const l = new THREE.Group(); l.position.set(4.9, .02, 10.9); g.add(l); box(.3, .5, .3, M.rock, 0, .25, 0, l); box(.46, .08, .46, M.rock, 0, .54, 0, l); const fire = box(.3, .26, .3, basic({ color: 0xffd9a0 }), 0, .71, 0, l); box(.6, .1, .6, M.rock, 0, .89, 0, l); box(.2, .14, .2, M.rock, 0, 1.0, 0, l);
    return { g, fire, season, blossomMats }; })();

  /* ---------- helpers for furnishing ---------- */
  const ENTRANCE = () => { frame(FR.W); tile(plane(2.7, 3.4, M.stone, 1.35, .004, 1.7, -HP), 2.7, 3.4); box(.12, .1, 3.4, M.hinoki, 2.7, .05, 1.7); const dg = basic({ color: lin(0xdfeaf0) }); plane(1.9, 2.2, dg, .012, 1.1, 1.7, 0, HP); [-1, 0, 1].forEach(s => box(.03, 2.2, .06, M.frame, .02, 1.1, 1.7 + s * .95)); box(.03, .06, 1.96, M.frame, .02, 2.2, 1.7); const quote = ctex(360, 1100, (g, w, h) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, w, 70); g.fillRect(0, h - 70, w, 70); g.fillStyle = '#1d1f20'; g.font = '500 62px ' + FONT_D; g.textAlign = 'center'; const col = (s, x, y0) => { [...s].forEach((ch, i) => g.fillText(ch, x, y0 + i * 68)); }; col('ねえ君、', 236, 190); col('不思議だと', 164, 190); col('思いませんか', 92, 260); g.fillStyle = '#bf3a22'; g.fillRect(56, 790, 54, 54); g.fillStyle = '#efe9da'; g.font = '500 24px ' + FONT_D; g.fillText('寺田', 83, 814); g.fillText('寅彦', 83, 838); g.fillStyle = '#5a5f62'; g.font = '22px ' + FONT_B; g.fillText('“Don’t you find', w / 2, 930); g.fillText('that strange?”', w / 2, 960); g.fillText('Terada Torahiko', w / 2, 1004); });
    const sc = plane(.5, 1.53, basic({ map: quote }), .7, 1.5, .02, 0, 0); sc.userData.stop = 'welcome'; pickables.push(sc); box(.56, .04, .04, M.woodDark, .7, 2.28, .03); box(.56, .04, .04, M.woodDark, .7, .72, .03); unframe(); };
  const stopIdx = id => STOPS.findIndex(s => s.id === id);
  const tag = (o, id) => { o.userData.stop = id; pickables.push(o); return o; };
  const put = (name, x, z, ry, opts, o) => { o = o || {}; let g; try { g = P[name] ? P[name](opts || {}) : null; } catch (e) { console.warn('prop failed', name, e); g = null; } if (!g) { g = new THREE.Group(); g.userData.size = { w: .5, h: .5, d: .5 }; g.add(new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), M.white)).position.y = .25; }
    g.position.set(x, o.y || 0, z); g.rotation.y = ry || 0; add(g, o.parent); { const fp = tfp(x, z); FURN.push({ o: g, x: fp[0], z: fp[1] }); } if (g.userData.step) { const sp = tfp(x, z); steppers.push({ f: g.userData.step, x: sp[0], z: sp[1] }); }
    const s = g.userData.size || { w: .5, d: .5 }, q = Math.abs(Math.round((ry || 0) / HP)) % 2, w = q ? s.d : s.w, d = q ? s.w : s.d; if (!o.y && o.solid !== false && !o.parent) obs(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    if (o.stop) tag(g, o.stop); return g; };
  /* a framed working board on a wall: the same canvas the label shows */
  const board = (id, x, y, z, ry, w, stop, o) => { const I = Lab.inst(id); if (!I) return null; o = o || {}; const h = w * I.canvas.height / I.canvas.width, g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; ROOT.add(g);
    I.tex = I.tex || new THREE.CanvasTexture(I.canvas); I.tex.encoding = THREE.sRGBEncoding; I.tex.anisotropy = 4; box(w + .09, h + .09, .04, o.frame || M.hinoki, 0, 0, .02, g); const f = plane(w, h, basic({ map: I.tex, toneMapped: false }), 0, 0, .045, 0, 0, g); tag(f, stop || id); const lp = tfp(x, z); live3d.push({ I, x: lp[0], z: lp[1] }); FURN.push({ o: g, x: lp[0], z: lp[1] }); return g; };
  const screenOn = (mesh, id, stop) => { const I = Lab.inst(id); if (!I || !mesh) return; I.tex = I.tex || new THREE.CanvasTexture(I.canvas); I.tex.encoding = THREE.sRGBEncoding; mesh.material = basic({ map: I.tex, toneMapped: false }); const p = new THREE.Vector3(); scene.updateMatrixWorld(true); mesh.getWorldPosition(p); live3d.push({ I, x: p.x, z: p.z }); if (stop) tag(mesh, stop); };
  const plaque = (txt, sub, x, y, z, ry, w) => { const t = ctex(768, 150, (g, W, H) => { g.fillStyle = '#f1f2ee'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f4e79'; g.fillRect(0, 0, 10, H); g.fillStyle = '#17222b'; g.font = '500 50px ' + FONT_D; g.fillText(txt, 34, 70); g.fillStyle = '#52616b'; g.font = '28px ' + FONT_B; g.fillText(sub, 34, 118); }); return plane(w || .7, (w || .7) * 150 / 768, basic({ map: t }), x, y, z, 0, ry); };

  /* ---------- the south corridor: the background boards, on the wall between the fish-room doors ---------- */
  ENTRANCE();
  frame(FR.W); put('shoeShelf', 1.95, .2, 0, {}, { stop: 'welcome' }); put('slippers', 3.05, 1.0, -HP, {}, { solid: false }); put('slippers', 3.05, 2.4, -HP, { color: 0x3f6a8a }, { solid: false }); put('umbrellaStand', .4, 3.0, 0); put('wallClock', 1.8, 3.39, Math.PI, {}, { y: 2.3, solid: false }); put('exitSign', .06, 1.7, HP, {}, { y: 2.45, solid: false }); unframe();
  frame(FR.S);
  board('nutshell', 5.25, 1.6, 3.39, Math.PI, 1.8, 'nutshell'); plaque('The study in a nutshell', 'Start here', 5.25, .74, 3.385, Math.PI);
  board('infer', 17.2, 1.55, 3.39, Math.PI, 1.5); plaque('A brain is shut in the dark', 'The inside view: inference', 17.2, .82, 3.385, Math.PI);
  board('free', 19.0, 1.55, 3.39, Math.PI, 1.5); plaque('Surprise, and a ceiling over it', 'The inside view: free energy', 19.0, .82, 3.385, Math.PI);
  board('kalman', 25.0, 1.55, 3.39, Math.PI, 1.6); plaque('Trust your eyes, or your memory?', 'A corridor aside · Baltieri and Isomura, 2021', 25.0, .8, 3.385, Math.PI);
  put('fireExtinguisher', 20.5, 3.25, Math.PI, {}, { solid: false });
  unframe();
  /* the plan is drawn from ROOMS and DOORS themselves, so it cannot disagree with the building */
  const PLAN = (() => { const NAME = { genkan: ['玄関', 'Entrance'], fishA: ['飼育室', 'Fish room'], rig: ['イメージング室', 'Imaging'], theory: ['理論室', 'Theory'], fish: ['水槽室', 'Reef'], hall: ['図書室', 'Library'], view: ['視聴室', 'Viewing'], acor: ['資料室', 'Earlier work'], culture: ['培養室', 'Culture'], rec: ['計測室', 'Recording'], lib: ['プリズム室', 'Prism'], common: ['談話室', 'Common'], yard: ['中庭', 'Courtyard'] }, KIND = { fishA: 'f', rig: 'f', theory: 'f', acor: 'd', culture: 'd', rec: 'd' };
    const bx = -10.4, bz = -12.2, bw = 38.8, bh = 40.4, fit = (W, H, pad) => { const s = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh), ox = (W - bw * s) / 2, oy = (H - bh * s) / 2; return { s, X: x => ox + (x - bx) * s, Y: z => oy + (z - bz) * s, ix: px => (px - ox) / s + bx, iz: py => (py - oy) / s + bz }; };
    const draw = (g, W, H, o) => { const C = o.col, F = fit(W, H, o.pad || 8), cor = k => k.length === 2 && k[0] === 'c'; g.clearRect(0, 0, W, H); if (o.ground) { g.fillStyle = o.ground; g.fillRect(0, 0, W, H); }
      Object.keys(ROOMS).forEach(k => { const r = ROOMS[k]; g.fillStyle = cor(k) ? C.corr : k === 'yard' ? C.yard : KIND[k] === 'f' ? C.fishFill : KIND[k] === 'd' ? C.dishFill : C.room; g.fillRect(F.X(r.x0), F.Y(r.z0), (r.x1 - r.x0) * F.s, (r.z1 - r.z0) * F.s); });
      Object.keys(ROOMS).forEach(k => { if (cor(k) || k === 'yard') return; const r = ROOMS[k]; g.strokeStyle = KIND[k] === 'f' ? C.fish : KIND[k] === 'd' ? C.dish : C.line; g.lineWidth = o.lw * (k === o.hi ? 2.4 : 1); g.strokeRect(F.X(r.x0), F.Y(r.z0), (r.x1 - r.x0) * F.s, (r.z1 - r.z0) * F.s); });
      g.strokeStyle = C.line; g.lineWidth = o.lw; g.strokeRect(F.X(-3.4), F.Y(-3.4), 22.8 * F.s, 22.8 * F.s); g.strokeRect(F.X(0), F.Y(0), 16 * F.s, 16 * F.s);
      DOORS.forEach(d => { if (d.open) return; const t = o.lw * 1.6 + 1; g.fillStyle = d.b === 'yard' ? C.yard : C.corr; if (d.ax === 'x') g.fillRect(F.X(d.x - .65), F.Y(d.z) - t, 1.3 * F.s, t * 2); else g.fillRect(F.X(d.x) - t, F.Y(d.z - .65), t * 2, 1.3 * F.s); });
      g.beginPath(); g.arc(F.X(8), F.Y(8), 1.05 * F.s, 0, 7); g.fillStyle = C.sphere; g.fill(); [[3.3, 3.3], [12.7, 3.5], [3.5, 12.7], [12.6, 12.5]].forEach(q => { g.beginPath(); g.arc(F.X(q[0]), F.Y(q[1]), 1.5 * F.s, 0, 7); g.fillStyle = C.tree; g.fill(); });
      Object.keys(NAME).forEach(k => { const r = ROOMS[k], cx = F.X((r.x0 + r.x1) / 2), cy = F.Y((r.z0 + r.z1) / 2), small = (r.x1 - r.x0) * F.s < o.fs * 5.2; g.textAlign = 'center'; g.fillStyle = KIND[k] === 'f' ? C.fish : KIND[k] === 'd' ? C.dish : C.text;
        if (o.jp) { let f1 = o.fs * (small ? 1.0 : 1.35); g.font = '500 ' + f1 + 'px ' + FONT_D; const tw = g.measureText(NAME[k][0]).width, rw = (r.x1 - r.x0) * F.s - 14; if (tw > rw) { f1 *= rw / tw; g.font = '500 ' + f1 + 'px ' + FONT_D; } g.fillText(NAME[k][0], cx, cy - (k === 'yard' ? o.fs * 2.6 : o.fs * .2)); g.fillStyle = C.text; g.font = o.fs * .86 + 'px ' + FONT_B; g.fillText(NAME[k][1], cx, cy + (k === 'yard' ? -o.fs * 1.4 : o.fs)); }
        else if (k !== 'genkan') { g.font = (k === o.hi ? '700 ' : '') + o.fs + 'px ' + FONT_B; const wds = NAME[k][1].split(' '); if (wds.length > 1 && small) wds.forEach((s, n) => g.fillText(s, cx, cy + (n - .5) * o.fs * 1.1 + o.fs * .35)); else g.fillText(NAME[k][1], cx, cy + o.fs * .35 + (k === 'yard' ? -3.2 * F.s : 0)); } });
      g.textAlign = 'left'; return F; };
    return { draw, fit, KIND }; })();
  (() => { /* the floor guide: on the corridor wall beside the entrance door, where you meet it on the way in */ const t = ctex(1500, 1220, (g, W, H) => { g.fillStyle = '#f4f5f1'; g.fillRect(0, 0, W, H); g.save(); g.translate(0, 110);
      PLAN.draw(g, W, H - 220, { pad: 30, lw: 4, fs: 26, jp: true, ground: '#f4f5f1', col: { corr: '#e6e9e4', yard: '#d3e2c8', room: '#ffffff', fishFill: '#e3ecf5', dishFill: '#f6e6e1', fish: '#1f4e79', dish: '#bf3a22', line: '#52616b', text: '#17222b', sphere: '#9db4c8', tree: '#f3cfdb' } });
      const F = PLAN.fit(W, H - 220, 30); g.fillStyle = '#bf3a22'; g.beginPath(); g.arc(F.X(-1.7), F.Y(10.9), 13, 0, 7); g.fill(); g.fillStyle = '#17222b'; g.font = '24px ' + FONT_B; g.fillText('you are here', F.X(-1.7) + 20, F.Y(10.9) + 8); g.restore();
      g.fillStyle = '#17222b'; g.font = '500 56px ' + FONT_D; g.fillText('館内案内  Floor guide', 40, 78); g.font = '26px ' + FONT_B; g.fillStyle = '#1f4e79'; g.fillRect(40, H - 62, 40, 10); g.fillStyle = '#17222b'; g.fillText('the 2025 fish study', 94, H - 50); g.fillStyle = '#bf3a22'; g.fillRect(420, H - 62, 40, 10); g.fillStyle = '#17222b'; g.fillText('earlier work: cells in a dish', 474, H - 50); g.fillStyle = '#52616b'; g.fillText('Drawn to scale.', 880, H - 50); });
    const m = plane(1.9, 1.9 * 1220 / 1500, basic({ map: t }), -3.36, 1.55, 10.9, 0, HP); tag(m, 'welcome'); box(.03, 1.9 * 1220 / 1500 + .08, 1.98, M.hinoki, -3.382, 1.55, 10.9); plaque('Floor guide', 'Map, at the top of the screen, shows the same plan', -3.375, .58, 10.9, HP, .7); })();


  /* ================= the back rooms: the dish experiments, moved here whole ================= */
  frame(FR.A);
  /* ---------- culture room ---------- */
  put('cleanBench', 4.02, 6.0, HP, {}, { stop: 'cells' }); put('stool', 4.95, 6.0, 0, {}, { solid: false });
  const dis = put('labBench', 4.0, 8.9, HP, { w: 1.8, shelf: false }, { stop: 'cells' }); put('stereoMicroscope', 4.0, 8.9, HP, {}, { y: .9, stop: 'cells' }); put('washBottle', 4.0, 8.2, 0, {}, { y: .9 }); put('gloveBox', 4.05, 9.6, HP, {}, { y: .9 });
  put('fridge', 4.6, 11.06, Math.PI, {}, { stop: 'cells' }); put('co2Incubator', 6.4, 11.03, Math.PI, { open: true, angle: 1.6 }, { stop: 'grow' }); obs(5.5, 6.9, 10.2, 11.4);
  put('labBench', 8.5, 11.0, Math.PI, { w: 2.0, shelf: false }, { stop: 'grow' }); put('invertedMicroscope', 8.3, 11.0, Math.PI, {}, { y: .9, stop: 'grow' }); put('mediumBottle', 9.05, 11.1, 0, {}, { y: .9 }); put('mediumBottle', 9.2, 11.0, 0, { level: .4 }, { y: .9 }); put('cultureDish', 8.75, 10.85, 0, { medium: true }, { y: .9 }); put('stool', 8.3, 10.2, 0, {}, { solid: false });
  board('grow', 10.3, 1.7, 11.39, Math.PI, 1.3, 'grow', { frame: M.black }); put('eyewash', 6.5, 3.58, 0, {}, { solid: false });
  put('labBench', 11.2, 5.4, -HP, { w: 2.2, shelf: false }, { stop: 'cells' }); put('centrifuge', 11.18, 4.95, -HP, {}, { y: .9, stop: 'cells' }); put('waterBath', 11.18, 5.9, -HP, {}, { y: .9, stop: 'cells' }); put('wasteBin', 11.25, 10.7, -HP);
  put('labCoatRack', 5.3, 3.42, 0, {}, { y: 1.75, solid: false });
  put('labBench', 8.7, 7.3, 0, { w: 2.4, shelf: false }, { stop: 'mea' }); put('pipetteStand', 7.9, 7.3, 0, {}, { y: .9 }); put('tipBox', 8.15, 7.45, 0, {}, { y: .9 }); put('tubeRack', 9.5, 7.2, 0, {}, { y: .9 }); put('meaDish', 9.1, 7.42, 0, {}, { y: .9, stop: 'mea' }); put('meaDish', 9.2, 7.25, .3, {}, { y: .9 }); put('stool', 8.2, 8.1, 0, {}, { solid: false });
  /* a teaching model of the dish, six times life size, on a stand */
  (() => { const d = put('meaDish', 8.7, 7.3, 0, {}, { y: 1.02, stop: 'mea' }); d.scale.setScalar(6); d.rotation.x = -.5; d.position.z = 7.24; box(.05, .14, .05, M.steel, 8.7, .97, 7.3); box(.2, .02, .16, M.steel, 8.7, .91, 7.3); })();
  board('mea', 9.9, 1.6, 3.41, 0, 1.5, 'mea'); plaque('The dish with sixty-four ears', 'Microelectrode array · 多点電極皿', 9.9, .86, 3.415, 0);

  /* ---------- recording room ---------- */
  (() => { /* the recording incubator: a warm box with the dish and its connector inside, door stood open, ribbon cable out to the rack */
    const g = new THREE.Group(); g.position.set(13.5, 0, 10.95); g.rotation.y = Math.PI; ROOT.add(g); tag(g, 'drig'); const iv = std({ color: lin(0xeeeade), roughness: .5 }), inn = std({ color: lin(0xcfd3d2), roughness: .3, metalness: .6 });
    box(.9, .74, .7, M.white, 0, .37, 0, g); [-.4, .4].forEach(x => [-.3, .3].forEach(z => box(.05, .74, .05, M.steel, x, .37, z, g)));
    const y0 = .74; box(.8, .04, .7, iv, 0, y0 + .02, 0, g); box(.8, .04, .7, iv, 0, y0 + .86, 0, g); box(.04, .88, .7, iv, -.38, y0 + .44, 0, g); box(.04, .88, .7, iv, .38, y0 + .44, 0, g); box(.8, .88, .04, iv, 0, y0 + .44, -.33, g);
    plane(.7, .78, inn, 0, y0 + .44, -.3, 0, 0, g); box(.7, .012, .56, inn, 0, y0 + .34, 0, g); const glow = plane(.7, .56, basic({ color: 0xfff1d6 }), 0, y0 + .83, 0, HP, 0, g);
    const door = new THREE.Group(); door.position.set(-.4, y0, .35); door.rotation.y = -1.9; g.add(door); box(.8, .88, .05, iv, .4, .44, 0, door); box(.03, .3, .04, M.steel, .74, .46, .04, door);
    const disp = ctex(256, 96, (q, w, h) => { q.fillStyle = '#0c1612'; q.fillRect(0, 0, w, h); q.fillStyle = '#8df0b6'; q.font = '700 34px ' + FONT_B; q.fillText('37.0 °C', 14, 40); q.fillText('CO₂ 5.0 %', 14, 82); }); plane(.2, .075, basic({ map: disp }), .22, y0 + .93, .0, -HP, 0, g).position.set(.2, y0 + .885, .3);
    const hs = P.headstage ? P.headstage({}) : null; if (hs) { hs.position.set(0, y0 + .346, .02); g.add(hs); if (hs.userData.step) { const sp = tfp(13.5, 10.95); steppers.push({ f: hs.userData.step, x: sp[0], z: sp[1] }); } }
    const rib = box(.09, .006, .5, std({ color: lin(0x9aa3a8) }), .3, y0 + .36, .12, g); obs(13.0, 14.0, 10.55, 11.4);
    const pl = plaque('Recording incubator', 'The dish stays in here for all 14 hours', 13.5, .52, 10.59, Math.PI, .66); })();
  put('amplifierRack', 14.75, 10.98, Math.PI, {}, { stop: 'drig' });
  const pc = put('pcStation', 16.85, 10.95, Math.PI, {}, {}); if (pc.userData.screens) { screenOn(pc.userData.screens[1], 'replay', 'replay'); screenOn(pc.userData.screens[0], 'curves', 'curves'); } put('stool', 16.5, 10.1, 0, {}, { solid: false });
  board('replay', 15.9, 1.95, 11.39, Math.PI, 1.25, 'replay', { frame: M.black }); board('curves', 17.4, 1.95, 11.39, Math.PI, 1.25, 'curves', { frame: M.black });
  put('labBench', 18.15, 6.3, -HP, { w: 2.0, shelf: false }, { stop: 'scope' }); const sco = put('oscilloscope', 18.2, 6.6, -HP, {}, { y: .9, stop: 'scope' }); board('scope', 18.59, 1.75, 6.3, -HP, 1.3, 'scope', { frame: M.black }); put('stool', 17.4, 6.3, 0, {}, { solid: false });
  /* the signal chain, drawn on the west wall */
  (() => { const t = ctex(1400, 520, (g, W, H) => { g.fillStyle = '#f4f5f1'; g.fillRect(0, 0, W, H); g.fillStyle = '#17222b'; g.font = '500 44px ' + FONT_D; g.fillText('信号の流れ  From a neuron to a number', 40, 64);
      const B = [['dish in\nincubator', '64 electrodes'], ['amplifier', 'makes it larger\n100–2,000 Hz'], ['A/D converter', '25,000 samples\na second'], ['computer', 'filter, threshold,\ncount 10–30 ms']], bw = 270, gap = 70; B.forEach((b, i) => { const x = 40 + i * (bw + gap), y = 130; g.strokeStyle = '#1f4e79'; g.lineWidth = 5; g.strokeRect(x, y, bw, 150); g.fillStyle = '#17222b'; g.font = '700 34px ' + FONT_B; b[0].split('\n').forEach((l, k) => g.fillText(l, x + 18, y + 48 + k * 38)); g.fillStyle = '#52616b'; g.font = '27px ' + FONT_B; b[1].split('\n').forEach((l, k) => g.fillText(l, x + 4, y + 196 + k * 34)); if (i < 3) { g.fillStyle = '#1f4e79'; g.beginPath(); g.moveTo(x + bw + 12, y + 62); g.lineTo(x + bw + gap - 20, y + 62); g.lineTo(x + bw + gap - 20, y + 48); g.lineTo(x + bw + gap - 2, y + 75); g.lineTo(x + bw + gap - 20, y + 102); g.lineTo(x + bw + gap - 20, y + 88); g.lineTo(x + bw + 12, y + 88); g.fill(); } });
      g.strokeStyle = '#bf3a22'; g.lineWidth = 5; g.strokeRect(40 + 3 * (bw + gap), 400, bw, 90); g.fillStyle = '#17222b'; g.font = '700 34px ' + FONT_B; g.fillText('stimulator', 58 + 3 * (bw + gap), 456); g.fillStyle = '#bf3a22'; g.fillRect(170, 440, 40 + 3 * (bw + gap) - 170, 6); g.beginPath(); g.moveTo(170, 425); g.lineTo(150, 443); g.lineTo(170, 461); g.fill(); g.fillRect(150, 280, 6, 166); g.fillStyle = '#52616b'; g.font = '27px ' + FONT_B; g.fillText('1 volt pulses to up to 32 electrodes, once a second, through a switch', 230, 426); });
    const m = plane(2.5, 2.5 * 520 / 1400, basic({ map: t }), 11.625, 1.6, 5.6, 0, HP); tag(m, 'drig'); box(.016, .97, 2.56, M.hinoki, 11.611, 1.6, 5.6); })();

  unframe();
  /* ================= the front rooms: the zebrafish study ================= */
  frame(FR.S);
  /* ---------- fish room ---------- */
  [5.0, 6.45, 7.9, 9.35].forEach((x, k) => put('fishRack', x, 11.17, Math.PI, { seed: 3 + k }, { stop: 'meet' }));
  put('labBench', 4.0, 6.4, HP, { w: 2.4, shelf: false }, { stop: 'meet' }); put('stereoMicroscope', 4.0, 6.0, HP, {}, { y: .9, stop: 'meet' }); put('washBottle', 4.0, 7.2, 0, {}, { y: .9 }); put('gloveBox', 4.05, 5.5, HP, {}, { y: .9 }); put('stool', 4.95, 6.2, 0, {}, { solid: false });
  put('labBench', 11.2, 5.4, -HP, { w: 2.2, shelf: true }, {}); put('wasteBin', 11.25, 10.5, -HP); put('labCoatRack', 5.3, 3.42, 0, {}, { y: 1.75, solid: false }); put('eyewash', 6.5, 3.58, 0, {}, { solid: false });
  (() => { /* a small tank on the bench, with one fish in its harness holder beside it */ const gl = std({ color: 0xcfe8f5, transparent: true, opacity: .28, roughness: .1, depthWrite: false }), wa = std({ color: lin(0x7fc4e8), transparent: true, opacity: .35, roughness: .1, depthWrite: false });
    box(.34, .2, .22, gl, 4.0, 1.0, 6.75); box(.33, .15, .21, wa, 4.0, .975, 6.75); const ZF = window.LabZebrafish, f = new THREE.Mesh(ZF.geo, ZF.mat); f.scale.set(.02, .02, .02); f.position.set(4.0, .99, 6.75); f.rotation.y = HP; ROOT.add(f); })();
  (() => { /* the poster: an adult zebrafish, with the part of the brain that is imaged */ const t = ctex(1200, 760, (g, W, H) => { g.fillStyle = '#f4f5f1'; g.fillRect(0, 0, W, H); g.fillStyle = '#17222b'; g.font = '500 54px ' + FONT_D; g.fillText('ゼブラフィッシュ  Zebrafish', 40, 74); g.fillStyle = '#52616b'; g.font = '28px ' + FONT_B; g.fillText('Danio rerio · adult · about 3 to 4 cm', 40, 118);
      g.save(); g.translate(600, 360); g.fillStyle = '#dfe6ea'; g.strokeStyle = '#17222b'; g.lineWidth = 4; g.beginPath(); g.moveTo(-430, 0); g.bezierCurveTo(-380, -110, -80, -130, 240, -40); g.lineTo(430, -120); g.lineTo(390, 0); g.lineTo(430, 120); g.lineTo(240, 40); g.bezierCurveTo(-80, 130, -380, 110, -430, 0); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#1f4e79'; g.lineWidth = 9; [-52, -18, 18, 52].forEach(y => { g.beginPath(); g.moveTo(-250, y * .9); g.bezierCurveTo(-60, y * 1.15, 120, y * .7, 270, y * .34); g.stroke(); });
      g.fillStyle = '#17222b'; g.beginPath(); g.arc(-360, -14, 20, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-366, -20, 6, 0, 7); g.fill();
      g.fillStyle = '#bf3a22'; g.beginPath(); g.ellipse(-322, -52, 30, 17, -.3, 0, 7); g.fill(); g.fillStyle = 'rgba(31,78,121,.5)'; g.beginPath(); g.ellipse(-268, -56, 30, 20, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(-216, -50, 26, 18, 0, 0, 7); g.fill();
      g.strokeStyle = '#bf3a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(-322, -70); g.lineTo(-250, -190); g.stroke(); g.restore();
      g.fillStyle = '#bf3a22'; g.font = '500 34px ' + FONT_D; g.fillText('終脳  telencephalon', 370, 160); g.fillStyle = '#17222b'; g.font = '26px ' + FONT_B; g.fillText('the forebrain: the part that is imaged', 370, 196);
      g.fillStyle = '#52616b'; g.font = '26px ' + FONT_B; ['Its nerve cells carry a protein that glows when a cell fires.', 'The head is held still under the microscope; the tail is free.', 'A simple drawing. The brain is not to scale.'].forEach((s, k) => g.fillText(s, 40, 610 + k * 40)); });
    const m = plane(1.7, 1.7 * 760 / 1200, basic({ map: t }), 9.7, 1.6, 3.415, 0, 0); tag(m, 'meet'); box(1.76, 1.14, .02, M.hinoki, 9.7, 1.6, 3.408); })();

  /* ---------- imaging room: the rig ---------- */
  board('task', 18.59, 1.6, 6.3, -HP, 2.3, 'task', { frame: M.black }); plaque('Do the fish’s task', 'The screen the fish sees, made large', 18.585, .62, 6.3, -HP, .8);
  board('imaging', 11.61, 1.6, 5.7, HP, 1.6, 'imaging', { frame: M.black }); board('learn', 17.0, 1.6, 3.41, 0, 1.5, 'learn', { frame: M.black });

  unframe();
  /* ---------- earlier-work gallery (資料室), east wing, north of the hall ---------- */
  board('film', 21.5, 1.55, -3.39, 0, 1.75, 'film', { frame: M.black }); plaque('The dish experiment in two minutes', 'Select the frame to play', 21.5, .78, -3.385, 0);
  board('mix', 25.3, 1.55, -3.39, 0, 1.6); plaque('Two voices, thirty-two ears', 'The puzzle set to the cells', 25.3, .8, -3.385, 0);
  board('reverse', 27.39, 1.6, -1.55, -HP, 2.1, 'reverse', { frame: M.white }); board('energy', 27.39, 1.6, 1.85, -HP, 1.9, 'energy', { frame: M.white });
  (() => { const t = ctex(900, 420, (g, W, H) => { g.fillStyle = '#f4f5f1'; g.fillRect(0, 0, W, H); g.fillStyle = '#bf3a22'; g.font = '500 60px ' + FONT_D; g.fillText('資料室', 40, 90); g.fillStyle = '#17222b'; g.font = '500 44px ' + FONT_D; g.fillText('Earlier work: the dish', 40, 160); g.fillStyle = '#52616b'; g.font = '28px ' + FONT_B; ['2015 to 2023. Brain cells grown on 64 electrodes,', 'and the first test of the method the fish study uses.', 'The two dish laboratories are next door, on the north side.'].forEach((s, k) => g.fillText(s, 40, 230 + k * 42)); });
    const m = plane(1.6, .75, basic({ map: t }), 24.6, 1.6, 3.69, 0, Math.PI); tag(m, 'aintro'); box(1.66, .81, .02, M.hinoki, 24.6, 1.6, 3.695);
    box(1.8, .05, .42, M.hinoki, 23.4, .42, .2); [-.8, .8].forEach(s => box(.05, .4, .38, M.hinoki, 23.4 + s, .2, .2)); obs(22.5, 24.3, -.05, .45); })();

  /* ---------- library (図書室), east wing, on the axis from the entrance through the courtyard: every paper the building draws on, on an open rack beside the names of the people the work stands on ---------- */
  (() => { const PAPERS = window.LAB_PAPERS || [], R = ROOMS.hall, cols = ['#1f4e79', '#bf3a22', '#55773a', '#52616b'];
    const cover = p => ctex(300, 400, (g, W, H) => { g.fillStyle = '#f7f6f0'; g.fillRect(0, 0, W, H); g.fillStyle = cols[p.k % 4]; g.fillRect(0, 0, W, 58); g.fillStyle = '#fff'; g.font = '24px ' + FONT_B; g.fillText(p.where, 14, 38); g.fillStyle = '#17222b'; g.font = '500 27px ' + FONT_D; let ln = '', y = 104; p.title.split(' ').forEach(wd => { if (g.measureText(ln + wd).width > 268) { if (y < 300) g.fillText(ln, 16, y); ln = ''; y += 33; } ln += wd + ' '; }); if (y < 300) g.fillText(ln, 16, y); g.fillStyle = '#52616b'; g.font = '21px ' + FONT_B; g.fillText(p.who, 16, 348); g.fillText(String(p.year), 16, 378); });
    /* the rack, on the north wall */ const z = R.z0 + .02, n = PAPERS.length, perRow = Math.ceil(n / 3), cx = (R.x0 + R.x1) / 2, x0 = cx - (perRow - 1) * .29;
    box(perRow * .58 + .3, 1.75, .05, M.hinoki, cx, 1.32, z + .02); [0, 1, 2].forEach(r => box(perRow * .58 + .2, .03, .12, M.hinoki, cx, .62 + r * .58, z + .09));
    PAPERS.forEach((p, k) => { const r = 2 - Math.floor(k / perRow), c = k % perRow, m = plane(.36, .48, basic({ map: cover(p) }), x0 + c * .58, .9 + r * .58, z + .075, 0, 0); tag(m, 'library'); });
    plaque('図書室  Library', 'Select any paper for its link', cx, 2.42, z + .03, 0, .9);
    put('bookshelf', R.x0 + .2, R.z0 + 1.1, HP, { seed: 4 }, { stop: 'library' }); put('bookshelf', R.x0 + .2, R.z1 - 1.1, HP, { seed: 9 }, { stop: 'library' }); })();


  /* ---------- prism playroom (プリズム室), west wing, beside the entrance ---------- */
  board('prism', -9.39, 1.6, 14.75, HP, 2.5, 'prism'); plaque('Prism glasses, and an attention switch', 'A playroom · Yoshihara and Isomura, 2026', -9.385, .42, 14.75, HP, .95);

  /* ---------- common room (談話室), east wing, south of the hall: tatami, a low table, tea ---------- */
  (() => { const R = ROOMS.common, cx = (R.x0 + R.x1) / 2 + .4, cz = (R.z0 + R.z1) / 2; box(1.3, .05, .8, M.hinoki, cx, .33, cz); [[-.58, -.33], [.58, -.33], [-.58, .33], [.58, .33]].forEach(q => box(.06, .31, .06, M.hinoki, cx + q[0], .155, cz + q[1])); obs(cx - .65, cx + .65, cz - .4, cz + .4);
    [[cx - .35, cz - .85, 0x2d4a6b], [cx + .35, cz - .85, 0x8b3a2b], [cx - .35, cz + .85, 0x8b3a2b], [cx + .35, cz + .85, 0x2d4a6b]].forEach(q => box(.5, .07, .5, std({ color: lin(q[2]), roughness: 1 }), q[0], .035, q[1]));
    put('kettleCorner', R.x1 - .3, R.z0 + .9, -HP, {}, {}); const cup = std({ color: lin(0xf2efe6), roughness: .4 }); [[-.2, -.1], [.25, .12]].forEach(q => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.04, .033, .07, 14), cup); m.position.set(cx + q[0], .39, cz + q[1]); scene.add(m); });
    /* an alcove wall with one scroll: the Kalman line, written out */ const t = ctex(300, 900, (g, W, H) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, W, 60); g.fillRect(0, H - 60, W, 60); g.fillStyle = '#1d1f20'; g.font = '500 78px ' + FONT_D; g.textAlign = 'center'; [...'一期一会'].forEach((c, k) => g.fillText(c, W / 2, 190 + k * 110)); g.fillStyle = '#5a5f62'; g.font = '22px ' + FONT_B; g.fillText('one meeting,', W / 2, 700); g.fillText('one chance', W / 2, 730); });
    plane(.42, 1.26, basic({ map: t }), R.x1 - .02, 1.5, cz + 1.4, 0, -HP); plaque('談話室  Common room', 'Tea, and arguments about priors', R.x1 - .03, .5, cz - 1.2, -HP, .8); })();

  frame(FR.S);
  /* ---------- theory room ---------- */
  board('network', 22.1, 1.6, 11.39, Math.PI, 2.3, 'network', { frame: M.white }); box(2.4, .04, .08, M.steel, 22.1, .8, 11.35); [[-.6, 0xbf3a22], [-.45, 0x1f4e79], [-.3, 0x17222b]].forEach(q => box(.12, .02, .02, std({ color: lin(q[1]) }), 22.1 + q[0], .83, 11.34));
  board('predict', 25.59, 1.6, 7.4, -HP, 1.9, 'predict', { frame: M.white });
  put('deskTheory', 19.05, 7.0, HP, {}, { stop: 'claims' }); put('officeChair', 19.9, 7.0, -HP, {}, { solid: false }); put('bookshelf', 18.8, 9.7, HP, {}, { stop: 'claims' }); put('bookshelf', 18.8, 4.6, HP, {}, { stop: 'claims' }); 
  unframe();
  /* ---------- the reef, on the north side ---------- */
  let reef = null; frame(FR.N);
  if (window.LabReef) { try { reef = Lab.reef = LabReef.create({ L: 3.2, H: .9, D: .8, base: .85, seed: 7 }); reef.group.position.set(30.4, 0, 10.92); reef.group.rotation.y = Math.PI; ROOT.add(reef.group); obs(28.6, 32.2, 10.3, 11.4); if (reef.pick) { reef.pick.userData.act = hit => { if (Lab.current !== stopIdx('reef')) { Lab.visit(stopIdx('reef')); return; } if (hit.uv) reef.feed((hit.uv.x - .5) * 3.2, hit.uv.y * .9); }; pickables.push(reef.pick); } } catch (e) { console.warn('reef failed', e); } }
  board('reefnum', 33.99, 1.7, 8.6, -HP, 1.3, 'reef', { frame: M.black });
  [[26.6, 5.2], [26.6, 6.6]].forEach(q => { box(.9, .05, .4, M.hinoki, q[0], .42, q[1]); [-.4, .4].forEach(s => box(.05, .4, .36, M.hinoki, q[0] + s, .2, q[1])); }); obs(26.1, 27.1, 4.9, 6.9);
  const fishLight = new THREE.PointLight(0x66a8ff, .5, 9, 1.6); fishLight.position.set(30.4, 1.9, 8.4); ROOT.add(fishLight);
  plaque('The reef', 'Select the glass to drop food', 30.4, .52, 10.4, Math.PI, .7);

  unframe();
  frame(FR.E);
  /* ---------- hall of predecessors: wooden name slips in four rows, and a tablet ---------- */
  (() => { const H = { x0: 34, x1: 42, z0: -2.6, z1: 6, h: 3.4 }, G = [['皿', 'The dish', ['C. A. Thomas  1972', 'Guenter Gross  1977', 'Jerome Pine  1980', '神保泰彦  Jimbo', '川名明夫  Kawana', 'Shahaf & Marom  2001', 'Steve Potter  2001']], ['学習', 'Learning', ['Donald Hebb  1949', 'Bi & Poo  1998', 'Gina Turrigiano  1998']], ['源', 'Sources', ['Jutten & Hérault  1991', 'Pierre Comon  1994', 'Bell & Sejnowski  1995', '甘利俊一  Amari', '豊泉太郎  Toyoizumi']], ['推論', 'Inference', ['H. von Helmholtz  1867', 'Horace Barlow  1961', 'Dayan & Hinton  1995', 'Rao & Ballard  1999', 'Karl Friston  2006']]];
    const slip = name => ctex(96, 520, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#d9bf8f'); gr.addColorStop(.5, '#e6d0a4'); gr.addColorStop(1, '#d2b685'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,90,50,.25)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(8 + k * 10, 0); g.bezierCurveTo(4 + k * 10, h * .3, 14 + k * 10, h * .6, 8 + k * 10, h); g.stroke(); } g.fillStyle = '#1b1c1d'; const parts = name.split('  '), jp = /[　-鿿]/.test(parts[0]);
      if (jp) { g.font = '500 58px ' + FONT_D; g.textAlign = 'center'; [...parts[0]].forEach((c, i) => g.fillText(c, w / 2, 86 + i * 66)); g.font = '24px ' + FONT_B; g.save(); g.translate(w / 2 + 9, h - 20); g.rotate(-HP); g.textAlign = 'left'; g.fillText(parts[1] || '', 0, 0); g.restore(); }
      else { g.save(); g.translate(w / 2 + 14, 28); g.rotate(HP); g.textAlign = 'left'; g.font = '500 40px ' + FONT_D; g.fillText(parts[0], 0, 0); g.font = '26px ' + FONT_B; g.fillStyle = '#6a5a3c'; g.fillText(parts[1] || '', g.measureText(parts[0]).width * 1.52 + 26, 0); g.restore(); } });
    /* east wall: two tiers of slips on rails */
    const x = H.x1 - .02; let z = H.z0 + .9; G.forEach((grp, gi) => { const tier = gi < 2 ? 0 : 1; if (gi === 2) z = H.z0 + .9; const y = tier ? .85 : 2.1; const head = ctex(220, 300, (g, w, h) => { g.fillStyle = '#ece7da'; g.fillRect(0, 0, w, h); g.fillStyle = '#bf3a22'; g.font = '500 110px ' + FONT_D; g.textAlign = 'center'; g.fillText(grp[0], w / 2, 150); g.fillStyle = '#3a3f42'; g.font = '32px ' + FONT_B; g.fillText(grp[1], w / 2, 230); }); plane(.5, .68, basic({ map: head }), x, y, z + .2, 0, -HP); z += .8;
      const z0 = z; grp[2].forEach(n => { const m = plane(.19, 1.03, basic({ map: slip(n) }), x - .03, y, z, 0, -HP); tag(m, 'hall'); z += .25; }); box(.04, .04, z - z0 + .12, M.woodDark, x - .02, y + .55, (z0 + z) / 2 - .12); z += .45; });
    /* the tablet, in the shape of a shrine offering board */
    const tab = ctex(1100, 760, (g, w, h) => { g.clearRect(0, 0, w, h); g.beginPath(); g.moveTo(0, 150); g.lineTo(w / 2, 0); g.lineTo(w, 150); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e2c995'); gr.addColorStop(1, '#d4b57d'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#6b4a31'; g.lineWidth = 12; g.stroke();
      g.fillStyle = '#1b1c1d'; g.font = '500 64px ' + FONT_D; g.textAlign = 'center'; g.fillText('奉納', w / 2, 150); g.textAlign = 'left'; g.font = '500 54px ' + FONT_D; g.fillStyle = '#bf3a22'; g.fillText('問', 60, 250); g.fillStyle = '#1b1c1d'; g.font = '34px ' + FONT_B; ['Two lamps, hidden, each lit or dark by the toss of a coin.', 'Thirty-two lanterns: sixteen copy the first lamp three times', 'in four, sixteen the second. You see only the lanterns.', 'Which lamps are lit?'].forEach((l, i) => g.fillText(l, 140, 240 + i * 46));
      [[300, 500, '#bf3a22'], [800, 500, '#1f4e79']].forEach(q => { g.beginPath(); g.arc(q[0], q[1], 46, 0, 7); g.fillStyle = q[2]; g.fill(); }); for (let i = 0; i < 32; i++) { const lx = 190 + (i % 16) * 48, ly = i < 16 ? 590 : 640; g.strokeStyle = 'rgba(40,30,20,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(300, 546); g.lineTo(lx, ly - 12); g.moveTo(800, 546); g.lineTo(lx, ly - 12); g.stroke(); g.beginPath(); g.arc(lx, ly, 13, 0, 7); g.fillStyle = (i * 7 + 3) % 5 < 2 ? '#1b1c1d' : '#f3ead2'; g.fill(); g.strokeStyle = '#1b1c1d'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = '#bf3a22'; g.font = '500 54px ' + FONT_D; g.fillText('答', 60, 726); g.fillStyle = '#1b1c1d'; g.font = '34px ' + FONT_B; g.font = '29px ' + FONT_B; g.fillText('Add ln 7 for each of a lamp’s own lanterns that agrees, ln 5⁄3 for each of', 140, 700); g.fillText('the others. The cells’ connections drifted toward these weights.', 140, 736); });
    const tm = plane(2.4, 2.4 * 760 / 1100, basic({ map: tab, transparent: true, alphaTest: .5 }), 34.03, 1.75, -7.5, 0, HP); tag(tm, 'mix');
    /* a bench, a low light, a vase with one branch */
    box(2.2, .06, .5, M.hinoki, 39.2, .42, 2.3); [-1, 1].forEach(s => box(.06, .4, .46, M.hinoki, 39.2 + s * 1.0, .2, 2.3)); obs(38.0, 40.4, 2.0, 2.6);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { plane(.8, .8, basic({ color: 0xfff2dc }), 36 + i * 2, H.h - .01, -.4 + j * 4, HP); [[.42, 0, .04, .86], [-.42, 0, .04, .86], [0, .42, .86, .04], [0, -.42, .86, .04]].forEach(q => box(q[2], .05, q[3], M.woodDark, 36 + i * 2 + q[0], H.h - .02, -.4 + j * 4 + q[1])); }
    [[H.x0 + .01, HP], [H.x1 - .012, -HP]].forEach(q => { box(.03, .12, H.z1 - H.z0, M.woodDark, q[0] + (q[1] > 0 ? .01 : -.01), H.h - .5, (H.z0 + H.z1) / 2); }); [H.z0 + .02, H.z1 - .02].forEach(z2 => box(H.x1 - H.x0, .12, .03, M.woodDark, 38, H.h - .5, z2));
    const al = box(1.4, .5, .5, M.woodDark, 38, .25, 5.7); const vase = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, .34, 12), std({ color: lin(0x2a3a44), roughness: .3 })); vase.position.set(38, .67, 5.7); ROOT.add(vase); const br = new THREE.Mesh(new THREE.CylinderGeometry(.008, .012, .9, 5), M.bark); br.position.set(38.12, 1.2, 5.7); br.rotation.z = -.3; ROOT.add(br);
    const bc = yard.season === 'spring' ? 0xf6d5df : yard.season === 'autumn' ? 0xe9bf2e : yard.season === 'summer' ? 0x5b8a3a : 0xf3f0ea; [[38.2, 1.5], [38.3, 1.66], [38.12, 1.34], [38.26, 1.58]].forEach((q, i) => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.045, 0), std({ color: lin(bc), roughness: 1 })); b.position.set(q[0], q[1], 5.7 + (i % 2 ? .04 : -.04)); ROOT.add(b); });
    obs(37.2, 38.8, 5.3, 6); })();

  /* ---------- the visitors' book on its stand: the open pages show the latest entries, in their own hands ---------- */
  (() => { const g = new THREE.Group(); g.position.set(35.6, 0, 5.45); g.rotation.y = Math.PI; ROOT.add(g); tag(g, 'book'); box(.07, .92, .07, M.woodDark, 0, .46, 0, g); box(.5, .04, .4, M.woodDark, 0, .02, 0, g);
    const top = new THREE.Group(); top.position.set(0, .96, .02); top.rotation.x = .42; g.add(top); box(.78, .03, .5, M.hinoki, 0, 0, 0, top); box(.78, .03, .03, M.hinoki, 0, .03, .25, top);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const q = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8;
    const pg = plane(.7, .4375, basic({ map: tex }), 0, .022, -.01, -HP, 0, top); box(.72, .016, .455, std({ color: lin(0x2d4a6b), roughness: .9 }), 0, .012, -.01, top);
    const draw = () => { const B = Lab.book, W = 1024, H = 640; q.fillStyle = '#f5f1e6'; q.fillRect(0, 0, W, H); q.fillStyle = 'rgba(60,50,30,.10)'; q.fillRect(W / 2 - 3, 0, 6, H); q.strokeStyle = 'rgba(40,60,90,.16)'; q.lineWidth = 1.5; for (let y = 96; y < H - 20; y += 44) { q.beginPath(); q.moveTo(40, y); q.lineTo(W / 2 - 30, y); q.moveTo(W / 2 + 30, y); q.lineTo(W - 40, y); q.stroke(); }
      q.fillStyle = '#bf3a22'; q.font = '500 38px ' + FONT_D; q.textAlign = 'left'; q.fillText('芳名帳', 44, 56); q.fillStyle = '#52616b'; q.font = '22px ' + FONT_B; q.fillText('Visitors’ book', 176, 54);
      const es = B ? B.entries.slice(0, 4) : []; if (!es.length) { q.fillStyle = '#7b8790'; q.font = '34px ' + (B ? B.hand(0) : FONT_B); q.fillText(B && B.state === 'open' ? 'The first page is yours.' : 'Select the book to sign it.', 60, 180); }
      es.forEach((en, k) => { const x0 = k < 2 ? 50 : W / 2 + 40, y0 = (k % 2) * 270 + 128, wmax = W / 2 - 100; q.fillStyle = '#1f4e79'; q.font = '34px ' + B.hand(en.hand); let ln = '', y = y0, lines = 0; String(en.text).replace(/\s+/g, ' ').split('').forEach(ch => { if (lines > 3) return; if (q.measureText(ln + ch).width > wmax) { q.fillText(ln, x0, y); ln = ''; y += 44; lines++; } ln += ch; }); if (lines <= 3) q.fillText(ln, x0, y); q.fillStyle = '#52616b'; q.font = '26px ' + B.hand(en.hand); q.textAlign = 'right'; if (en.name) q.fillText('— ' + String(en.name).slice(0, 26), x0 + wmax, Math.min(y + 44, y0 + 220)); q.textAlign = 'left'; });
      tex.needsUpdate = true; };
    draw(); if (Lab.book) Lab.book.subs.push(draw); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(draw, 300));
    /* a brush and an inkstone beside it */ box(.012, .012, .2, M.bark, .3, .03, .05, top); box(.09, .02, .13, M.black, .32, .028, -.14, top);
    obs(35.25, 35.95, 5.15, 5.75); plaque('Visitors’ book', '芳名帳 · select to sign', 35.6, 1.72, 5.985, Math.PI, .6); })();

  unframe();
  frame(FR.V);
  /* ---------- viewing room: a dark room, one large screen, benches and cushions ---------- */
  (() => { board('talk', 38, 1.7, 11.39, Math.PI, 4.2, 'talk', { frame: M.black }); plaque('In his own words', 'The talk opens on YouTube from the label', 38, .42, 11.385, Math.PI, .8);
    [36.3, 38, 39.7].forEach(x => { box(1.3, .05, .42, M.hinoki, x, .4, 9.0); [-.58, .58].forEach(s => box(.05, .38, .38, M.hinoki, x + s, .19, 9.0)); box(.5, .06, .4, std({ color: lin(0x2d4a6b), roughness: 1 }), x - .3, .455, 9.0); box(.5, .06, .4, std({ color: lin(0x8b3a2b), roughness: 1 }), x + .3, .455, 9.0); }); obs(35.6, 40.4, 8.75, 9.25);
    const glow = new THREE.PointLight(0xbfd6ff, .5, 8, 1.6); glow.position.set(38, 1.8, 9.8); ROOT.add(glow); [35, 41].forEach(x => plane(.25, .25, basic({ color: 0xffe2b0 }), x, RH - .01, 7.2, HP)); })();

  unframe();
  /* ---------- where each stop stands and looks ---------- */
  const P2 = (f, q) => { const c = Math.round(Math.cos(f[0])), s = Math.round(Math.sin(f[0])), t = (x, z) => [x * c + z * s + f[1], -x * s + z * c + f[2]], a = t(q[0], q[1]), b = t(q[2], q[4]); return [a[0], a[1], b[0], q[3], b[1]]; };
  const POSE = {}, pose = (f, o) => Object.keys(o).forEach(k => { POSE[k] = P2(f, o[k]); });
  pose(FR.W, { welcome: [2.4, 2.6, 1.3, 1.2, 0] });
  pose(FR.S, { nutshell: [5.25, 1.2, 5.25, 1.55, 3.4], infer: [17.2, 1.35, 17.2, 1.5, 3.4], free: [19.0, 1.35, 19.0, 1.5, 3.4], kalman: [25.0, 1.3, 25.0, 1.5, 3.4],
    meet: [7.4, 8.3, 7.2, 1.1, 11.2], rig: [14.4, 9.5, 14.4, .9, 10.42], imaging: [13.6, 5.7, 11.6, 1.6, 5.7], task: [16.0, 6.3, 18.6, 1.55, 6.3], learn: [17.0, 5.9, 17.0, 1.6, 3.4],
    network: [22.1, 8.2, 22.1, 1.55, 11.4], predict: [23.0, 7.4, 25.6, 1.55, 7.4], claims: [21.0, 7.4, 19.0, 1.0, 7.0] });
  pose(FR.N, { reef: [30.4, 7.5, 30.4, 1.25, 11.0] });
  pose(FR.E, { hall: [35.3, 1.7, 42, 1.6, 1.7], library: [38, 1.0, 38, 1.45, -2.6], book: [35.6, 3.6, 35.6, 1.0, 5.5] });
  pose(FR.V, { talk: [38.4, 7.2, 38.2, 1.65, 11.4] });
  pose(FR.A, { cells: [6.1, 6.6, 4.0, 1.25, 6.3], grow: [8.3, 8.2, 8.3, 1.25, 11.2], mea: [9.1, 9.0, 9.2, 1.25, 5.6], drig: [14.2, 8.5, 14.1, 1.1, 11.0], scope: [16.8, 6.3, 18.6, 1.45, 6.3], replay: [15.9, 9.0, 15.9, 1.75, 11.4], curves: [17.3, 9.0, 17.4, 1.75, 11.4] });
  pose([0, 0, 0], { aintro: [22.6, .9, 24.6, 1.5, 3.7], film: [21.5, -.9, 21.5, 1.5, -3.4], mix: [25.3, -.9, 25.3, 1.5, -3.4], reverse: [24.6, -1.55, 27.4, 1.55, -1.55], energy: [24.8, 1.85, 27.4, 1.55, 1.85], dclaims: [22.2, 1.6, 24.6, 1.5, 3.7], live: [9.55, 25.35, 9.75, 1.1, 27.1], prism: [-6.6, 14.75, -9.4, 1.55, 14.75] });

  /* ---------- walking ---------- */
  const EYE = 1.58, pos = new THREE.Vector3(-5.0, EYE, 8.0), look = { yaw: -HP, pitch: -.02 }; let glide = null;
  const free = (x, z) => { const m = .28; let ok = false; for (const r of WALK) { if (x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m) { ok = true; break; } }
    if (!ok) for (const d of DOORS) { if (d.open) continue; if (d.ax === 'x' ? Math.abs(x - d.x) < DW / 2 - .2 && Math.abs(z - d.z) < m + .05 : Math.abs(z - d.z) < DW / 2 - .2 && Math.abs(x - d.x) < m + .05) { ok = true; break; } }
    if (!ok) return false; for (const o of obstacles) if (x > o.x0 - .22 && x < o.x1 + .22 && z > o.z0 - .22 && z < o.z1 + .22) return false; return true; };
  const route = (from, to) => { const a = roomAt(from.x, from.z), b = roomAt(to.x, to.z); if (!a || !b || a === b) return [to]; const prev = { [a]: null }, q = [a]; while (q.length) { const r = q.shift(); if (r === b) break; DOORS.forEach(d => { const n = d.a === r ? d.b : d.b === r ? d.a : null; if (n && !(n in prev)) { prev[n] = [r, d]; q.push(n); } }); }
    const pts = []; let r = b; while (prev[r]) { const d = prev[r][1], off = .7; pts.unshift(d.ax === 'x' ? { x: d.x, z: d.z + (ROOMS[r].z0 >= d.z - .01 ? off : -off) } : { x: d.x + (ROOMS[r].x0 >= d.x - .01 ? off : -off), z: d.z }); pts.unshift(d.ax === 'x' ? { x: d.x, z: d.z + (ROOMS[r].z0 >= d.z - .01 ? -off : off) } : { x: d.x + (ROOMS[r].x0 >= d.x - .01 ? -off : off), z: d.z }); r = prev[r][0]; } pts.push(to); return pts; };
  const yawTo = (dx, dz) => Math.atan2(-dx, -dz), angLerp = (a, b, u) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * u; };
  const goTo = (tx, tz, yaw, pitch, quick) => { const pts = [{ x: pos.x, z: pos.z }].concat(route(pos, { x: tx, z: tz })), segs = []; let len = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); segs.push(l); len += l; }
    glide = { pts, segs, len, t: 0, dur: quick ? .01 : Math.max(.9, Math.min(6, len / 3.4)), y0: look.yaw, p0: look.pitch, yaw, pitch }; };
  const visit3d = (i, opt) => { const s = STOPS[i], q = POSE[s.id]; if (!q) return; const dx = q[2] - q[0], dz = q[4] - q[1], d = Math.hypot(dx, dz); goTo(q[0], q[1], yawTo(dx, dz) - (innerWidth > 760 && !Lab.plain ? .17 : 0), Math.atan2(q[3] - EYE, d) - (innerWidth > 760 ? 0 : .16), opt.instant); };
  Lab.onVisit.push(visit3d);

  /* ---------- input ---------- */
  const keys = {}; let drag = null, moved = 0; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || document.querySelector('dialog[open]')) return; keys[e.key.toLowerCase()] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault(); }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const hitAt = (cx, cy) => { const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const hs = ray.intersectObjects(pickables, true); for (const h of hs) { let o = h.object; while (o) { if (o.userData.act) return { act: o.userData.act, h }; if (o.userData.stop) return { stop: o.userData.stop, h }; if (o.userData.floor) return { floor: true, h }; o = o.parent; } } return null; };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: look.yaw, pitch: look.pitch }; moved = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', e => { if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy)); if (moved > 5) { glide = glide && glide.t / glide.dur > .98 ? null : glide; look.yaw = drag.yaw + dx * .0042; look.pitch = Math.max(-1.1, Math.min(1.1, drag.pitch + dy * .0042)); if (glide) { glide.yaw = look.yaw; glide.pitch = look.pitch; glide.y0 = look.yaw; glide.p0 = look.pitch; } } } else if (e.pointerType === 'mouse') { const h = hitAt(e.clientX, e.clientY); canvas.classList.toggle('over', !!(h && (h.stop || h.act))); } });
  const up = e => { canvas.classList.remove('dragging'); if (!drag) return; drag = null; if (moved > 5) return; const h = hitAt(e.clientX, e.clientY); if (!h) return; if (h.act) h.act(h.h); else if (h.stop) { const i = stopIdx(h.stop); if (i === Lab.current && !Lab.labelOpen) Lab.openLabel(true); else if (i === Lab.current && h.stop === 'film') { const I = Lab.inst('film'); I.ex.toggle(); } else Lab.visit(i); } else if (h.floor) { const p = h.h.point; if (free(p.x, p.z)) goTo(p.x, p.z, yawTo(p.x - pos.x, p.z - pos.z), look.pitch * .5); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('dragging'); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const f = -Math.sign(e.deltaY) * .5, nx = pos.x - Math.sin(look.yaw) * f, nz = pos.z - Math.cos(look.yaw) * f; glide = null; if (free(nx, pos.z)) pos.x = nx; if (free(pos.x, nz)) pos.z = nz; }, { passive: false });

  /* ---------- theme: day lab or night lab ---------- */
  /* ---------- the sky: keeps the visitor's local time. Sun and moon, stars, drifting cloud, and light that follows ---------- */
  const SKY = (() => { const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, moonDir: { value: new THREE.Vector3(0, -1, 0) }, moonA: { value: 0 } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vD; uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 moonDir; uniform float moonA;\nvoid main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.5)); float s = max(dot(d, sunDir), 0.0); c += sunCol * (pow(s, 5.0) * 0.22 + pow(s, 50.0) * 0.45 + smoothstep(0.9993, 0.9997, s) * 3.0); float m = max(dot(d, moonDir), 0.0); c += vec3(0.82, 0.88, 1.0) * moonA * (pow(m, 300.0) * 0.25 + smoothstep(0.9995, 0.9998, m) * 1.6); gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}' })); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome); scene.background = null; renderer.setClearColor(0x0a1220, 1);
    const R = (() => { let s = 777; return () => { s = s * 16807 % 2147483647; return s / 2147483647; }; })();
    const sp = []; for (let k = 0; k < 700; k++) { const a = R() * 6.283, y = R() * .96 + .02, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 96, y * 96, Math.sin(a) * r * 96); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); stars.renderOrder = -9; stars.frustumCulled = false; scene.add(stars);
    const ct = ctex(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let k = 0; k < 16; k++) { const x = 40 + R() * 176, y = 44 + R() * 40, r = 22 + R() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
    const clouds = []; for (let k = 0; k < 9; k++) { const m = new THREE.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, opacity: .8 }), s = new THREE.Sprite(m); s.position.set(-60 + R() * 150, 16 + R() * 22, -30 - R() * 45); const sc = 22 + R() * 26; s.scale.set(sc, sc * .42, 1); s.renderOrder = -8; scene.add(s); clouds.push(s); }
    const lamp = new THREE.PointLight(0xffc98a, 0, 11, 1.6); lamp.position.set(4.9, 1.2, 10.9); scene.add(lamp);
    const yardBase = [M.gravel, M.moss, M.plaster, M.rock, M.bark, M.tile].concat(yard.blossomMats).map(m => [m, m.color.clone()]);
    const C = h => lin(h), nTop = C(0x050a18), nHor = C(0x0e1a34), dTop = C(0x2f74cf), dHor = C(0xcfe6f6), tTop = C(0x28386a), tHor = C(0xf2a06a), tmp = new THREE.Color(), tmp2 = new THREE.Color(), ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const MODES = [['now', null], ['dawn', 6.35], ['noon', 12.4], ['dusk', 17.75], ['night', 23.2]]; let mode = 0, last = -9, day = 1;
    const set = () => { const now = new Date(), t = MODES[mode][1] == null ? now.getHours() + now.getMinutes() / 60 : MODES[mode][1], az = Math.PI * (t - 6) / 12, el = Math.sin(az), d = ss(-.12, .3, el), tw = Math.exp(-(el / .2) * (el / .2)); day = d;
      U.top.value.copy(nTop).lerp(dTop, d).lerp(tTop, tw * .55); U.hor.value.copy(nHor).lerp(dHor, d).lerp(tHor, tw * .8);
      U.sunDir.value.set(Math.cos(az) * .82, Math.max(-.3, el * .78), -.5).normalize(); U.sunCol.value.copy(C(0xffb070)).lerp(C(0xfff6e0), ss(.05, .5, el)).multiplyScalar(el > -.08 ? 1 : 0);
      U.moonDir.value.set(-Math.cos(az) * .7, Math.max(.12, -el * .7 + .1), -.62).normalize(); U.moonA.value = 1 - d; stars.material.opacity = Math.pow(1 - d, 3) * .9;
      clouds.forEach(c => { c.material.opacity = .25 + .55 * d; c.material.color.copy(tmp.copy(C(0x8fa0c8)).lerp(C(0xffffff), d).lerp(C(0xffc9a0), tw * .7)); });
      if (el > -.05) { sun.position.copy(U.sunDir.value).multiplyScalar(30).add(tmp2.set ? new THREE.Vector3(18, 0, 0) : 0); sun.color.copy(C(0xffb777)).lerp(C(0xffffff), ss(.05, .45, el)); sun.intensity = .12 + .45 * ss(-.05, .35, el); } else { sun.position.copy(U.moonDir.value).multiplyScalar(30); sun.color.copy(C(0x9db8ff)); sun.intensity = .14; }
      hemi.color.copy(C(0xcfd6e6)).lerp(C(0xffffff), d); hemi.userData.base = .74 + .18 * d; lamp.intensity = (1 - d) * 1.1; yard.fire.material.color.set(d < .5 ? 0xffc46b : 0xfff3df);
      const k = .2 + .8 * d; yardBase.forEach(q => q[0].color.copy(q[1]).multiplyScalar(k)); yard.blossomMats.forEach(m => { m.emissive = m.emissive || new THREE.Color(); m.emissive.copy(C(0x3a2a40)).multiplyScalar(1 - d); }); };
    set();
    return { tick(tsec, dt) { if (tsec - last > 20) { last = tsec; set(); } clouds.forEach(c => { c.position.x += dt * .35; if (c.position.x > 95) c.position.x = -65; }); dome.position.set(pos.x, 0, pos.z); stars.position.set(pos.x, 0, pos.z); },
      next() { mode = (mode + 1) % MODES.length; set(); return MODES[mode][0]; }, get day() { return day; } }; })();
  const skyBtn = document.getElementById('skyBtn'); if (skyBtn) skyBtn.onclick = () => { skyBtn.textContent = 'Sky: ' + SKY.next(); mirrorDue = 0; };

  /* ---------- falling petals ---------- */
  const petals = (() => { const N = 150, im = new THREE.InstancedMesh(new THREE.CircleGeometry(.035, 5), std({ color: lin(0xf9dbe5), side: THREE.DoubleSide, roughness: 1 }), N), P = [], mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1); let s = 31; const R = () => { s = s * 16807 % 2147483647; return s / 2147483647; }, TR = [[3.3, 3.3], [12.7, 3.5], [3.5, 12.7], [12.6, 12.5]];
    for (let k = 0; k < N; k++) { const t = TR[k % 4]; P.push({ x: t[0] + (R() - .5) * 5, y: R() * 4.5, z: t[1] + (R() - .5) * 5, vy: .22 + R() * .3, ph: R() * 6.28, sp: .6 + R() }); } im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im); yard.blossomMats.push(im.material);
    return (t, dt) => { for (let k = 0; k < N; k++) { const p = P[k]; p.y -= p.vy * dt; if (p.y < 0) { const tr = TR[k % 4]; p.y = 3.2 + R() * 1.6; p.x = Math.max(.3, Math.min(15.7, tr[0] + (R() - .5) * 4.6)); p.z = Math.max(.3, Math.min(15.7, tr[1] + (R() - .5) * 4.6)); } e.set(t * p.sp + p.ph, p.ph, t * p.sp * .7); q.setFromEuler(e); v.set(p.x + Math.sin(t * .8 + p.ph) * .25, p.y, p.z + Math.cos(t * .6 + p.ph) * .2); mt.compose(v, q, one); im.setMatrixAt(k, mt); } im.instanceMatrix.needsUpdate = true; }; })();

  /* ---------- the mirror in the courtyard: a polished sphere that shows the garden, the sky, and whoever is looking ---------- */
  let mirrorDue = 0; const MIR = (() => { const rt = new THREE.WebGLCubeRenderTarget(256, { format: THREE.RGBFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.3, 130, rt); cc.position.set(8, 1.45, 8); scene.add(cc); cc.children.forEach(c => c.layers.enable(1));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 32), basic({ envMap: rt.texture })); ball.position.copy(cc.position); scene.add(ball);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.5, .62, .42, 24), M.rock); base.position.set(8, .2, 8); scene.add(base); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, .07, 8, 40), M.rock); ring.rotation.x = HP; ring.position.set(8, .0, 8); scene.add(ring);
    const ORDER = [0, 1, 4, 5, 0, 1, 4, 5, 2, 3]; let k = 0, primed = false;
    const face = f => { rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt, f); renderer.render(scene, cc.children[f]); };
    return { update() { ball.visible = false; cc.updateMatrixWorld(); const xr = renderer.xr.enabled; renderer.xr.enabled = false; if (!primed) { for (let f = 0; f < 6; f++) face(f); primed = true; } else { face(ORDER[k]); k = (k + 1) % ORDER.length; } renderer.setRenderTarget(null); renderer.xr.enabled = xr; ball.visible = true; } }; })();
  plaque('The mirror in the garden', 'Walk in and look for yourself', 8, .3, 9.86, 0, .62); plaque('The mirror in the garden', 'Walk in and look for yourself', 8, .3, 6.14, Math.PI, .62);

  /* ---------- the visitor: a fish that walks on the two lobes of its tail ---------- */
  const FISH = (() => { /* A cleaner wrasse reared up on its tail. One smooth skin over a spine that bends in a travelling wave, the way a fish swims;
       the two lobes of the tail fin are its feet and step in turn. Pale front, blue toward the tail, a dark stripe from snout through the eye that widens to the tail. */
    const g = new THREE.Group(), NS = 26, NA = 16, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const u = cl((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    /* the spine in the fish's own side view: y up, z back. Tail stalk low and behind, head high and forward */
    const CY = s => .2 + .86 * Math.sin(s * 1.32) / Math.sin(1.32), CZ = s => .2 - .62 * s - .05 * Math.sin(Math.PI * s), HD = s => .2 * Math.pow(Math.sin(Math.PI * cl(.045 + .93 * s, 0, 1)), .72) * (1 + .12 * sm(.6, .85, s)), WX = s => HD(s) * (.6 + .12 * sm(.5, .9, s));
    const TN = s => { const e = .01, ty = CY(s + e) - CY(s - e), tz = CZ(s + e) - CZ(s - e), l = Math.hypot(ty, tz); return [-tz / l, ty / l]; };   /* the dorsal direction: up and back */
    const nV = NS * NA + NS * 2, P = new Float32Array(nV * 3), C = new Float32Array(nV * 3), idx = [], pale = lin(0xeaf4fb), blue = lin(0x2380df), dark = lin(0x0b1016), belly = lin(0xffffff), finC = lin(0x8fd0f4), col = new THREE.Color();
    for (let i = 0; i < NS; i++) { const s = i / (NS - 1); for (let k = 0; k < NA; k++) { const a = k / NA * 6.2832, sa = Math.sin(a), n = i * NA + k; col.copy(pale).lerp(blue, sm(.55, .08, s)); if (sa < -.35) col.lerp(belly, .6 * sm(.2, .5, s)); const stripe = .1 + .62 * Math.pow(1 - s, 1.6); if (Math.abs(sa - .12) < stripe * (s > .93 ? .5 : 1)) col.copy(dark); if (sa > .75 && s > .2) col.lerp(blue, .25); C[n * 3] = col.r; C[n * 3 + 1] = col.g; C[n * 3 + 2] = col.b;
        if (i < NS - 1) { const a0 = i * NA + k, a1 = i * NA + (k + 1) % NA, b0 = a0 + NA, b1 = a1 + NA; idx.push(a0, b0, a1, a1, b0, b1); } }
      const f = NS * NA + i * 2; [0, 1].forEach(q => { C[(f + q) * 3] = finC.r * (q ? 1 : .6); C[(f + q) * 3 + 1] = finC.g * (q ? 1 : .6); C[(f + q) * 3 + 2] = finC.b; }); if (i < NS - 1) idx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setIndex(idx);
    const body = new THREE.Mesh(geo, std({ vertexColors: true, roughness: .38, side: THREE.DoubleSide })); body.frustumCulled = false; g.add(body);
    const pose = (ph, sp, t) => { for (let i = 0; i < NS; i++) { const s = i / (NS - 1), cy = CY(s), cz = CZ(s), n = TN(s), hd = HD(s), wx = WX(s), X = ((.012 + .075 * sp) * (1 - s * .72)) * Math.sin(ph - 4.6 * s) + .012 * (1 - sp) * Math.sin(t * 1.4 - 3 * s);
        for (let k = 0; k < NA; k++) { const a = k / NA * 6.2832, ca = Math.cos(a), sa = Math.sin(a), q = (i * NA + k) * 3; P[q] = X + ca * wx; P[q + 1] = cy + sa * hd * n[0]; P[q + 2] = cz + sa * hd * n[1]; }
        const fh = .12 * Math.sin(Math.PI * cl((s - .22) / .6, 0, 1)), f = (NS * NA + i * 2) * 3; P[f] = X; P[f + 1] = cy + hd * n[0] * .96; P[f + 2] = cz + hd * n[1] * .96; P[f + 3] = X * 1.15; P[f + 4] = cy + (hd + fh) * n[0]; P[f + 5] = cz + (hd + fh) * n[1]; }
      geo.attributes.position.needsUpdate = true; };
    pose(0, 0, 0); geo.computeVertexNormals();
    const ball = (r, mat, parent) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat); parent.add(m); return m; }, white = std({ color: lin(0xffffff), roughness: .2 }), ink = std({ color: lin(0x06090c), roughness: .3 }), brown = std({ color: lin(0x6b3a1e), roughness: .7 }), fin = std({ color: lin(0x7cc3ef), roughness: .5, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }), finB = std({ color: lin(0x1c6cc0), roughness: .45, side: THREE.DoubleSide });
    const flat = (pts, mat, parent) => { const s = new THREE.Shape(); pts.forEach((p, k) => k ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); parent.add(m); return m; };
    /* head parts ride on the spine near its top */
    const head = new THREE.Group(); g.add(head); const sE = .88, nE = TN(sE); [-1, 1].forEach(sd => { const e = ball(.034, white, head); e.position.set(sd * WX(sE) * .93, HD(sE) * .2 * nE[0], HD(sE) * .2 * nE[1]); const pu = ball(.02, ink, head); pu.position.set(sd * (WX(sE) * .93 + .02), HD(sE) * .2 * nE[0] + .004, HD(sE) * .2 * nE[1] - .008); });
    const mouth = ball(.02, ink, head); mouth.scale.set(1.4, .35, .8); mouth.position.set(0, CY(.995) - CY(sE) - .012, CZ(.995) - CZ(sE) - .004);
    const mark = ball(.03, brown, head); mark.scale.set(1, 1, .45); { const sM = .8, nM = TN(sM); mark.position.set(0, CY(sM) - CY(sE) - HD(sM) * nM[0] * .98, CZ(sM) - CZ(sE) - HD(sM) * nM[1] * .98); } mark.visible = false;
    /* pectoral fins: paddles at the sides of the chest */
    const sP = .66, nP = TN(sP), pec = [-1, 1].map(sd => { const p = new THREE.Group(); g.add(p); const m = flat([[0, 0], [.04, -.04], [.19, -.13], [.22, -.05], [.15, .04], [.03, .035]], fin, p); m.rotation.y = sd > 0 ? 0 : Math.PI; p.userData.sd = sd; return p; });
    /* the tail fin, split into its two lobes: the feet */
    const feet = [-1, 1].map(sd => { const p = new THREE.Group(); g.add(p); const l = flat([[0, .02], [-.07, -.05], [-.11, -.2], [-.02, -.215], [.1, -.2], [.09, -.06]], finB, p); l.rotation.y = -HP - sd * .32; const pad = ball(.05, finB, p); pad.scale.set(.9, .28, 2.0); pad.position.set(sd * .035, -.2, -.07); p.userData.sd = sd; return p; });
    g.traverse(o => o.layers.set(1)); scene.add(g); let ph = 0, last = new THREE.Vector3().copy(pos), sp = 0, yaw = look.yaw;
    return { g, mark(v) { mark.visible = v; }, step(t, dt) { const d = Math.hypot(pos.x - last.x, pos.z - last.z) / Math.max(dt, .001); last.copy(pos); sp += (Math.min(1, d / 2.2) - sp) * Math.min(1, dt * 7); ph += dt * (3.4 + d * 2.4) * (sp > .02 ? 1 : 0);
        g.position.set(pos.x, Math.abs(Math.sin(ph)) * .025 * sp, pos.z); let dy = look.yaw - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * 9); g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = -.2 * sp; g.rotation.z = Math.sin(ph) * .07 * sp; pose(ph, sp, t);
        const wave = s => ((.012 + .075 * sp) * (1 - s * .72)) * Math.sin(ph - 4.6 * s) + .012 * (1 - sp) * Math.sin(t * 1.4 - 3 * s), s1 = Math.sin(ph), c1 = Math.cos(ph), idle = Math.sin(t * 1.7);
        head.position.set(wave(sE), CY(sE), CZ(sE));
        pec.forEach(p => { const sd = p.userData.sd; p.position.set(wave(sP) + sd * WX(sP) * .96, CY(sP) - HD(sP) * .35 * nP[0], CZ(sP) - HD(sP) * .35 * nP[1]); p.rotation.set(.5, sd * (.35 + .3 * c1 * sp), sd * (-.55 - idle * .14) + s1 * .55 * sp); });
        feet.forEach(p => { const sd = p.userData.sd, lift = Math.max(0, sd * c1) * sp; p.position.set(wave(0) * .4 + sd * .055, CY(0) + .03 + lift * .07, CZ(0) + .02 - sd * s1 * .09 * sp); p.rotation.x = sd * s1 * .5 * sp - lift * .25; }); } }; })();
  let fishView = false, camBack = 2.6; const fishBtn = document.getElementById('fishBtn'), setFish = v => { fishView = v; if (v) camera.layers.enable(1); else camera.layers.disable(1); if (fishBtn) fishBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); };
  if (fishBtn) fishBtn.onclick = () => setFish(!fishView); addEventListener('keydown', e => { if (e.key.toLowerCase() === 'f' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && !document.querySelector('dialog[open]')) setFish(!fishView); });
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 76 : 62; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

  /* ---------- the flat mirror in the reef room. It shows the room, and you: a fish. Stand there a while and a brown mark appears on your throat ---------- */
  const MIR2 = (() => { const W2 = 1.3, H2 = 1.9, rt = new THREE.WebGLRenderTarget(640, 936, { stencilBuffer: true }), vcam = new THREE.PerspectiveCamera(); vcam.layers.enable(1);
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, tm: { value: new THREE.Matrix4() } }, vertexShader: 'uniform mat4 tm; varying vec4 vU; void main(){ vU = tm * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D t; varying vec4 vU;\nvoid main(){ vec4 c = texture2DProj(t, vU); gl_FragColor = vec4(c.rgb * 0.95 + 0.012, 1.0);\n#include <encodings_fragment>\n}' });
    frame(FR.N); /* the room's outer wall: nothing lies behind it, so nothing can leak into the reflection */ const grp = new THREE.Group(); grp.position.set(33.965, 1.2, 5.5); grp.rotation.y = -HP; ROOT.add(grp); const ml = new THREE.PointLight(0xfff0d8, .75, 5.5, 1.5); ml.position.set(32.6, 2.2, 5.5); ROOT.add(ml); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W2, H2), mat); grp.add(mesh);
    const fm = std({ color: lin(0x6b4a31), roughness: .6 }); [[0, H2 / 2 + .04, W2 + .16, .08], [0, -H2 / 2 - .04, W2 + .16, .08], [-W2 / 2 - .04, 0, .08, H2], [W2 / 2 + .04, 0, .08, H2]].forEach(q => box(q[2], q[3], .05, fm, q[0], q[1], -.01, grp));
    plaque('鏡像自己認知テスト  Mirror test', 'Stand here a while. Then check your throat.', 33.97, 2.42, 5.5, -HP, .9); unframe();
    const P0 = new THREE.Vector3(), C0 = new THREE.Vector3(), nrm = new THREE.Vector3(), view = new THREE.Vector3(), tgt = new THREE.Vector3(), la = new THREE.Vector3(), rot = new THREE.Matrix4(); let dwell = 0, marked = false;
    return { update(dt) { scene.updateMatrixWorld(); camera.updateMatrixWorld(); P0.setFromMatrixPosition(mesh.matrixWorld); C0.setFromMatrixPosition(camera.matrixWorld); rot.extractRotation(mesh.matrixWorld); nrm.set(0, 0, 1).applyMatrix4(rot);
        const d = Math.hypot(pos.x - P0.x, pos.z - P0.z); if (d > 9) return; if (d < 2.6) { dwell += dt; if (dwell > 4 && !marked) { marked = true; FISH.mark(true); Lab.tone && Lab.tone(520, .2, .03); } } else dwell = Math.max(0, dwell - dt);
        view.subVectors(P0, C0); if (view.dot(nrm) > 0) return; view.reflect(nrm).negate().add(P0); rot.extractRotation(camera.matrixWorld); la.set(0, 0, -1).applyMatrix4(rot).add(C0); tgt.subVectors(P0, la).reflect(nrm).negate().add(P0);
        vcam.position.copy(view); vcam.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm); vcam.lookAt(tgt); vcam.near = camera.near; vcam.far = camera.far; vcam.updateMatrixWorld(); vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert(); vcam.projectionMatrix.copy(camera.projectionMatrix); vcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        mat.uniforms.tm.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse).multiply(mesh.matrixWorld);
        mesh.visible = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, vcam); renderer.setRenderTarget(null); mesh.visible = true; } }; })();

  /* ---------- the plan in the corner of the screen: where you are, which way you face; select a room to be walked there ---------- */
  const MINI = (() => { const cv = document.getElementById('mini'), mb = document.getElementById('mapBtn'); if (!cv) return { tick() {} }; const g = cv.getContext('2d'); let last = -1, F = null; if (mb) mb.onclick = () => { cv.hidden = !cv.hidden; mb.setAttribute('aria-pressed', cv.hidden ? 'false' : 'true'); last = -1; };
    const cols = () => { const P = Lab.pal; return { corr: P.paper2, yard: P.night ? '#24372a' : '#d3e2c8', room: P.paper, fishFill: P.paper, dishFill: P.paper, fish: P.ai, dish: P.shu, line: P.soft, text: P.ink, sphere: P.soft, tree: P.night ? '#6a4a58' : '#f0c6d4' }; };
    const stopRoom = k => (k.length === 2 && k[0] === 'c') || k === 'yard' ? 'corridor' : k;
    cv.addEventListener('click', e => { if (!F) return; const r = cv.getBoundingClientRect(), x = F.ix((e.clientX - r.left) / r.width * cv.width), z = F.iz((e.clientY - r.top) / r.height * cv.height), k = roomAt(x, z); if (!k) return; if (k === 'yard') { goTo(8, 11.2, 0, .05); return; } if (k === 'common') { goTo(21.4, 15.8, -HP, 0); return; } const i = STOPS.findIndex(s => s.room === stopRoom(k)); if (i >= 0) Lab.visit(i); });
    return { tick(t) { if (cv.hidden || t - last < .12) return; last = t; const cur = Lab.current >= 0 ? STOPS[Lab.current].room : null, here = roomAt(pos.x, pos.z); F = PLAN.draw(g, cv.width, cv.height, { pad: 10, lw: 2, fs: 17, col: cols(), hi: here && here !== 'yard' && !(here.length === 2 && here[0] === 'c') ? here : null });
        const x = F.X(pos.x), y = F.Y(pos.z), a = look.yaw, dx = -Math.sin(a), dy = -Math.cos(a); g.fillStyle = Lab.pal.shu; g.globalAlpha = .28; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 34, Math.atan2(dy, dx) - .5, Math.atan2(dy, dx) + .5); g.closePath(); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = Lab.pal.paper; g.lineWidth = 2; g.stroke(); } }; })();

  /* ---------- only draw furniture the visitor could see: the room they are in, its neighbour through an inner door, and whatever is close by when they are in the corridor or the garden ---------- */
  const CULL = (() => { const ring = k => !k || (k.length === 2 && k[0] === 'c') || k === 'yard' || k === 'genkan', PAIR = { fishA: 'rig', rig: 'fishA', culture: 'rec', rec: 'culture' };
    FURN.forEach(f => { let k = roomAt(f.x, f.z); if (!k) { let bd = 1e9; for (const n in ROOMS) { const r = ROOMS[n], d = Math.hypot(Math.max(r.x0 - f.x, 0, f.x - r.x1), Math.max(r.z0 - f.z, 0, f.z - r.z1)); if (d < bd) { bd = d; k = n; } } } f.room = k; });
    if (reef) FURN.push({ o: reef.group, x: .8, z: -10.9, room: 'fish' });
    let lastHere = '?', lx = 1e9, lz = 1e9;
    return (here) => { if (here === lastHere && Math.abs(pos.x - lx) + Math.abs(pos.z - lz) < 1.5) return; lastHere = here; lx = pos.x; lz = pos.z; const inRing = ring(here);
        for (const f of FURN) { const d = Math.abs(f.x - pos.x) + Math.abs(f.z - pos.z), fr = ring(f.room); f.o.visible = f.room === here || PAIR[here] === f.room || (inRing ? d < (fr ? 30 : 19) : (fr && d < 16)); } }; })();

  /* ---------- every frame ---------- */
  let tsec = 0, dim = 1; const EXT = { pre: null, tick: null };
  Lab.frame = (now, dt) => { tsec += dt;
    if (EXT.pre && EXT.pre(dt, keys, tsec)) glide = null; else if (glide) { glide.t += dt; const u = Math.min(1, glide.t / glide.dur), e = u * u * (3 - 2 * u); let d = e * glide.len, i = 0; while (i < glide.segs.length - 1 && d > glide.segs[i]) { d -= glide.segs[i]; i++; } const a = glide.pts[i], b = glide.pts[i + 1] || a, f = glide.segs[i] ? Math.min(1, d / glide.segs[i]) : 1; pos.x = a.x + (b.x - a.x) * f; pos.z = a.z + (b.z - a.z) * f;
      const travel = glide.segs[i] > .3 ? yawTo(b.x - a.x, b.z - a.z) : glide.yaw, mid = glide.len > 4 ? angLerp(glide.y0, travel, Math.min(1, u / .22)) : glide.y0; if (!drag) { look.yaw = u < .6 && glide.len > 4 ? mid : angLerp(glide.len > 4 ? travel : glide.y0, glide.yaw, glide.len > 4 ? (u - .6) / .4 : e); if (u < .6 && glide.len > 4) glide.yMid = look.yaw; look.pitch = glide.p0 + (glide.pitch - glide.p0) * e; } if (u >= 1) glide = null; }
    else { const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), st = (keys.d ? 1 : 0) - (keys.a ? 1 : 0), tr = (keys.arrowright || keys.e ? 1 : 0) - (keys.arrowleft || keys.q ? 1 : 0); look.yaw -= tr * dt * 1.7;
      if (f || st) { const sp = (keys.shift ? 4.4 : 2.5) * dt, sx = -Math.sin(look.yaw), sz = -Math.cos(look.yaw), nx = pos.x + (sx * f + -sz * st) * sp, nz = pos.z + (sz * f + sx * st) * sp; if (free(nx, pos.z)) pos.x = nx; if (free(pos.x, nz)) pos.z = nz; } }
    if (fishView) { let back = 2.6; const fx = Math.sin(look.yaw), fz = Math.cos(look.yaw); while (back > .6 && !free(pos.x + fx * back, pos.z + fz * back)) back -= .2; camBack += (back - camBack) * Math.min(1, dt * 6); camera.position.set(pos.x + fx * camBack + fz * .75, EYE + .1, pos.z + fz * camBack - fx * .75); camera.rotation.set(look.pitch - .16, look.yaw + .27, 0); } else { camera.position.copy(pos); camera.rotation.set(look.pitch, look.yaw, 0); }
    const here = roomAt(pos.x, pos.z), target = here === 'fish' ? .34 : here === 'view' ? .42 : here === 'rig' ? .8 : 1; dim += (target - dim) * Math.min(1, dt * 2.5); hemi.intensity = (hemi.userData.base || .9) * dim;
    SKY.tick(tsec, dt); FISH.step(tsec, dt); MINI.tick(tsec); CULL(here); if (here && (here[0] === 'c' && here.length === 2 || here === 'yard' || here === 'genkan')) { petals(tsec, dt); if (--mirrorDue <= 0) { mirrorDue = here === 'yard' ? 1 : 3; MIR.update(); } }
    if (here === 'fish' || here === 'cN') MIR2.update(dt);
    for (const s of steppers) if (Math.abs(s.x - pos.x) < 11 && Math.abs(s.z - pos.z) < 11) s.f(tsec, dt);
    if (reef) { const near = here === 'fish' || here === 'cN'; if (near) reef.step(tsec, dt); }
    for (const q of live3d) { if (Math.abs(q.x - pos.x) < 8 && Math.abs(q.z - pos.z) < 8) { q.acc = (q.acc || 0) + dt; if (q.acc > .066) { q.I.frame(now, Math.min(.1, q.acc)); q.acc = 0; } } }
    if (EXT.tick) EXT.tick(tsec, dt);
    renderer.render(scene, camera); };
  camera.position.copy(pos); camera.rotation.set(look.pitch, look.yaw, 0);
  window.LabWorld = { pos, look, goTo, free, route, roomAt, ROOMS, DOORS, scene, camera, renderer, POSE, obstacles, ext: EXT, setFish, isFish: () => fishView, pickables, hitAt };
})();
