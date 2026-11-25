/* rig3d.js: the apparatus in the imaging room, at true size, running live from the engine in live.js.
   Built from the Methods of Torigoe et al. (2021): adult fish head-fixed by a harness under a Zeiss 20x water-dipping objective, in a small tank
   with four LCDs (left, right, front, bottom), a webcam with an infrared filter above the tail, an 850 nm LED, two needle electrodes beside the body.
   Not given in the paper, and so chosen here: the tank's exact size (taken from the 7-inch displays), where the LED and the stands sit, and the desk. */
(() => {
  const W = window.LabWorld, Lab = window.Lab, RUN = window.LabRun; if (!W || !window.THREE || !W.ext || !RUN) return;
  const T = THREE, HP = Math.PI / 2, lin = h => new T.Color(h).convertSRGBToLinear(), pos = W.pos;
  const std = o => new T.MeshStandardMaterial(Object.assign({ roughness: .6, metalness: 0 }, o)), basic = o => new T.MeshBasicMaterial(o);
  const M = { black: std({ color: lin(0x1b1c1f), roughness: .5 }), dark: std({ color: lin(0x34373c), roughness: .5, metalness: .2 }), grey: std({ color: lin(0xb9bec3), roughness: .45, metalness: .25 }), white: std({ color: lin(0xe9e9e4), roughness: .5 }), steel: std({ color: lin(0xcfd4d8), roughness: .3, metalness: .5 }), blue: std({ color: lin(0x2b62b8), roughness: .5 }),
    glass: std({ color: lin(0xe4f1f4), transparent: true, opacity: .16, roughness: .05, depthWrite: false }), water: std({ color: lin(0x9fd3ea), transparent: true, opacity: .22, roughness: .05, depthWrite: false }), wood: std({ color: lin(0xcdae82), roughness: .65 }), tube: std({ color: lin(0xf2f2ee), transparent: true, opacity: .55, roughness: .3 }) };
  const G = new T.Group(); G.position.set(7.4, 0, 26.55); W.scene.add(G);
  const box = (w, h, d, m, x, y, z, p) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (p || G).add(o); return o; };
  const cyl = (r, h, m, x, y, z, ax, p) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 14), m); o.position.set(x, y, z); if (ax === 'x') o.rotation.z = HP; if (ax === 'z') o.rotation.x = HP; (p || G).add(o); return o; };
  const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const FB = '"Zen Kaku Gothic New", "Hiragino Sans", system-ui, sans-serif';
  const tagTex = (s, col, fs) => ctex(512, 96, (g, w, h) => { g.fillStyle = '#f1f2ee'; g.fillRect(0, 0, w, h); g.fillStyle = col || '#1f4e79'; g.fillRect(0, 0, 10, h); g.fillStyle = '#17222b'; g.font = '500 ' + (fs || 40) + 'px ' + FB; g.fillText(s, 26, 62); });
  const tag = (s, x, y, z, wd, ry, col) => { const m = new T.Mesh(new T.PlaneGeometry(wd, wd * 96 / 512), basic({ map: tagTex(s, col) })); m.position.set(x, y, z); m.rotation.y = ry == null ? Math.PI : ry; G.add(m); return m; };

  /* ---------- the anti-vibration table ---------- */
  const TY = .8; box(1.5, .07, 1.0, M.black, 0, TY - .035, 0); box(1.44, .1, .94, M.dark, 0, TY - .12, 0); [[-.68, -.43], [.68, -.43], [-.68, .43], [.68, .43]].forEach(q => cyl(.045, TY - .17, M.grey, q[0], (TY - .17) / 2, q[1]));
  for (let i = -6; i <= 6; i++) for (let j = -4; j <= 4; j++) if ((i + j) % 2 === 0) { const d = new T.Mesh(new T.CircleGeometry(.004, 6), basic({ color: 0x000000 })); d.rotation.x = -HP; d.position.set(i * .11, TY + .001, j * .1); G.add(d); }

  /* ---------- the tank, its four displays, and the fish ---------- */
  const TZ = -.14, LW = .155, LH = .087, y0 = TY + .014, tank = new T.Group(); tank.position.set(0, 0, TZ); G.add(tank);
  const lcdC = document.createElement('canvas'); lcdC.width = 256; lcdC.height = 96; const lcdG = lcdC.getContext('2d'), lcdT = new T.CanvasTexture(lcdC); lcdT.encoding = T.sRGBEncoding; const lcdM = basic({ map: lcdT, side: T.DoubleSide, toneMapped: false }), frontM = basic({ color: 0xffffff, side: T.DoubleSide, toneMapped: false });
  const flipU = geo => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); return geo; };
  box(LH + .02, .012, LW + .02, M.black, 0, TY + .006, 0, tank); const bot = new T.Mesh(new T.PlaneGeometry(LW, LH), lcdM); bot.rotation.set(-HP, 0, -HP); bot.position.set(0, TY + .0125, 0); tank.add(bot);
  [[1, -HP, false], [-1, HP, true]].forEach(q => { box(.008, LH + .014, LW + .014, M.black, q[0] * (LH / 2 + .012), y0 + LH / 2, 0, tank); const m = new T.Mesh(q[2] ? flipU(new T.PlaneGeometry(LW, LH)) : new T.PlaneGeometry(LW, LH), lcdM); m.rotation.y = q[1]; m.position.set(q[0] * (LH / 2 + .0075), y0 + LH / 2, 0); tank.add(m); });
  box(LW + .014, LH + .014, .008, M.black, 0, y0 + LH / 2, LW / 2 + .012, tank); const front = new T.Mesh(new T.PlaneGeometry(LW, LH), frontM); front.rotation.y = Math.PI; front.position.set(0, y0 + LH / 2, LW / 2 + .0075); tank.add(front);
  const TH = .07; box(LH - .004, TH, LW - .004, M.glass, 0, y0 + TH / 2, 0, tank); box(LH - .008, TH - .012, LW - .008, M.water, 0, y0 + (TH - .012) / 2, 0, tank);
  /* the fish: a pigment-free adult, head to the far (front) display, tail to you */
  const Z = window.LabZebrafish, FY = y0 + TH - .022; let fish = null, base = null;
  if (Z) { const geo = Z.geo.clone(); geo.deleteAttribute('color'); base = Float32Array.from(geo.attributes.position.array); fish = new T.Mesh(geo, std({ color: lin(0xf1ddd2), roughness: .35, side: T.DoubleSide })); fish.scale.setScalar(.0175); fish.rotation.y = -HP; fish.position.set(0, FY, 0); tank.add(fish); }
  /* the harness: a U-shaped metal piece cemented to the skull, its tips in a holder; a plastic ceiling over the trunk */
  const HZ = .013; box(.012, .0016, .003, M.steel, 0, FY + .0045, HZ, tank); [-1, 1].forEach(s => box(.0016, .02, .003, M.steel, s * .0056, FY + .0145, HZ, tank)); box(.034, .008, .012, M.dark, 0, FY + .028, HZ, tank); box(.006, .008, .07, M.dark, .02, FY + .028, HZ + .04, tank); cyl(.004, .11, M.steel, .02, TY + .055, HZ + .075, null, tank);
  box(.014, .001, .016, std({ color: lin(0xffffff), transparent: true, opacity: .35, roughness: .1, depthWrite: false }), 0, FY + .0052, -.006, tank);
  /* two needle electrodes, one each side of the body */
  const spark = basic({ color: lin(0xfff2a0), transparent: true, opacity: 0, depthWrite: false }); [-1, 1].forEach(s => { cyl(.0007, .05, M.steel, s * .009, FY + .02, -.004, null, tank); cyl(.0011, .012, std({ color: lin(s < 0 ? 0xc4372f : 0x1d1e21) }), s * .009, FY + .05, -.004, null, tank); box(.0012, .0012, .09, M.black, s * .009, FY + .056, -.05, tank); });
  const zap = new T.Mesh(new T.SphereGeometry(.014, 10, 8), spark); zap.position.set(0, FY, -.004); tank.add(zap);
  /* perfusion with fish-rearing water */
  cyl(.0022, .1, M.tube, -.02, y0 + TH + .03, -.06, null, tank); cyl(.0022, .1, M.tube, .02, y0 + TH + .03, -.065, null, tank); cyl(.035, .16, std({ color: lin(0xcfe6f2), transparent: true, opacity: .45, roughness: .1 }), -.5, TY + .08, -.3); cyl(.012, .02, M.blue, -.5, TY + .17, -.3); box(.1, .07, .12, M.white, -.36, TY + .035, -.3);

  /* ---------- the tail camera (a webcam with an infrared filter) and the 850 nm LED ---------- */
  cyl(.006, .34, M.steel, -.14, TY + .17, TZ - .1); box(.15, .008, .008, M.steel, -.07, TY + .335, TZ - .1); box(.008, .008, .075, M.steel, 0, TY + .335, TZ - .066); box(.034, .022, .026, M.black, 0, TY + .322, TZ - .03); cyl(.008, .012, M.dark, 0, TY + .306, TZ - .03); cyl(.0085, .002, std({ color: lin(0x3a0d12), roughness: .2 }), 0, TY + .299, TZ - .03);
  cyl(.005, .2, M.steel, .15, TY + .1, TZ - .12); const led = cyl(.007, .018, M.dark, .15, TY + .2, TZ - .12, 'x'); led.rotation.set(0, .5, HP - .7); const glow = new T.Mesh(new T.SphereGeometry(.004, 8, 6), basic({ color: lin(0x7a0f14) })); glow.position.set(.142, TY + .194, TZ - .114); G.add(glow);

  /* ---------- the two-photon microscope: upright stand, scan head, 20x water-dipping objective, detector, laser ---------- */
  const OZ = TZ + HZ; box(.3, .04, .42, M.grey, 0, TY + .02, .3); box(.2, .62, .2, M.white, 0, TY + .33, .36); box(.2, .14, .46, M.white, 0, TY + .58, .16); box(.34, .2, .4, M.grey, 0, TY + .76, .24); box(.1, .07, .1, M.dark, 0, TY + .7, -.02); [-1, 1].forEach(s => { const e = cyl(.014, .08, M.dark, s * .03, TY + .76, -.07, 'z'); e.rotation.x = HP - .5; });
  box(.1, .05, .1, M.dark, 0, TY + .485, OZ + .02); cyl(.03, .03, M.dark, 0, TY + .45, OZ); cyl(.015, .07, M.steel, 0, y0 + TH - .012 + .035 + .045, OZ); cyl(.011, .05, M.steel, 0, y0 + TH - .012 + .022, OZ); const yb = y0 + TH + .11; box(.06, TY + .46 - yb, .06, M.dark, 0, (yb + TY + .46) / 2, OZ);
  box(.09, .07, .11, M.black, .11, TY + .5, OZ + .04); /* the detector beside the nosepiece */
  box(.22, .16, .62, M.dark, .52, TY + .08, .12); cyl(.018, .28, M.steel, .27, TY + .1, .36, 'x'); box(.06, .1, .06, M.steel, .14, TY + .1, .36);
  tag('Ti:sapphire laser · 890 nm', .52, TY + .09, -.191, .2); tag('two-photon microscope', 0, TY + .76, .039, .24);

  /* ---------- stimulator and trolley ---------- */
  const TX = -1.02; box(.5, .03, .45, M.grey, TX, .55, .1); box(.5, .03, .45, M.grey, TX, .2, .1); [[-.23, -.2], [.23, -.2], [-.23, .2], [.23, .2]].forEach(q => cyl(.012, .56, M.steel, TX + q[0], .28, .1 + q[1])); box(.43, .15, .38, M.white, TX, .64, .1); box(.3, .1, .3, M.dark, TX, .265, .1);
  tag('SEN-3401 stimulator', TX, .64, -.092, .26); [[-.14, 0x3c8c56], [-.08, 0xe6bd3a], [.12, 0xc4372f]].forEach(q => { const k = cyl(.012, .012, std({ color: lin(q[1]) }), TX + q[0], .69, -.092, 'z'); });

  /* ---------- the operator's desk: four monitors, one pane of the console each ---------- */
  const D = new T.Group(); D.position.set(9.9, 0, 26.98); W.scene.add(D); box(2.5, .04, .68, M.wood, 0, .74, 0, D); [[-1.2, -.3], [1.2, -.3], [-1.2, .3], [1.2, .3]].forEach(q => box(.05, .72, .05, M.grey, q[0], .36, q[1], D)); box(.2, .44, .45, M.black, .95, .22, .05, D); box(.2, .44, .45, M.black, .7, .22, .05, D);
  const I = Lab.inst('live'); let monM = null; if (I) { I.tex = I.tex || new T.CanvasTexture(I.canvas); I.tex.encoding = T.sRGBEncoding; I.tex.anisotropy = 4; monM = basic({ map: I.tex, toneMapped: false }); }
  const MW = .56, MH = .35, panes = [[0, .5, 'Tail camera'], [.5, .5, 'Two-photon'], [0, 0, 'Virtual track'], [.5, 0, 'Session']];
  panes.forEach((q, k) => { const x = .9 - k * .6, geo = new T.PlaneGeometry(MW, MH), uv = geo.attributes.uv; [[q[0], q[1] + .5], [q[0] + .5, q[1] + .5], [q[0], q[1]], [q[0] + .5, q[1]]].forEach((c, i) => uv.setXY(i, c[0], c[1])); box(MW + .03, MH + .03, .03, M.black, x, 1.1, .2, D); const m = new T.Mesh(geo, monM || M.black); m.rotation.y = Math.PI; m.position.set(x, 1.1, .184); D.add(m); cyl(.012, .18, M.black, x, .85, .22, null, D); box(.2, .012, .14, M.black, x, .766, .22, D); });
  box(.42, .016, .14, M.dark, -.3, .768, -.12, D); box(.06, .022, .1, M.dark, .08, .771, -.12, D); const seat = new T.Group(); seat.position.set(-.2, 0, -.75); D.add(seat); cyl(.19, .05, M.black, 0, .5, 0, null, seat); cyl(.02, .46, M.steel, 0, .25, 0, null, seat); cyl(.2, .02, M.dark, 0, .02, 0, null, seat);
  const dt2 = new T.Mesh(new T.PlaneGeometry(.9, .9 * 96 / 512), basic({ map: tagTex('The experimenter’s monitors · live', '#bf3a22', 30) })); dt2.rotation.y = Math.PI; dt2.position.set(0, 1.42, .19); D.add(dt2);

  /* numbered markers, matching the list in the label */
  const num = (n, x, y, z) => { const t = ctex(96, 96, (g) => { g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fillStyle = '#bf3a22'; g.fill(); g.fillStyle = '#fff'; g.font = '700 58px ' + FB; g.textAlign = 'center'; g.fillText(String(n), 48, 69); }), s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(.034, .034, 1); s.position.set(x, y, z); s.renderOrder = 5; G.add(s); return s; };
  num(1, -.075, FY + .03, TZ - .09); num(2, .1, y0 + LH + .02, TZ + .02); num(3, .05, TY + .34, TZ - .03); num(4, -.05, TY + .43, OZ); num(5, .17, TY + .55, OZ + .04); num(6, .03, FY + .075, TZ - .06); { const s7 = num(7, 0, 0, 0); G.remove(s7); s7.position.set(.82, .52, -.22); s7.scale.set(.06, .06, 1); D.add(s7); }

  G.userData.stop = 'rig'; D.userData.stop = 'live'; W.pickables.push(G, D);
  W.obstacles.push({ x0: 6.6, x1: 8.2, z0: 26.0, z1: 27.1 }, { x0: 8.62, x1: 11.18, z0: 26.6, z1: 27.36 }, { x0: 6.1, x1: 6.65, z0: 26.4, z1: 26.9 });

  /* ---------- lean in: bring the eye down to the tank ---------- */
  const lean = { on: false, x: 0, z: 0, k: 0 }, tgt = new T.Vector3(7.4, y0 + .04, 26.55 + TZ + .01), eye = new T.Vector3(7.4 - .06, TY + .37, 26.55 + TZ - .27), camP = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), dummy = new T.Object3D();
  const setLean = v => { lean.on = v; lean.x = pos.x; lean.z = pos.z; document.querySelectorAll('.lean-btn').forEach(b => b.setAttribute('aria-pressed', v ? 'true' : 'false')); };
  tank.userData.act = () => { const id = (Lab.stops[Lab.current] || {}).id; if (id !== 'rig' && id !== 'live') { Lab.visit(Lab.stops.findIndex(s => s.id === 'rig')); return; } setLean(!lean.on); };
  Lab.custom = Lab.custom || {}; Lab.custom.lean = () => { const d = document.createElement('div'); d.className = 'trial-start'; const b = document.createElement('button'); b.type = 'button'; b.className = 'lean-btn'; b.textContent = 'Lean in to the tank'; b.setAttribute('aria-pressed', lean.on ? 'true' : 'false'); b.onclick = () => setLean(!lean.on); d.appendChild(b); const p = document.createElement('p'); p.innerHTML = 'The tank is the size of your hand. This brings your eye down to it. Select again, or walk away, to stand back up.'; d.appendChild(p); return d; };
  Lab.onVisit.push(() => { if (lean.on) setLean(false); });

  /* ---------- every frame ---------- */
  let acc = 0; const prev = W.ext.tick;
  W.ext.tick = (t, dt) => { if (prev) prev(t, dt); const dx = pos.x - 7.9, dz = pos.z - 26, near = Math.abs(dx) < 9 && Math.abs(dz) < 9 && !(W.game && W.game.on); G.visible = D.visible = near; if (!near) { if (lean.on) setLean(false); return; }
    RUN.sync(); const S = RUN.S; acc += dt;
    if (acc > .06) { acc = 0; EX_track(lcdG, 0, 0, 256, 96, S); lcdT.needsUpdate = true; const cue = S.phase === 'cue' || S.phase === 'shock'; frontM.color.set(!cue ? 0xeeeeea : (S.D - S.pos < 110 ? (S.go ? 0xd0402c : 0x2f6fd0) : (S.go ? 0x2f6fd0 : 0xd0402c))); if (I) I.frame(performance.now(), .06); }
    if (fish && base) { const p = fish.geometry.attributes.position, a = Math.sin(S.ang * Math.PI / 180 * 1.3); for (let i = 0; i < p.count; i++) { const x = base[i * 3]; if (x < .1) p.setZ(i, base[i * 3 + 2] + a * Math.pow((.1 - x) / 1.1, 1.7) * .95); } p.needsUpdate = true; }
    spark.opacity = S.phase === 'shock' ? .35 + .4 * Math.random() : 0;
    if (lean.on && Math.hypot(pos.x - lean.x, pos.z - lean.z) > .12) setLean(false); lean.k += ((lean.on ? 1 : 0) - lean.k) * Math.min(1, dt * 4);
    if (lean.k > .003) { const c = W.camera; camP.copy(c.position); qa.copy(c.quaternion); dummy.position.copy(eye); dummy.lookAt(tgt); dummy.rotateY(Math.PI); qb.copy(dummy.quaternion); c.position.lerpVectors(camP, eye, lean.k); c.quaternion.copy(qa).slerp(qb, lean.k); } };
  const EX_track = window.LabExhibits.live.track;
})();

