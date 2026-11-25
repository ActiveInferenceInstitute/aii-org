/* decor.js: photographs, windows and signs.
   Every photograph is from Wikimedia Commons under a free licence or in the public domain, and carries its credit on the wall and in About.
   Nothing is copied from riken.jp: its terms forbid reproduction without permission. The signs are drawn here, in the manner of the notices found
   in Japanese public research buildings, and carry no institution's mark. */
(() => {
  const W = window.LabWorld, Lab = window.Lab; if (!W || !window.THREE || !W.ext) return;
  const T = THREE, HP = Math.PI / 2, lin = h => new T.Color(h).convertSRGBToLinear(), basic = o => new T.MeshBasicMaterial(o), std = o => new T.MeshStandardMaterial(Object.assign({ roughness: .65 }, o));
  const FD = '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", serif', FB = '"Zen Kaku Gothic New", "Hiragino Sans", system-ui, sans-serif';
  const wood = std({ color: lin(0xcdae82) }), dark = std({ color: lin(0x3b2f26) }), white = std({ color: lin(0xf2f2ee) }), items = [];
  const ctex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const loader = new T.TextureLoader(), img = f => { const t = loader.load('img/' + f); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const hang = (x, y, z, ry) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; W.scene.add(g); items.push(g); return g; };
  const pl = (g, w, h, m, x, y, z) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };
  const bx = (g, w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };
  const caption = (g, w, y, l1, l2) => pl(g, w, w * 110 / 640, basic({ map: ctex(640, 110, (c, cw, ch) => { c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#17222b'; c.font = '500 34px ' + FD; c.fillText(l1, 14, 44); c.fillStyle = '#52616b'; c.font = '22px ' + FB; c.fillText(l2, 14, 86); }) }), 0, y, .012);
  const CREDITS = [];
  /* a window: the photograph behind a timber frame with one mullion and one transom */
  const win = (file, x, y, z, ry, w, place, credit, stop) => { const h = w * 512 / 768, g = hang(x, y, z, ry); pl(g, w, h, basic({ map: img(file) }), 0, 0, .012); [[0, h / 2 + .03, w + .12, .06], [0, -h / 2 - .03, w + .12, .06]].forEach(q => bx(g, q[2], q[3], .07, wood, q[0], q[1], .035)); [[-w / 2 - .03, 0], [w / 2 + .03, 0]].forEach(q => bx(g, .06, h + .12, .07, wood, q[0], q[1], .035)); bx(g, .028, h, .03, wood, 0, 0, .03); bx(g, w, .028, .03, wood, 0, h * .18, .03); bx(g, w + .2, .03, .13, wood, 0, -h / 2 - .07, .065);
    caption(g, Math.min(w, .9), -h / 2 - .2, place, credit); CREDITS.push(place + ': ' + credit); if (stop) { g.userData.stop = stop; W.pickables.push(g); } return g; };
  /* a framed photograph */
  const photo = (file, x, y, z, ry, w, ar, name, credit, stop) => { const h = w * ar, g = hang(x, y, z, ry); bx(g, w + .07, h + .07, .03, dark, 0, 0, .015); pl(g, w, h, basic({ map: img(file) }), 0, 0, .032); caption(g, Math.max(w, .62), -h / 2 - .13, name, credit); CREDITS.push(name + ': ' + credit); if (stop) { g.userData.stop = stop; W.pickables.push(g); } return g; };
  const sign = (x, y, z, ry, w, cw, ch, fn) => { const g = hang(x, y, z, ry); bx(g, w + .012, w * ch / cw + .012, .008, white, 0, 0, .004); pl(g, w, w * ch / cw, basic({ map: ctex(cw, ch, fn) }), 0, 0, .009); return g; };

  /* ---------- windows: places within reach of Wako ---------- */
  win('kawagoe.jpg', -6.4, 1.55, 18.57, Math.PI, 1.5, '川越  Kawagoe, the old merchant town', 'Photo: Collin Grady · CC BY-SA 2.0');
  win('heirinji.jpg', -7.2, 1.55, 10.93, 0, 1.5, '平林寺  The woods of Heirin-ji, Niiza', 'Photo: Abasaa · public domain');
  win('chichibu.jpg', 23.0, 1.55, 12.33, 0, 1.5, '秩父  Chichibu, from Hitsujiyama Park', 'Photo: Abasaa · public domain');
  win('buko.jpg', 26.37, 1.6, 15.75, -HP, 1.35, '武甲山  Mount Bukō', 'Photo: Mass Ave 975 · CC BY-SA 3.0');
  win('nagatoro.jpg', 23.0, 1.55, 19.37, Math.PI, 1.5, '長瀞  The Arakawa at Nagatoro', 'Photo: Tmv · CC BY-SA 4.0');
  win('hikawa.jpg', -5.2, 1.4, 9.67, Math.PI, 1.15, '氷川神社  Hikawa Shrine, Ōmiya', 'Photo: Saigen Jiro · CC0');

  /* ---------- the real place, in the hallways ---------- */
  photo('riken.jpg', 19.37, 1.6, 5.0, -HP, 1.1, 512 / 768, '理化学研究所  RIKEN, Wako campus', 'Photo: Kestrel · CC BY-SA 4.0 · the 113 Nh stone marks nihonium', 'welcome');
  photo('gate.jpg', -3.37, 1.6, .3, HP, 1.1, 512 / 768, '正門  RIKEN Wako, main gate', 'Photo: Kestrel · CC BY-SA 4.0', 'welcome');

  /* ---------- portraits, where a free photograph exists ---------- */
  photo('terada.jpg', -5.5, 1.62, 6.33, 0, .46, 1.25, '寺田寅彦  Terada Torahiko', '1878–1935 · physicist and essayist · public domain', 'welcome');
  photo('helmholtz.jpg', 25.95, 1.7, 3.73, 0, .5, 1.25, 'Helmholtz · perception as inference', 'Photo: J. C. Schaarwächter, 1884 · public domain', 'hall');
  photo('hinton.jpg', 26.8, 1.7, 3.73, 0, .5, 1.25, 'Geoffrey Hinton · free energy, 1995', 'With Peter Dayan · photo: Cmichel67 · CC BY-SA 4.0', 'hall');
  photo('rao.jpg', 25.2, 1.7, 12.27, Math.PI, .5, 1.25, 'Rajesh Rao · predictive coding, 1999', 'With Dana Ballard · photo: Joe Mabel · CC BY-SA 4.0', 'hall');
  /* frames kept ready for two portraits that need the sitter's own permission */
  const awaiting = (x, y, z, ry, w, jp, name, role, stop) => { const h = w * 1.25, g = hang(x, y, z, ry); bx(g, w + .07, h + .07, .03, dark, 0, 0, .015); pl(g, w, h, basic({ map: ctex(400, 500, (c, cw, ch) => { c.fillStyle = '#ece7da'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#b9ad94'; c.lineWidth = 3; c.setLineDash([10, 8]); c.strokeRect(24, 24, cw - 48, ch - 48); c.setLineDash([]); c.textAlign = 'center'; c.fillStyle = '#bf3a22'; c.font = '500 46px ' + FD; c.fillText(jp, cw / 2, 180); c.fillStyle = '#17222b'; c.font = '500 34px ' + FD; c.fillText(name, cw / 2, 240); c.fillStyle = '#52616b'; c.font = '22px ' + FB; c.fillText('Portrait to come,', cw / 2, 330); c.fillText('with his permission', cw / 2, 360); }) }), 0, 0, .032); caption(g, Math.max(w, .62), -h / 2 - .13, name, role); if (stop) { g.userData.stop = stop; W.pickables.push(g); } };
  awaiting(26.45, 1.7, 12.27, Math.PI, .5, '推論', 'Karl Friston', 'The free-energy principle, 2006', 'hall');
  awaiting(-3.37, 1.62, 5.3, HP, .46, '磯村拓哉', 'Takuya Isomura', 'Unit Leader, Brain Intelligence Theory Unit, RIKEN CBS', 'welcome');

  /* ---------- the authors of the study: a name board of the kind that hangs by a laboratory door ---------- */
  sign(-3.37, 1.55, 6.2, HP, .95, 900, 760, (c, w, h) => { c.fillStyle = '#f4f5f1'; c.fillRect(0, 0, w, h); c.fillStyle = '#17222b'; c.font = '500 46px ' + FD; c.fillText('在室表示  The study’s authors', 30, 64); c.fillStyle = '#52616b'; c.font = '24px ' + FB; c.fillText('bioRxiv 2025 · “Predicting individual learning trajectories in zebrafish…”', 30, 104);
    ['T. Isomura', 'Y. Tanimoto', 'M. Torigoe', 'H. Okamoto', 'H. Shimazaki'].forEach((n, k) => { const y = 140 + k * 96; c.fillStyle = '#ffffff'; c.fillRect(30, y, w - 60, 82); c.strokeStyle = '#c9cfd2'; c.lineWidth = 2; c.strokeRect(30, y, w - 60, 82); c.fillStyle = '#17222b'; c.font = '500 40px ' + FD; c.fillText(n, 52, y + 54); c.beginPath(); c.arc(w - 250, y + 41, 20, 0, 7); c.fillStyle = k === 0 ? '#bf3a22' : '#1f4e79'; c.fill(); c.fillStyle = '#52616b'; c.font = '24px ' + FB; c.fillText(k === 0 ? '在室  in' : '実験中  at the rig', w - 216, y + 50); });
    c.fillStyle = '#52616b'; c.font = '22px ' + FB; c.fillText('No photographs of the authors are shown: RIKEN’s site asks for permission first.', 30, h - 60); c.fillText('The magnets are decoration. This building does not exist.', 30, h - 28); });

  /* ---------- signs ---------- */
  const noSmoke = (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8102e'; c.lineWidth = 26; c.beginPath(); c.arc(w / 2, 190, 130, 0, 7); c.stroke(); c.fillStyle = '#222'; c.fillRect(w / 2 - 86, 176, 130, 26); c.fillStyle = '#c8102e'; c.fillRect(w / 2 + 48, 176, 16, 26); c.strokeStyle = '#777'; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2 + 74, 170); c.bezierCurveTo(w / 2 + 96, 150, w / 2 + 62, 130, w / 2 + 84, 108); c.stroke(); c.strokeStyle = '#c8102e'; c.lineWidth = 26; c.beginPath(); c.moveTo(w / 2 - 92, 98); c.lineTo(w / 2 + 92, 282); c.stroke();
    c.fillStyle = '#c8102e'; c.textAlign = 'center'; c.font = '700 58px ' + FB; c.fillText('敷地内全面禁煙', w / 2, 410); c.fillStyle = '#222'; c.font = '700 34px ' + FB; c.fillText('No smoking', w / 2, 462); c.font = '26px ' + FB; c.fillText('anywhere on the premises', w / 2, 500); c.fillStyle = '#666'; c.font = '19px ' + FB; c.fillText('RIKEN’s campuses: smoke-free since April 2024', w / 2, 546); };
  sign(-3.37, 1.6, 7.05, HP, .34, 500, 580, noSmoke); sign(19.37, 1.6, 11.4, -HP, .34, 500, 580, noSmoke);
  sign(-4.3, 1.5, 6.33, 0, .42, 600, 400, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f4e79'; c.fillRect(0, 0, w, 16); c.fillStyle = '#17222b'; c.textAlign = 'center'; c.font = '700 84px ' + FB; c.fillText('土足厳禁', w / 2, 140); c.font = '34px ' + FB; c.fillText('スリッパにお履き替えください', w / 2, 210); c.fillStyle = '#52616b'; c.font = '30px ' + FB; c.fillText('No outdoor shoes beyond this point.', w / 2, 290); c.fillText('Please change into slippers.', w / 2, 334); });
  sign(6.9, 1.6, 19.37, Math.PI, .4, 600, 520, (c, w, h) => { c.fillStyle = '#ffd500'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.fillRect(0, 0, w, 90); c.fillStyle = '#ffd500'; c.textAlign = 'center'; c.font = '700 54px ' + FB; c.fillText('注意  CAUTION', w / 2, 64); c.strokeStyle = '#111'; c.lineWidth = 12; c.beginPath(); c.moveTo(w / 2, 120); c.lineTo(w / 2 + 110, 300); c.lineTo(w / 2 - 110, 300); c.closePath(); c.stroke(); c.lineWidth = 7; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, r0 = 14, r1 = k % 3 === 0 ? 62 : 38; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r0, 238 + Math.sin(a) * r0); c.lineTo(w / 2 + Math.cos(a) * r1, 238 + Math.sin(a) * r1 * .62); c.stroke(); }
    c.fillStyle = '#111'; c.font = '700 50px ' + FB; c.fillText('レーザー使用中', w / 2, 380); c.font = '700 32px ' + FB; c.fillText('Laser in use · infrared, invisible', w / 2, 428); c.font = '26px ' + FB; c.fillText('Class 4 · do not enter while the lamp is lit', w / 2, 476); });
  sign(3.5, 1.6, 19.37, Math.PI, .44, 640, 420, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, 96); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 56px ' + FB; c.fillText('関係者以外立入禁止', w / 2, 68); c.fillStyle = '#17222b'; c.font = '700 38px ' + FB; c.fillText('Authorised staff only', w / 2, 160); c.font = '500 44px ' + FB; c.fillText('動物飼育区域', w / 2, 240); c.font = '30px ' + FB; c.fillStyle = '#52616b'; c.fillText('Animal housing area · zebrafish', w / 2, 290); c.fillText('Wash hands on the way in and out', w / 2, 350); });
  sign(19.37, 1.75, 13.2, -HP, .3, 400, 480, (c, w, h) => { c.fillStyle = '#e8451e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, 300); c.bezierCurveTo(60, 200, 90, 70, w / 2, 130); c.bezierCurveTo(w - 90, 70, w - 60, 200, w / 2, 300); c.fill(); c.strokeStyle = '#e8451e'; c.lineWidth = 12; c.beginPath(); c.moveTo(150, 190); c.lineTo(185, 190); c.lineTo(205, 150); c.lineTo(225, 230); c.lineTo(245, 190); c.lineTo(270, 190); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 110px ' + FB; c.fillText('AED', w / 2, 410); c.font = '30px ' + FB; c.fillText('自動体外式除細動器', w / 2, 456); });
  sign(17.4, 2.45, -3.37, 0, .5, 600, 220, (c, w, h) => { c.fillStyle = '#0a8f4d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 80px ' + FB; c.fillText('避難経路 →', w / 2, 110); c.font = '34px ' + FB; c.fillText('Evacuation route', w / 2, 170); });

  const credit = '<h3>Photographs</h3><p>All from Wikimedia Commons, under the licences named. ' + CREDITS.map(s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('. ') + '.</p><p>No image is taken from riken.jp, whose terms ask for permission before anything is reproduced. The signs are drawn for this building and carry no institution’s mark; the no-smoking notice refers to RIKEN’s own announcement that its campuses went smoke-free in April 2024.</p>';
  if (typeof window.LAB_ABOUT === 'string') window.LAB_ABOUT += credit; const ab = document.getElementById('aboutDone'); if (ab) ab.insertAdjacentHTML('beforebegin', credit);

  const prev = W.ext.tick; let n = 0; W.ext.tick = (t, dt) => { if (prev) prev(t, dt); const p = W.pos; for (const g of items) g.visible = Math.abs(g.position.x - p.x) + Math.abs(g.position.z - p.z) < 26; };
})();