/* the prism playroom: the wall board takes throws directly, and the big glasses on the stand switch the prisms on and tilt the room */
(() => {
  const W = window.LabWorld, Lab = window.Lab; if (!W || !window.THREE || !W.ext) return; const T = THREE, I = Lab.inst('prism'); if (!I) return;
  const lin = h => new T.Color(h).convertSRGBToLinear(), std = o => new T.MeshStandardMaterial(Object.assign({ roughness: .5 }, o)), cur = () => (Lab.stops[Lab.current] || {}).id, idx = () => Lab.stops.findIndex(s => s.id === 'prism');
  const face = W.pickables.find(o => o.userData.stop === 'prism' && o.geometry && o.geometry.type === 'PlaneGeometry');
  if (face) face.userData.act = hit => { if (cur() !== 'prism') { Lab.visit(idx()); return; } const uv = hit.uv; if (uv && I.ex.pointer) { I.ex.pointer(uv.x * I.canvas.width, (1 - uv.y) * I.canvas.height, 'down'); I.dirty = true; } };
  const g = new T.Group(); g.position.set(-5.0, 0, 12.3); g.rotation.y = -.5; W.scene.add(g); const wood = std({ color: lin(0xcdae82), roughness: .65 }), dark = std({ color: lin(0x1d1e21) }), lens = std({ color: lin(0x7fd0e6), transparent: true, opacity: .45, roughness: .05, depthWrite: false });
  const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new T.CylinderGeometry(.22, .26, .06, 20), wood, 0, .03, 0); add(new T.CylinderGeometry(.03, .03, 1.1, 12), wood, 0, .6, 0);
  [-1, 1].forEach(s => { const r = add(new T.TorusGeometry(.17, .022, 10, 28), dark, s * .21, 1.3, 0); const p = add(new T.CylinderGeometry(.16, .16, .05, 3), lens, s * .21, 1.3, 0); p.rotation.set(Math.PI / 2, 0, Math.PI / 2); p.scale.set(1, 1, 1.9); const arm = add(new T.BoxGeometry(.02, .02, .4), dark, s * .39, 1.32, .2); });
  add(new T.BoxGeometry(.1, .022, .022), dark, 0, 1.32, 0);
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const q = c.getContext('2d'), tx = new T.CanvasTexture(c); tx.encoding = T.sRGBEncoding; const drawTag = on => { q.fillStyle = on ? '#bf3a22' : '#f1f2ee'; q.fillRect(0, 0, 512, 128); q.fillStyle = on ? '#fff' : '#17222b'; q.font = '500 40px "Shippori Mincho", serif'; q.textAlign = 'center'; q.fillText(on ? 'Glasses ON · select to take off' : 'Select to put the glasses on', 256, 56); q.font = '26px system-ui, sans-serif'; q.fillText('プリズム眼鏡 · prism glasses', 256, 100); tx.needsUpdate = true; };
  const tagM = new T.Mesh(new T.PlaneGeometry(.62, .155), new T.MeshBasicMaterial({ map: tx })); tagM.position.set(0, .92, .05); g.add(tagM); let shown = null;
  g.userData.act = () => { if (cur() !== 'prism') Lab.visit(idx()); I.ex.glasses(!I.ex.glasses()); I.dirty = true; }; W.pickables.push(g); W.obstacles.push({ x0: -5.3, x1: -4.7, z0: 12.0, z1: 12.6 });
  let k = 0; const prev = W.ext.tick; W.ext.tick = (t, dt) => { if (prev) prev(t, dt); const on = !!I.ex.glasses(); if (on !== shown) { shown = on; drawTag(on); } const here = W.roomAt(W.pos.x, W.pos.z) === 'lib' && !(W.game && W.game.on); g.visible = Math.abs(W.pos.x + 5) < 14 && Math.abs(W.pos.z - 12) < 14; k += ((on && here ? 1 : 0) - k) * Math.min(1, dt * 5); if (k > .002) W.camera.rotateY(-.1 * k); };
})();
