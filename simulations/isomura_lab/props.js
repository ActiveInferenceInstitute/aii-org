/* LabProps — procedural neuroscience-lab apparatus for three.js r128 (global THREE, no loaders/assets).
   window.LabProps.<name>(opts) -> THREE.Group. Units metres, +y up, front faces +z.
   Origin: floor centre of footprint (floor-standing), base centre (bench-top items), or centre of the back face on the
   wall plane z=0 (whiteboard, noticeBoard, wallClock, exitSign; labCoatRack: centre of the hook rail, coats hang below).
   group.userData: size {w,h,d}; optional step(t,dt), screen (Mesh, PlaneGeometry, MeshBasicMaterial), screenSize {w,h},
   screens[], extent (extra reach beyond size). LabProps.list = names, LabProps.mat = shared materials, LabProps.lin(hex).
   Designed for renderer.outputEncoding = sRGBEncoding. world.js lights them with a hemisphere, one shadowed key lamp per room and the sun,
   and gives the metals and glass a small reflection map.
   NB: props use InstancedMesh with shared unit geometries, so use userData.size (not Box3.setFromObject) for bounds. */
(function () {
'use strict';
var T = THREE, PI = Math.PI;
function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }
function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- shared materials ---------- */
var mat = {};
function mk(name, hex, rough, metal, extra) {
  var m = new T.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: rough == null ? 0.6 : rough, metalness: metal || 0 }, extra || {}));
  m.name = name; mat[name] = m; return m;
}
function mkB(name, hex, extra) { var m = new T.MeshBasicMaterial(Object.assign({ color: lin(hex) }, extra || {})); m.name = name; mat[name] = m; return m; }
var TR = { transparent: true, depthWrite: false };
mk('ivory', 0xe3decd, 0.5); mk('white', 0xe7e7e3, 0.55); mk('paleGrey', 0xccd0d0, 0.55); mk('grey', 0x9a9ea2, 0.6);
mk('midGrey', 0x6f7479, 0.6); mk('darkGrey', 0x44474c, 0.6); mk('black', 0x1d1e21, 0.5); mk('epoxy', 0x232427, 0.32);
mk('steel', 0xc3c8cc, 0.36, 0.35); mk('steelDark', 0x80868c, 0.42, 0.35); mk('chrome', 0xdde1e3, 0.2, 0.5); mk('alu', 0xcdd0d3, 0.5, 0.25);
mk('blackMetal', 0x2a2b2e, 0.45, 0.3); mk('copper', 0xb9743a, 0.4, 0.4); mk('gold', 0xd9b23c, 0.35, 0.45); mk('brass', 0xc2a04e, 0.4, 0.4);
mk('rubber', 0x151516, 0.92); mk('blue', 0x2b62b8, 0.5); mk('paleBlue', 0xa9cfe6, 0.5); mk('navy', 0x26355a, 0.6);
mk('red', 0xc4372f, 0.45); mk('green', 0x3c8c56, 0.5); mk('darkGreen', 0x2f5e44, 0.6); mk('leaf', 0x4f8f45, 0.7); mk('yellow', 0xe6bd3a, 0.5); mk('orange', 0xe08a2e, 0.5);
mk('wood', 0xcdae82, 0.65); mk('woodDark', 0x8d6a45, 0.65); mk('laminate', 0xdcd8ca, 0.6); mk('cork', 0xb98d5e, 0.9); mk('card', 0xc8b28c, 0.85);
mk('fabricWhite', 0xe6e6e1, 0.95); mk('fabricBlack', 0x19191b, 0.97, 0, { side: T.DoubleSide }); mk('fabricGrey', 0x4c5258, 0.95); mk('paper', 0xe6e5de, 0.9);
mk('medium', 0xe2496f, 0.3); mk('amber', 0x7a4a1e, 0.3); mk('pcb', 0x2f6b46, 0.6); mk('terra', 0xb5673f, 0.8); mk('violet', 0x6d5fb0, 0.6);
mk('plasticW', 0xe9edee, 0.4, 0, { transparent: true, opacity: 0.75 });
mk('glass', 0xd4ecf2, 0.06, 0, Object.assign({ opacity: 0.22, side: T.DoubleSide }, TR));
mk('glassClear', 0xffffff, 0.08, 0, Object.assign({ opacity: 0.3, side: T.DoubleSide }, TR));
mk('glassDark', 0x2a3338, 0.08, 0, Object.assign({ opacity: 0.55 }, TR));
mk('water', 0x8fc9e6, 0.1, 0, Object.assign({ opacity: 0.4 }, TR));
mk('poly', 0xe8f3f8, 0.15, 0, Object.assign({ opacity: 0.25 }, TR)); mk('tankWater', 0x6fbde6, 0.1, 0, Object.assign({ opacity: 0.42 }, TR));
mkB('ledGreen', 0x45ff7a); mkB('ledRed', 0xff4a3a); mkB('ledAmber', 0xffb52e); mkB('ledBlue', 0x55b4ff); mkB('ledOff', 0x2b2f2c);
mkB('lightWarm', 0xfff6dc); mkB('uv', 0xb9b4ff); mkB('screenOff', 0x0b0d10);

/* ---------- geometry helpers (shared unit geometries, scaled per mesh) ---------- */
var G = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 20), sph: new T.SphereGeometry(1, 16, 10), plane: new T.PlaneGeometry(1, 1),
  open: new T.CylinderGeometry(1, 1, 1, 24, 1, true), dome: new T.SphereGeometry(1, 14, 7, 0, PI * 2, 0, PI / 2) };
function add(p, o, x, y, z) { o.position.set(x || 0, y || 0, z || 0); p.add(o); return o; }
/* box: x,z = centre, y = BOTTOM */
function B(p, w, h, d, m, x, y, z) { var o = new T.Mesh(G.box, m); o.scale.set(w, h, d); return add(p, o, x, (y || 0) + h / 2, z); }
/* cylinder: vertical -> y = bottom; ax 'x'|'z' -> x,y,z = centre, h = length. rt = far-end radius, seg = segments */
function C(p, r, h, m, x, y, z, ax, rt, seg) {
  var g = G.cyl;
  if ((rt != null && rt !== r) || seg) { var q = rt == null ? 1 : rt / r, k = 'c' + q.toFixed(3) + '_' + (seg || 20); g = G[k] || (G[k] = new T.CylinderGeometry(q, 1, 1, seg || 20)); }
  var o = new T.Mesh(g, m); o.scale.set(r, h, r);
  if (ax === 'x') o.rotation.z = -PI / 2; else if (ax === 'z') o.rotation.x = PI / 2;
  return add(p, o, x, (y || 0) + (ax ? 0 : h / 2), z);
}
function O(p, r, h, m, x, y, z) { var o = new T.Mesh(G.open, m); o.scale.set(r, h, r); return add(p, o, x, (y || 0) + h / 2, z); } // open tube wall
function S(p, r, m, x, y, z, sx, sy, sz) { var o = new T.Mesh(G.sph, m); o.scale.set(r * (sx || 1), r * (sy || 1), r * (sz || 1)); return add(p, o, x, y, z); }
function P(p, w, h, m, x, y, z, rx, ry, rz) { var o = new T.Mesh(G.plane, m); o.scale.set(w, h, 1); o.rotation.set(rx || 0, ry || 0, rz || 0); return add(p, o, x, y, z); }
function rrect(w, d, r) { var s = new T.Shape(), x = w / 2, y = d / 2; r = Math.min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; }
/* bevelled box with rounded vertical edges (footprint radius r); x,z centre, y bottom */
function rbGeo(w, h, d, r) {
  var k = 'rb' + [w, h, d, r].map(function (v) { return v.toFixed(4); }).join('_'); if (G[k]) return G[k];
  var b = Math.min(r * 0.5, h * 0.3, 0.012);
  var g = new T.ExtrudeGeometry(rrect(w, d, r), { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-PI / 2); g.translate(0, b, 0); return (G[k] = g);
}
function RB(p, w, h, d, r, m, x, y, z) { return add(p, new T.Mesh(rbGeo(w, h, d, r), m), x, y, z); }
/* prism: 2-D outline [[a,b],...] extruded by 'thick'. axis 'z': a->x,b->y (centred in z); 'x': a->z,b->y (centred in x); 'y': a->x,b->z, y from 0..thick */
function prismGeo(pts, thick, axis, hole) {
  var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], axis === 'y' ? -q[1] : q[1]); }));
  if (hole) { var hp = new T.Path(); hp.absarc(hole[0], hole[1], hole[2], 0, PI * 2, true); s.holes.push(hp); }
  var g = new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 16 });
  if (axis === 'x') { g.translate(0, 0, -thick / 2); g.rotateY(-PI / 2); }
  else if (axis === 'y') { g.rotateX(-PI / 2); }
  else g.translate(0, 0, -thick / 2);
  return g;
}
function prism(p, pts, thick, m, x, y, z, axis, hole) { return add(p, new T.Mesh(prismGeo(pts, thick, axis, hole), m), x, y, z); }
/* lathe from flat profile [r0,y0,r1,y1,...] */
function LG(prof, seg) {
  var k = 'l' + prof.join(',') + '_' + (seg || 20), g = G[k];
  if (!g) { var v = []; for (var i = 0; i < prof.length; i += 2) v.push(new T.Vector2(Math.max(prof[i], 1e-5), prof[i + 1])); g = G[k] = new T.LatheGeometry(v, seg || 20); }
  return g;
}
function L(p, prof, m, x, y, z, seg) { return add(p, new T.Mesh(LG(prof, seg), m), x, y, z); }
function tube(p, pts, r, m, seg, rs) {
  var c = new T.CatmullRomCurve3(pts.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }));
  var o = new T.Mesh(new T.TubeGeometry(c, seg || pts.length * 6, r, rs || 6, false), m); p.add(o); return o;
}
function torus(p, R, r, m, x, y, z, arc, rx, ry, rz) {
  var k = 't' + (r / R).toFixed(3) + '_' + (arc || 0).toFixed(3), g = G[k] || (G[k] = new T.TorusGeometry(1, r / R, 6, 24, arc || PI * 2));
  var o = new T.Mesh(g, m); o.scale.setScalar(R); o.rotation.set(rx || 0, ry || 0, rz || 0); return add(p, o, x, y, z);
}
/* instanced: list of {p:[x,y,z], s:[sx,sy,sz], r:[rx,ry,rz], c:hex} */
var _d = new T.Object3D();
function inst(p, geo, m, list) {
  var im = new T.InstancedMesh(geo, m, list.length), hasC = false;
  list.forEach(function (it, i) {
    _d.position.set(it.p[0], it.p[1], it.p[2]); var s = it.s || [1, 1, 1], r = it.r || [0, 0, 0];
    _d.scale.set(s[0], s[1], s[2]); _d.rotation.set(r[0], r[1], r[2]); _d.updateMatrix(); im.setMatrixAt(i, _d.matrix);
    if (it.c != null) { im.setColorAt(i, lin(it.c)); hasC = true; }
  });
  im.instanceMatrix.needsUpdate = true; if (hasC) im.instanceColor.needsUpdate = true; im.frustumCulled = false; p.add(im); return im;
}
function grp(p, x, y, z, ry) { var g = new T.Group(); if (p) add(p, g, x, y, z); if (ry) g.rotation.y = ry; return g; }
function fin(g, name, w, h, d) { g.name = name; g.userData.size = { w: w, h: h, d: d }; return g; }

/* ---------- canvas textures ---------- */
var F = '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP","Noto Sans CJK JP","IPAGothic",sans-serif';
var TX = {}, DM = {};
function ctex(w, h, draw) {
  var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); draw(g, w, h);
  var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
}
function tx(name, w, h, draw) { return TX[name] || (TX[name] = ctex(w, h, draw)); }
function txt(g, s, x, y, size, col, align, bold) { g.font = (bold ? 'bold ' : '') + size + 'px ' + F; g.fillStyle = col || '#222'; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
/* simple text label texture: 'line1|line2' */
function lab(text, o) {
  o = o || {}; var k = 'lab' + text + JSON.stringify(o);
  return tx(k, o.w || 256, o.h || 64, function (g, w, h) {
    g.fillStyle = o.bg || '#f4f3ec'; g.fillRect(0, 0, w, h);
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(2, h * 0.06); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
    if (o.band) { g.fillStyle = o.band; g.fillRect(0, 0, w, h * 0.16); }
    var ls = text.split('|'), n = ls.length;
    ls.forEach(function (s, i) { var sz = (o.size || h * 0.62 / n) * (i && !o.even ? 0.72 : 1); txt(g, s, w / 2, h * (i + 0.5 + (o.band ? 0.2 : 0)) / (n + (o.band ? 0.2 : 0)) , sz, o.fg || '#2b2b2b', 'center', i === 0); });
  });
}
/* label for wrapping round a bottle: text sits in the middle third */
function wrapLab(text, o) { o = o || {}; return tx('wl' + text + JSON.stringify(o), 512, 128, function (g, w, h) {
  g.fillStyle = o.body || o.bg || '#f7f6f0'; g.fillRect(0, 0, w, h); var x0 = o.body ? w * 0.3 : 0, ww = o.body ? w * 0.4 : w;
  if (o.body) { g.fillStyle = o.bg || '#f7f6f0'; g.fillRect(x0, 6, ww, h - 12); }
  g.fillStyle = o.band || '#3566b0'; g.fillRect(x0, o.body ? 6 : 0, ww, 14); g.fillRect(x0, h - (o.body ? 14 : 8), ww, 8);
  var ls = text.split('|'); ls.forEach(function (s, i) { txt(g, s, w / 2, 22 + (h - 36) * (i + 0.5) / ls.length, (i ? 20 : 30), o.fg || '#222', 'center', !i); }); }); }
function ticker(period, fn) { var last = -1e9; return function (t, dt) { if (t - last >= period || t < last) { last = t; fn(t, dt); } }; }
/* decal plane (faces +z unless rotated). o: {basic, rx, ry, rz, alpha, both} */
function D(p, w, h, tex, x, y, z, o) {
  o = o || {}; var k = tex.uuid + (o.basic ? 'b' : 's') + (o.alpha ? 'a' : '') + (o.both ? 'd' : ''), m = DM[k];
  if (!m) { var a = { map: tex, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 };
    if (o.alpha) { a.transparent = true; a.alphaTest = 0.08; a.depthWrite = false; } if (o.both) a.side = T.DoubleSide;
    if (!o.basic) a.roughness = 0.7; m = DM[k] = o.basic ? new T.MeshBasicMaterial(a) : new T.MeshStandardMaterial(a); }
  return P(p, w, h, m, x, y, z, o.rx, o.ry, o.rz);
}
function seg7(g, s, x, y, size, col) { g.font = 'bold ' + size + 'px "Courier New",monospace'; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
function noise(g, w, h, n, cols, r, seed) { var R = rng(seed || 7); for (var i = 0; i < n; i++) { g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(R() * w, R() * h, r * (0.5 + R()), r * (0.5 + R())); } }
/* dial / gauge face */
function dialTex(name, red) { return tx('dial' + name, 96, 96, function (g) {
  g.fillStyle = '#b4b9bd'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#f6f6f0'; g.beginPath(); g.arc(48, 48, 47, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 2;
  for (var i = 0; i <= 10; i++) { var a = PI * 0.75 + i * PI * 1.5 / 10; g.beginPath(); g.moveTo(48 + Math.cos(a) * 36, 48 + Math.sin(a) * 36); g.lineTo(48 + Math.cos(a) * 43, 48 + Math.sin(a) * 43); g.stroke(); }
  g.strokeStyle = '#c33'; g.lineWidth = 4; g.beginPath(); g.arc(48, 48, 40, PI * 2.0, PI * 2.25); g.stroke();
  var n = PI * 0.75 + (red || 0.5) * PI * 1.5; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(48, 48); g.lineTo(48 + Math.cos(n) * 34, 48 + Math.sin(n) * 34); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.arc(48, 48, 5, 0, 7); g.fill(); }); }
function paperTex(seed, title, kind) { return tx('paper' + seed + title + kind, 128, 180, function (g, w, h) {
  var R = rng(seed); g.fillStyle = kind === 'memo' ? ['#fff3a8', '#ffd9e0', '#d9f0ff', '#e2f7d5'][seed % 4] : '#fbfaf5'; g.fillRect(0, 0, w, h);
  if (title) txt(g, title, w / 2, 16, 13, '#222', 'center', true);
  g.strokeStyle = '#667'; g.lineWidth = 1.2;
  if (kind === 'table') { for (var i = 0; i < 7; i++) { g.strokeRect(10, 30 + i * 20, w - 20, 20); } for (var j = 1; j < 5; j++) { g.beginPath(); g.moveTo(10 + j * 21.6, 30); g.lineTo(10 + j * 21.6, 170); g.stroke(); }
    for (i = 0; i < 14; i++) { g.fillStyle = ['#e88', '#8b8', '#88c', '#dc7'][(R() * 4) | 0]; g.fillRect(34 + ((R() * 4) | 0) * 21.6, 34 + ((R() * 7) | 0) * 20, 16, 12); } }
  else if (kind === 'plot') { g.beginPath(); g.moveTo(16, 34); g.lineTo(16, 110); g.lineTo(116, 110); g.stroke(); g.strokeStyle = '#c33'; g.beginPath(); for (i = 0; i < 50; i++) { var yy = 100 - 60 / (1 + Math.exp(-(i - 22) / 4)) + R() * 5; if (i) g.lineTo(18 + i * 2, yy); else g.moveTo(18, yy); } g.stroke();
    g.strokeStyle = '#99a'; for (i = 0; i < 5; i++) { g.beginPath(); g.moveTo(12, 124 + i * 11); g.lineTo(20 + R() * 96, 124 + i * 11); g.stroke(); } }
  else { g.strokeStyle = kind === 'memo' ? '#556' : '#99a'; var y0 = title ? 32 : 14; for (i = 0; y0 + i * 11 < h - 10; i++) { g.beginPath(); g.moveTo(12, y0 + i * 11); g.lineTo(30 + R() * 86, y0 + i * 11); g.stroke(); } }
}); }

/* ---------- small shared builders ---------- */
function feet(p, w, d, h, r, m) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { C(p, r, h, m || mat.rubber, s[0] * (w / 2 - r * 1.5), 0, s[1] * (d / 2 - r * 1.5)); }); }
function casters(p, w, d, r) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var x = s[0] * w / 2, z = s[1] * d / 2; C(p, r, r * 0.9, mat.rubber, x, r, z, 'x'); B(p, r * 1.3, r * 1.3, r * 1.2, mat.steelDark, x, r * 1.1, z); }); }
function led(p, r, x, y, z, m) { return C(p, r, 0.003, m || mat.ledGreen, x, y, z, 'z'); }
function knob(p, r, h, x, y, z, m) { var k = C(p, r, h, m || mat.darkGrey, x, y, z + h / 2, 'z', r * 0.85); B(p, r * 0.18, r * 0.9, 0.002, mat.white, x, y + r * 0.05, z + h + 0.0005); return k; }
function bnc(list, x, y, z) { list.push({ p: [x, y, z + 0.006], s: [0.0055, 0.012, 0.0055], r: [PI / 2, 0, 0] }); }
function dish(p, x, y, z, r, medium, lid) {
  r = r || 0.0175; var g = grp(p, x, y, z);
  if (medium) C(g, r * 0.93, 0.004, mat.medium, 0, 0.0012, 0);
  C(g, r, 0.01, mat.glassClear, 0, 0, 0); if (lid !== false) O(g, r * 1.05, 0.007, mat.glassClear, 0, 0.0045, 0), C(g, r * 1.05, 0.0012, mat.glassClear, 0, 0.0115, 0);
  return g;
}
function dishesInst(p, list) { var a = [], b = []; list.forEach(function (q) { a.push({ p: [q[0], q[1] + 0.0032, q[2]], s: [q[3] * 0.93, 0.004, q[3] * 0.93] }); b.push({ p: [q[0], q[1] + 0.006, q[2]], s: [q[3] * 1.03, 0.012, q[3] * 1.03] }); }); inst(p, G.cyl, mat.medium, a); inst(p, G.cyl, mat.glassClear, b); }
/* bottle: o {r,h,body,liquid,level,cap,label} */
function bottle(p, x, y, z, o) {
  o = o || {}; var r = o.r || 0.038, h = o.h || 0.17, g = grp(p, x, y, z), nk = r * 0.45, sh = h * 0.72;
  if (o.liquid) L(g, [0, 0.004, r * 0.93, 0.004, r * 0.93, sh * (o.level || 0.6), 0, sh * (o.level || 0.6)], o.liquid);
  L(g, [0, 0, r * 0.95, 0, r, 0.006, r, sh, nk, h * 0.86, nk, h * 0.9], o.body || mat.glassClear);
  C(g, nk * 1.25, h * 0.12, o.cap || mat.blue, 0, h * 0.88, 0);
  if (o.label) { var t = o.label, m = DM['bl' + t.uuid] || (DM['bl' + t.uuid] = new T.MeshStandardMaterial({ map: t, roughness: 0.8 })); var lm = O(g, r * 1.012, sh * 0.5, m, 0, sh * 0.25, 0); lm.rotation.y = PI; }
  return g;
}
function pipette(p, x, y, z, col, len) {
  var g = grp(p, x, y, z); len = len || 0.23;
  C(g, 0.0115, len * 0.5, mat.paleGrey, 0, len * 0.45, 0, null, 0.014); C(g, 0.006, len * 0.12, mat.paleGrey, 0, len * 0.34, 0, null, 0.0115);
  C(g, 0.0028, len * 0.35, mat.white, 0, 0, 0, null, 0.006); C(g, 0.0075, 0.022, col || mat.blue, 0, len * 0.95 + 0.006, 0); C(g, 0.0035, 0.012, mat.steel, 0, len * 0.95, 0);
  B(g, 0.01, 0.006, 0.024, mat.paleGrey, 0, len * 0.9, -0.016); B(g, 0.0085, 0.03, 0.002, mat.black, 0, len * 0.66, 0.0125);
  return g;
}
function cable(p, pts, r, m) { return tube(p, pts, r || 0.004, m || mat.rubber, pts.length * 5, 5); }
/* breadboard (optical table) top texture: one 25 mm cell, repeated */
function boardTop(p, w, d, y) {
  var base = tx('bboard', 32, 32, function (g) { g.fillStyle = '#c4c8cb'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#b9bdc1'; g.fillRect(0, 0, 32, 1); g.fillStyle = '#2c2f33'; g.beginPath(); g.arc(16, 16, 4.2, 0, 7); g.fill(); g.strokeStyle = '#e4e7e9'; g.lineWidth = 1; g.beginPath(); g.arc(16, 16, 5.2, 0.6, 3.4); g.stroke(); });
  var t = base.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(Math.round(w / 0.025), Math.round(d / 0.025));
  return P(p, w, d, new T.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.25 }), 0, y, 0, -PI / 2);
}
function tableOn(g, w, d, h) { // vibration-isolation table
  var th = 0.11, lr = 0.065;
  RB(g, w, th, d, 0.012, mat.blackMetal, 0, h - th, 0); boardTop(g, w - 0.01, d - 0.01, h + 0.0008);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var x = s[0] * (w / 2 - 0.12), z = s[1] * (d / 2 - 0.12);
    C(g, lr * 1.25, 0.02, mat.steelDark, x, 0, z); C(g, lr, h - th - 0.13, mat.paleGrey, x, 0.02, z); C(g, lr * 0.72, 0.05, mat.rubber, x, h - th - 0.11, z); C(g, lr * 1.05, 0.06, mat.steel, x, h - th - 0.06, z); });
  var ty = 0.2; B(g, w - 0.24, 0.05, 0.03, mat.paleGrey, 0, ty, -(d / 2 - 0.12)); B(g, w - 0.24, 0.05, 0.03, mat.paleGrey, 0, ty, d / 2 - 0.12);
  B(g, 0.03, 0.05, d - 0.24, mat.paleGrey, -(w / 2 - 0.12), ty, 0); B(g, 0.03, 0.05, d - 0.24, mat.paleGrey, w / 2 - 0.12, ty, 0);
  B(g, 0.06, 0.07, 0.04, mat.steelDark, w / 2 - 0.12, ty + 0.1, d / 2 - 0.19); gauge(g, w / 2 - 0.12, ty + 0.135, d / 2 - 0.168, 0.018, 0.4);
  cable(g, [[w / 2 - 0.12, ty + 0.12, d / 2 - 0.2], [w / 2 - 0.2, ty + 0.03, d / 2 - 0.2], [0, ty - 0.03, d / 2 - 0.16], [-(w / 2 - 0.2), ty + 0.03, d / 2 - 0.2], [-(w / 2 - 0.12), ty + 0.2, d / 2 - 0.19]], 0.004, mat.blue);
}
function DMdial(v) { var t = dialTex('g' + v, v), k = 'dial' + t.uuid; return DM[k] || (DM[k] = new T.MeshStandardMaterial({ map: t, roughness: 0.5 })); }
function gauge(p, x, y, z, r, v) { C(p, r * 1.08, 0.022, mat.steel, x, y, z - 0.002, 'z'); var m = P(p, r * 2, r * 2, DMdial(v), x, y, z + 0.0095); return m; }

function slotTex() { return tx('slots', 256, 32, function (c) { c.fillStyle = '#cfd2d2'; c.fillRect(0, 0, 256, 32); c.fillStyle = '#5b6064'; for (var i = 0; i < 40; i++) for (var j = 0; j < 3; j++) c.fillRect(6 + i * 6.2, 4 + j * 9, 3, 6); }); }
var LP = { mat: mat, lin: lin, list: [] };
function def(name, fn) { LP[name] = fn; LP.list.push(name); }

/* ================= consumables & small bench items ================= */
def('cultureDish', function (o) { o = o || {}; var g = new T.Group(), d = o.d || 0.035; dish(g, 0, 0, 0, d / 2, o.medium, o.lid); return fin(g, 'cultureDish', d * 1.05, 0.013, d * 1.05); });

def('mediumBottle', function (o) { o = o || {}; var g = new T.Group();
  bottle(g, 0, 0, 0, { r: 0.04, h: 0.175, liquid: mat.medium, level: o.level || 0.7, cap: mat.blue, label: wrapLab('培地 DMEM|500 mL  4℃保存') });
  return fin(g, 'mediumBottle', 0.08, 0.175, 0.08); });

def('tubeRack', function (o) { o = o || {}; var g = new T.Group(), w = 0.24, d = 0.1, R = rng(o.seed || 3), i, x;
  B(g, w, 0.005, d, mat.white, 0, 0, 0); B(g, w, 0.004, d, mat.paleBlue, 0, 0.035, 0); B(g, w, 0.004, d, mat.paleBlue, 0, 0.068, 0);
  B(g, 0.005, 0.072, d, mat.white, -w / 2, 0, 0); B(g, 0.005, 0.072, d, mat.white, w / 2, 0, 0);
  var g15 = LG([0, 0, 0.003, 0.001, 0.0085, 0.025, 0.0085, 0.118], 10), g50 = LG([0, 0, 0.004, 0.001, 0.0145, 0.016, 0.0145, 0.113], 12);
  var t15 = [], c15 = [], l15 = [], t50 = [], c50 = [], l50 = [];
  for (i = 0; i < 8; i++) { if (R() < 0.2) continue; x = -0.091 + i * 0.026; t15.push({ p: [x, 0.008, 0.027] }); c15.push({ p: [x, 0.132, 0.027], s: [0.0105, 0.013, 0.0105] }); if (R() < 0.65) l15.push({ p: [x, 0.0095, 0.027], s: [0.82, 0.3 + R() * 0.4, 0.82] }); }
  for (i = 0; i < 4; i++) { if (R() < 0.2) continue; x = -0.078 + i * 0.052; t50.push({ p: [x, 0.008, -0.022] }); c50.push({ p: [x, 0.1275, -0.022], s: [0.0175, 0.014, 0.0175] }); if (R() < 0.75) l50.push({ p: [x, 0.0095, -0.022], s: [0.86, 0.3 + R() * 0.45, 0.86] }); }
  if (l15.length) inst(g, g15, mat.medium, l15); if (l50.length) inst(g, g50, mat.medium, l50);
  inst(g, g15, mat.plasticW, t15); inst(g, g50, mat.plasticW, t50); inst(g, G.cyl, mat.blue, c15); inst(g, G.cyl, mat.orange, c50);
  return fin(g, 'tubeRack', 0.245, 0.14, 0.1); });

def('tipBox', function (o) { o = o || {}; var g = new T.Group(), w = 0.12, d = 0.085, tips = [];
  RB(g, w, 0.05, d, 0.006, o.color === 'yellow' ? mat.yellow : mat.blue, 0, 0, 0); B(g, w - 0.012, 0.003, d - 0.012, mat.grey, 0, 0.05, 0);
  for (var i = 0; i < 12; i++) for (var j = 0; j < 8; j++) tips.push({ p: [-0.0495 + i * 0.009, 0.057, -0.0315 + j * 0.009], s: [0.0032, 0.008, 0.0032] });
  inst(g, G.cyl, o.color === 'yellow' ? mat.white : mat.yellow, tips); RB(g, w, 0.03, d, 0.006, mat.glassClear, 0, 0.05, 0);
  return fin(g, 'tipBox', w, 0.08, d); });

def('washBottle', function (o) { var g = new T.Group();
  L(g, [0, 0, 0.033, 0, 0.035, 0.01, 0.035, 0.1, 0.02, 0.135, 0.014, 0.14, 0.014, 0.15], mat.plasticW); C(g, 0.017, 0.022, mat.red, 0, 0.145, 0);
  tube(g, [[0, 0.165, 0], [0, 0.195, 0], [0.012, 0.207, 0], [0.04, 0.205, 0], [0.07, 0.192, 0]], 0.0028, mat.white, 16, 6);
  var lm = O(g, 0.0356, 0.05, new T.MeshStandardMaterial({ map: wrapLab('70% エタノール|ETHANOL', { band: '#c33', body: '#e9edee' }), roughness: 0.8 }), 0, 0.035, 0); lm.rotation.y = PI;
  return fin(g, 'washBottle', 0.11, 0.21, 0.07); });

def('gloveBox', function (o) { var g = new T.Group(), w = 0.24, h = 0.07, d = 0.12;
  B(g, w, h, d, mat.violet, 0, 0, 0);
  D(g, w * 0.96, h * 0.9, lab('ニトリル手袋 M|NITRILE GLOVES 100枚', { bg: '#f1f0f6', fg: '#3f3a80', w: 256, h: 72 }), 0, h / 2, d / 2 + 0.0012);
  D(g, w * 0.96, d * 0.9, tx('gloveTop', 128, 64, function (c) { c.fillStyle = '#f1f0f6'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#2b2850'; c.beginPath(); c.ellipse(64, 32, 38, 16, 0, 0, 7); c.fill(); }), 0, h + 0.0012, 0, { rx: -PI / 2 });
  S(g, 0.03, mat.violet, 0.01, h + 0.008, 0, 1.3, 0.5, 0.6); S(g, 0.018, mat.violet, -0.03, h + 0.012, 0.005, 1.2, 0.7, 0.6);
  return fin(g, 'gloveBox', w, h + 0.025, d); });

def('wasteBin', function (o) { var g = new T.Group();
  RB(g, 0.34, 0.42, 0.3, 0.03, mat.ivory, 0, 0, 0); RB(g, 0.35, 0.05, 0.31, 0.03, mat.yellow, 0, 0.42, 0); B(g, 0.1, 0.015, 0.05, mat.black, 0, 0, 0.16); B(g, 0.2, 0.012, 0.012, mat.darkGrey, 0, 0.455, 0.152);
  D(g, 0.24, 0.12, lab('感染性廃棄物|INFECTIOUS WASTE', { bg: '#eeb63a', fg: '#151515', w: 256, h: 128, border: '#151515', size: 40 }), 0, 0.25, 0.1515);
  return fin(g, 'wasteBin', 0.35, 0.47, 0.33); });

def('pipetteStand', function (o) { var g = new T.Group(), cols = [mat.yellow, mat.blue, mat.red, mat.green];
  C(g, 0.075, 0.012, mat.darkGrey, 0, 0, 0); C(g, 0.008, 0.28, mat.steel, 0, 0.012, 0); C(g, 0.05, 0.02, mat.paleGrey, 0, 0.245, 0); C(g, 0.016, 0.02, mat.darkGrey, 0, 0.29, 0);
  for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2, p = pipette(g, Math.cos(a) * 0.066, 0.038, Math.sin(a) * 0.066, cols[i], 0.2 + (i % 2) * 0.03); p.rotation.y = PI / 2 - a; p.position.y = 0.265 - (0.2 + (i % 2) * 0.03) * 0.9 - 0.006; }
  return fin(g, 'pipetteStand', 0.17, 0.31, 0.17); });

/* ================= 3. gas cylinder ================= */
def('gasCylinder', function (o) { var g = new T.Group(), r = 0.115;
  L(g, [0, 0, r * 0.9, 0, r, 0.02, r, 1.08, r * 0.93, 1.15, r * 0.6, 1.23, 0.035, 1.27, 0.035, 1.3], mat.green, 0, 0, 0, 24);
  var lm = O(g, r * 1.004, 0.2, new T.MeshStandardMaterial({ map: wrapLab('CO₂|液化炭酸ガス', { body: '#3c8c56', band: '#444' }), roughness: 0.6 }), 0, 0.6, 0); lm.rotation.y = PI;
  C(g, 0.022, 0.075, mat.brass, 0, 1.3, 0); C(g, 0.04, 0.012, mat.black, 0, 1.378, 0, null, null, 8); C(g, 0.012, 0.07, mat.brass, 0.045, 1.335, 0, 'x');
  C(g, 0.03, 0.05, mat.brass, 0.095, 1.335, 0, 'z'); C(g, 0.02, 0.03, mat.black, 0.095, 1.335, 0.04, 'z');
  C(g, 0.005, 0.04, mat.brass, 0.07, 1.36, 0); C(g, 0.005, 0.04, mat.brass, 0.125, 1.36, 0); gauge(g, 0.062, 1.42, 0.0, 0.03, 0.7); gauge(g, 0.132, 1.42, 0.0, 0.03, 0.3);
  C(g, 0.005, 0.04, mat.brass, 0.095, 1.27, 0);
  B(g, 0.34, 0.05, 0.012, mat.steel, 0, 0.83, -(r + 0.034)); B(g, 0.012, 0.05, 0.06, mat.steel, -(r + 0.03), 0.83, -(r + 0.004)); B(g, 0.012, 0.05, 0.06, mat.steel, r + 0.03, 0.83, -(r + 0.004));
  torus(g, r + 0.022, 0.004, mat.steelDark, 0, 0.855, 0.02, PI, PI / 2); B(g, 0.004, 0.008, 0.04, mat.steelDark, -(r + 0.022), 0.851, 0); B(g, 0.004, 0.008, 0.04, mat.steelDark, r + 0.022, 0.851, 0);
  return fin(g, 'gasCylinder', 0.34, 1.46, 0.3); });

/* ================= 1. clean bench ================= */
function pipAid(p, x, y, z, ry) { var g = grp(p, x, y, z, ry);
  RB(g, 0.032, 0.035, 0.12, 0.012, mat.paleBlue, 0, 0, 0); B(g, 0.085, 0.03, 0.034, mat.paleBlue, 0.05, 0, -0.035); C(g, 0.011, 0.04, mat.grey, 0, 0.0175, 0.08, 'z');
  C(g, 0.0045, 0.27, mat.plasticW, 0, 0.0175, 0.235, 'z'); B(g, 0.012, 0.004, 0.012, mat.white, 0, 0.035, 0.03); B(g, 0.012, 0.004, 0.012, mat.white, 0, 0.035, 0.012); return g; }
def('cleanBench', function (o) { var g = new T.Group(), w = 1.3, d = 0.75, ws = 0.75, ct = 1.45, sl = 0.12;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { var x = s[0] * (w / 2 - 0.04), z = s[1] * (d / 2 - 0.05); B(g, 0.045, 0.68, 0.045, mat.steel, x, 0.02, z); C(g, 0.03, 0.02, mat.rubber, x, 0, z); });
  B(g, w - 0.08, 0.04, 0.03, mat.steel, 0, 0.2, -(d / 2 - 0.05)); B(g, 0.03, 0.04, d - 0.1, mat.steel, -(w / 2 - 0.04), 0.2, 0); B(g, 0.03, 0.04, d - 0.1, mat.steel, w / 2 - 0.04, 0.2, 0);
  B(g, w - 0.08, 0.05, 0.03, mat.steel, 0, 0.65, d / 2 - 0.05); B(g, w - 0.08, 0.05, 0.03, mat.steel, 0, 0.65, -(d / 2 - 0.05));
  B(g, w, 0.05, d, mat.ivory, 0, 0.7, 0); B(g, w - 0.1, 0.004, d - 0.1, mat.steel, 0, ws, -0.01); B(g, w - 0.09, 0.022, 0.05, mat.steel, 0, ws, d / 2 - 0.03);
  var sp = [[-d / 2, ws], [d / 2, ws], [d / 2 - sl, ct], [-d / 2, ct]];
  [-1, 1].forEach(function (s) { prism(g, sp, 0.045, mat.ivory, s * (w / 2 - 0.0225), 0, 0, 'x'); P(g, 0.36, 0.42, mat.glassDark, s * (w / 2 + 0.001), 1.12, -0.03, 0, s * PI / 2); });
  B(g, w - 0.09, ct - ws, 0.03, mat.paleGrey, 0, ws, -(d / 2 - 0.015));
  D(g, w - 0.1, 0.12, slotTex(), 0, ws + 0.08, -(d / 2 - 0.0315));
  RB(g, w, 2.0 - ct, d - sl, 0.012, mat.ivory, 0, ct, -sl / 2); B(g, 0.5, 0.012, 0.3, mat.darkGrey, 0, 2.0 - 0.004, -0.08);
  B(g, 0.9, 0.012, 0.07, mat.lightWarm, 0, ct - 0.012, 0.14); C(g, 0.012, 0.8, mat.uv, 0, ct - 0.07, -(d / 2 - 0.08), 'x'); B(g, 0.03, 0.05, 0.03, mat.white, -0.41, ct - 0.09, -(d / 2 - 0.08)); B(g, 0.03, 0.05, 0.03, mat.white, 0.41, ct - 0.09, -(d / 2 - 0.08));
  var fz = d / 2 - sl + 0.0015;
  D(g, 1.0, 0.16, tx('cbPanel', 512, 82, function (c) { c.fillStyle = '#3d4247'; c.fillRect(0, 0, 512, 82); c.fillStyle = '#0c1410'; c.fillRect(20, 16, 130, 50); seg7(c, '0.45', 70, 42, 34, '#5dff8a'); txt(c, 'm/s', 128, 52, 12, '#5dff8a');
    ['送風', '照明', '殺菌灯', 'コンセント'].forEach(function (s, i) { var x = 200 + i * 78; c.fillStyle = '#d9dcdc'; c.fillRect(x - 22, 14, 44, 30); c.fillStyle = i < 2 ? '#3ad66a' : '#55595c'; c.fillRect(x - 6, 20, 12, 6); txt(c, s, x, 60, 14, '#f0f0f0'); }); }), 0, 1.6, fz, { basic: true });
  D(g, 0.5, 0.075, lab('クリーンベンチ|CLEAN BENCH  CLASS II', { w: 384, h: 58, bg: '#eeeadb', fg: '#2d4f86' }), -0.33, 1.82, fz);
  D(g, 0.5, 0.1, slotTex(), 0.3, 1.85, fz);
  var a = Math.atan(sl / (ct - ws)), sg = grp(g, 0, ws + (ct - ws) * 0.725, d / 2 - sl * 0.725), len = 0.55 * Math.sqrt(sl * sl + (ct - ws) * (ct - ws)); sg.rotation.x = -a;
  P(sg, w - 0.1, len, mat.glass, 0, 0, 0); B(sg, w - 0.09, 0.03, 0.016, mat.steel, 0, -len / 2 - 0.015, 0); B(sg, 0.3, 0.012, 0.03, mat.steelDark, 0, -len / 2 - 0.004, 0.012);
  B(sg, 0.012, len, 0.012, mat.steel, -(w / 2 - 0.05), -len / 2, 0); B(sg, 0.012, len, 0.012, mat.steel, w / 2 - 0.05, -len / 2, 0);
  var y = ws + 0.0045; dish(g, -0.26, y, 0.06, 0.0175, true); dish(g, -0.2, y, 0.14, 0.0175, true); dish(g, -0.13, y, 0.05, 0.03, true); dish(g, -0.26, y + 0.013, 0.06, 0.0175, true);
  add(g, LP.tubeRack({ seed: 5 }), 0.22, y, -0.1); pipAid(g, 0.02, y, 0.02, -0.5); add(g, LP.mediumBottle(), 0.45, y, -0.16); add(g, LP.tipBox(), -0.44, y, -0.12); add(g, LP.washBottle(), -0.5, y, 0.1).rotation.y = 1;
  return fin(g, 'cleanBench', w, 2.0, d); });

/* ================= 2. CO2 incubator (stacked pair) ================= */
def('co2Incubator', function (o) { o = o || {}; var g = new T.Group(), w = 0.62, uh = 0.9, d = 0.7, base = 0.08, dt = 0.045, bd = d - dt, R = rng(21);
  B(g, w - 0.02, 0.04, bd - 0.02, mat.darkGrey, 0, 0.04, -dt / 2); casters(g, w - 0.12, bd - 0.14, 0.025);
  var disp = tx('co2disp', 256, 80, function (c) { c.fillStyle = '#2f3336'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#0a0f0c'; c.fillRect(10, 10, 112, 60); c.fillRect(134, 10, 112, 60);
    seg7(c, '37.0', 58, 36, 32, '#ff5540'); txt(c, '℃ TEMP', 66, 61, 11, '#ccc'); seg7(c, '5.0', 186, 36, 32, '#5dff8a'); txt(c, '% CO₂', 190, 61, 11, '#ccc'); });
  for (var u = 0; u < 2; u++) { var y0 = base + u * uh, H = uh - 0.012, op = !!o.open && u === 1, bz = -dt / 2;
    if (!op) RB(g, w, H, bd, 0.015, mat.ivory, 0, y0, bz);
    else { var t = 0.05; B(g, t, H, bd, mat.ivory, -(w - t) / 2, y0, bz); B(g, t, H, bd, mat.ivory, (w - t) / 2, y0, bz); B(g, w - 2 * t, t, bd, mat.ivory, 0, y0, bz); B(g, w - 2 * t, t, bd, mat.ivory, 0, y0 + H - t, bz); B(g, w - 2 * t, H - 2 * t, t, mat.ivory, 0, y0 + t, -d / 2 + t / 2);
      var iw = w - 2 * t, ih = H - 2 * t, zc = bz + t / 2, idp = bd - t - 0.002;
      P(g, iw, ih, mat.steel, 0, y0 + H / 2, -d / 2 + t + 0.001); P(g, idp, ih, mat.steel, -iw / 2 + 0.001, y0 + H / 2, zc, 0, PI / 2); P(g, idp, ih, mat.steel, iw / 2 - 0.001, y0 + H / 2, zc, 0, -PI / 2);
      P(g, iw, idp, mat.steel, 0, y0 + t + 0.001, zc, -PI / 2); P(g, iw, idp, mat.steelDark, 0, y0 + H - t - 0.001, zc, PI / 2);
      var dl = []; for (var s = 0; s < 3; s++) { var sy = y0 + 0.26 + s * 0.2; B(g, iw - 0.01, 0.005, idp - 0.06, mat.steelDark, 0, sy, zc - 0.02); B(g, iw - 0.01, 0.012, 0.006, mat.chrome, 0, sy, zc - 0.02 + (idp - 0.06) / 2);
        for (var k = 0; k < 5; k++) { var dx = -0.19 + k * 0.095 + (R() - 0.5) * 0.02, dz = zc + 0.05 + R() * 0.12, big = R() < 0.3; dl.push([dx, sy + 0.0055, dz, big ? 0.03 : 0.0175]); if (R() < 0.4) dl.push([dx, sy + 0.0185, dz, big ? 0.03 : 0.0175]); } }
      dishesInst(g, dl);
      B(g, 0.36, 0.03, 0.3, mat.chrome, 0, y0 + t + 0.002, zc); P(g, 0.34, 0.28, mat.water, 0, y0 + t + 0.03, zc, -PI / 2);
      P(g, w - 0.07, H - 0.07, mat.glass, 0, y0 + H / 2, bz + bd / 2 - 0.004); B(g, 0.02, 0.06, 0.012, mat.steel, w / 2 - 0.06, y0 + H / 2, bz + bd / 2 - 0.004);
}
    var dg = grp(g, -w / 2, y0, bz + bd / 2 + 0.003), cx = w / 2, fz = dt + 0.0012; if (op) dg.rotation.y = -(o.angle || 1.95);
    RB(dg, w, H - 0.008, dt - 0.003, 0.012, mat.ivory, cx, 0.004, dt / 2); B(dg, w - 0.06, H - 0.07, 0.006, mat.paleGrey, cx, 0.035, -0.004);
    D(dg, 0.21, 0.066, disp, cx - 0.05, H - 0.09, fz, { basic: true }); D(dg, 0.2, 0.04, lab('CO₂ インキュベーター|CO₂ INCUBATOR', { w: 320, h: 64, bg: '#eeeadb', fg: '#3a5f96' }), cx - 0.05, H - 0.16, fz);
    B(dg, 0.028, 0.32, 0.018, mat.steel, w - 0.045, H / 2 - 0.16, dt + 0.022); B(dg, 0.028, 0.03, 0.022, mat.steel, w - 0.045, H / 2 - 0.16, dt); B(dg, 0.028, 0.03, 0.022, mat.steel, w - 0.045, H / 2 + 0.13, dt);
    led(dg, 0.005, cx + 0.09, H - 0.09, dt, mat.ledGreen);
    C(g, 0.02, 0.04, mat.steelDark, -w / 2 + 0.004, y0 + 0.12, bz + bd / 2 + 0.003); C(g, 0.02, 0.04, mat.steelDark, -w / 2 + 0.004, y0 + H - 0.16, bz + bd / 2 + 0.003);
    C(g, 0.008, 0.03, mat.brass, 0.2, y0 + 0.75, -d / 2 - 0.012, 'z'); }
  var pz = -d / 2 - 0.03, cyl = o.cylinder !== false;
  if (cyl) { add(g, LP.gasCylinder(), 0.5, 0, -0.18);
    tube(g, [[0.2, base + uh + 0.75, pz], [0.36, 1.66, pz - 0.03], [0.6, 1.45, -0.3], [0.62, 1.3, -0.2], [0.595, 1.275, -0.18]], 0.004, mat.plasticW, 30, 6);
    tube(g, [[0.2, base + 0.75, pz], [0.34, 0.86, pz - 0.03], [0.56, 1.0, -0.33], [0.6, 1.2, -0.21], [0.595, 1.27, -0.18]], 0.004, mat.plasticW, 30, 6); }
  else { tube(g, [[0.2, base + uh + 0.75, pz], [0.24, 1.5, pz - 0.03], [0.25, 0.9, pz - 0.02], [0.2, base + 0.75, pz], [0.26, 0.5, pz - 0.03], [0.29, 0.02, pz - 0.02]], 0.004, mat.plasticW, 40, 6); }
  g.userData.extent = cyl ? { minX: -w / 2, maxX: 0.67, minZ: -d / 2 - 0.06, maxZ: d / 2 } : { minX: -w / 2, maxX: w / 2, minZ: -d / 2 - 0.06, maxZ: d / 2 };
  return fin(g, 'co2Incubator', w, base + 2 * uh, d); });

/* ================= 4. centrifuge ================= */
def('centrifuge', function (o) { var g = new T.Group(), w = 0.4, d = 0.5, top = 0.265;
  feet(g, w, d, 0.015, 0.02); RB(g, w, top - 0.015, d, 0.04, mat.ivory, 0, 0.015, 0);
  prism(g, [[0.12, top], [0.235, top], [0.235, top + 0.015], [0.12, top + 0.055]], w - 0.06, mat.ivory, 0, 0, 0, 'x');
  RB(g, w - 0.03, 0.055, d - 0.16, 0.05, mat.paleGrey, 0, top, -0.07); C(g, 0.055, 0.004, mat.glassDark, 0, top + 0.0555, -0.07); B(g, 0.09, 0.018, 0.02, mat.steelDark, 0, top + 0.012, 0.105);
  B(g, 0.06, 0.02, 0.02, mat.darkGrey, -0.1, top, -0.24); B(g, 0.06, 0.02, 0.02, mat.darkGrey, 0.1, top, -0.24);
  var cv = document.createElement('canvas'); cv.width = 256; cv.height = 80; var c = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding;
  function draw(t) { var rem = 300 - (Math.floor(t) % 300), rpm = Math.min(3000, Math.floor((t % 300) * 400)); c.fillStyle = '#34383c'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#07120c'; c.fillRect(8, 8, 150, 44);
    seg7(c, String(rpm), 50, 31, 26, '#5dff8a'); seg7(c, ('0' + Math.floor(rem / 60)).slice(-2) + ':' + ('0' + rem % 60).slice(-2), 118, 31, 22, '#ffb52e'); txt(c, 'rpm', 40, 64, 11, '#ddd'); txt(c, '時間 TIME', 116, 64, 11, '#ddd');
    ['#d9dcdc', '#d9dcdc', '#3ad66a', '#e0483c'].forEach(function (k, i) { c.fillStyle = k; c.fillRect(170 + (i % 2) * 40, 10 + ((i / 2) | 0) * 32, 32, 24); }); tex.needsUpdate = true; }
  draw(0); var ang = Math.atan2(0.115, 0.04);
  P(g, 0.3, 0.1, new T.MeshBasicMaterial({ map: tex }), 0, top + 0.0362, 0.178, -ang);
  D(g, 0.15, 0.04, lab('遠心機|CENTRIFUGE', { w: 256, h: 64, bg: '#eeeadb', fg: '#3a5f96' }), -0.08, 0.15, d / 2 + 0.0012); B(g, 0.03, 0.02, 0.006, mat.red, 0.13, 0.08, d / 2);
  D(g, 0.2, 0.08, slotTex(), -(w / 2 + 0.0012), 0.12, 0, { ry: -PI / 2 });
  g.userData.step = ticker(0.5, draw);
  return fin(g, 'centrifuge', w, 0.325, d); });

/* ================= 5. water bath ================= */
def('waterBath', function (o) { var g = new T.Group(), w = 0.35, d = 0.3, h = 0.17, t = 0.018, y0 = 0.012;
  feet(g, w, d, y0, 0.014); B(g, w, 0.02, d, mat.ivory, 0, y0, 0);
  B(g, w, h - 0.02, t, mat.ivory, 0, y0 + 0.02, d / 2 - t / 2); B(g, w, h - 0.02, t, mat.ivory, 0, y0 + 0.02, -d / 2 + t / 2); B(g, t, h - 0.02, d - 2 * t, mat.ivory, -w / 2 + t / 2, y0 + 0.02, 0); B(g, t, h - 0.02, d - 2 * t, mat.ivory, w / 2 - t / 2, y0 + 0.02, 0);
  var iw = w - 2 * t, id = d - 2 * t, ym = y0 + 0.02 + (h - 0.02) / 2;
  P(g, iw, h - 0.02, mat.steel, 0, ym, -id / 2 + 0.001); P(g, iw, h - 0.02, mat.steel, 0, ym, id / 2 - 0.001, 0, PI); P(g, id, h - 0.02, mat.steel, -iw / 2 + 0.001, ym, 0, 0, PI / 2); P(g, id, h - 0.02, mat.steel, iw / 2 - 0.001, ym, 0, 0, -PI / 2); P(g, iw, id, mat.steel, 0, y0 + 0.021, 0, -PI / 2);
  bottle(g, -0.07, y0 + 0.022, 0.01, { r: 0.04, h: 0.175, liquid: mat.medium, level: 0.75, label: wrapLab('培地 DMEM|500 mL  4℃保存') }); bottle(g, 0.05, y0 + 0.022, -0.03, { r: 0.032, h: 0.15, liquid: mat.medium, level: 0.5, cap: mat.red });
  P(g, iw, id, mat.water, 0, y0 + h - 0.035, 0, -PI / 2);
  D(g, 0.2, 0.06, tx('wbPanel', 256, 76, function (c) { c.fillStyle = '#3a3e42'; c.fillRect(0, 0, 256, 76); c.fillStyle = '#07120c'; c.fillRect(12, 12, 104, 52); seg7(c, '37.0', 56, 38, 30, '#ff5540'); txt(c, '℃', 104, 28, 12, '#ff5540'); txt(c, '恒温水槽', 180, 26, 17, '#eee', 'center', true); txt(c, 'WATER BATH', 180, 50, 12, '#ccc'); }), -0.04, y0 + 0.075, d / 2 + 0.0012, { basic: true });
  knob(g, 0.014, 0.014, 0.115, y0 + 0.075, d / 2); led(g, 0.004, 0.14, y0 + 0.12, d / 2, mat.ledAmber);
  var lg = grp(g, 0, y0 + h + 0.002, -d / 2); lg.rotation.x = -0.75; B(lg, w + 0.01, 0.004, d + 0.005, mat.steel, 0, 0, d / 2); C(lg, 0.012, 0.022, mat.black, 0, 0.004, d / 2);
  return fin(g, 'waterBath', w, 0.4, d); });

/* ================= 6. fridge / freezer ================= */
def('fridge', function (o) { o = o || {}; var g = new T.Group(), w = 0.6, d = 0.65, R = rng(o.seed || 31), fz = d / 2 + 0.0012, bz = -0.0225;
  B(g, w - 0.04, 0.05, d - 0.12, mat.darkGrey, 0, 0, bz); RB(g, w, 1.75, d - 0.045, 0.02, mat.white, 0, 0.05, bz);
  RB(g, w - 0.006, 1.14, 0.045, 0.012, mat.white, 0, 0.655, d / 2 - 0.0225); RB(g, w - 0.006, 0.585, 0.045, 0.012, mat.white, 0, 0.055, d / 2 - 0.0225);
  B(g, 0.022, 0.34, 0.03, mat.steel, 0.25, 0.72, d / 2); B(g, 0.022, 0.24, 0.03, mat.steel, 0.25, 0.36, d / 2);
  D(g, 0.1, 0.04, tx('frDisp', 128, 52, function (c) { c.fillStyle = '#2f3336'; c.fillRect(0, 0, 128, 52); c.fillStyle = '#07120c'; c.fillRect(6, 6, 116, 40); seg7(c, '4.0', 52, 27, 28, '#55b4ff'); txt(c, '℃', 104, 20, 13, '#55b4ff'); }), -0.17, 1.7, fz, { basic: true });
  D(g, 0.16, 0.04, lab('薬用冷蔵庫 4℃', { w: 256, h: 64, bg: '#f3f3ef', fg: '#3a5f96', size: 30 }), 0.05, 1.7, fz); D(g, 0.16, 0.04, lab('冷凍庫 −20℃', { w: 256, h: 64, bg: '#f3f3ef', fg: '#3a5f96', size: 30 }), -0.12, 0.58, fz);
  var mg = [mat.red, mat.blue, mat.yellow, mat.green], titles = ['', '当番表', '', '在庫', ''], kinds = ['memo', 'table', 'memo', 'lines', 'memo'];
  [[-0.17, 1.42], [0.02, 1.36], [-0.12, 1.12], [0.1, 1.08], [-0.2, 0.92]].forEach(function (q, i) { var memo = kinds[i] === 'memo', pw = memo ? 0.075 : 0.13, ph = memo ? 0.075 : 0.18, rz = (R() - 0.5) * 0.16;
    D(g, pw, ph, paperTex(i + 1, titles[i], kinds[i]), q[0], q[1], fz + i * 0.0003, { rz: rz }); C(g, 0.011, 0.005, mg[i % 4], q[0], q[1] + ph * 0.4, fz + 0.003, 'z'); });
  return fin(g, 'fridge', w, 1.8, d); });

/* ================= 7. inverted phase-contrast microscope ================= */
def('invertedMicroscope', function (o) { var g = new T.Group();
  RB(g, 0.2, 0.05, 0.4, 0.03, mat.ivory, 0, 0, 0); RB(g, 0.15, 0.085, 0.24, 0.02, mat.ivory, 0, 0.05, -0.02);
  B(g, 0.09, 0.4, 0.08, mat.ivory, 0, 0.05, -0.15); B(g, 0.22, 0.012, 0.24, mat.black, 0, 0.205, 0.01); C(g, 0.042, 0.0012, mat.steel, 0, 0.217, 0.03); dish(g, 0, 0.2185, 0.03, 0.0175, true);
  B(g, 0.07, 0.004, 0.012, mat.steel, 0.03, 0.2175, 0.055); C(g, 0.007, 0.075, mat.black, 0.095, 0.13, 0.1); C(g, 0.012, 0.022, mat.black, 0.095, 0.118, 0.1);
  C(g, 0.046, 0.02, mat.darkGrey, 0, 0.137, 0.022); C(g, 0.0115, 0.04, mat.chrome, 0, 0.157, 0.03); C(g, 0.012, 0.006, mat.yellow, 0, 0.165, 0.03); C(g, 0.0105, 0.03, mat.chrome, 0.03, 0.157, 0.003); C(g, 0.011, 0.005, mat.green, 0.03, 0.165, 0.003); C(g, 0.0105, 0.026, mat.chrome, -0.03, 0.157, 0.003); C(g, 0.011, 0.005, mat.blue, -0.03, 0.165, 0.003);
  B(g, 0.07, 0.05, 0.27, mat.ivory, 0, 0.43, -0.065); RB(g, 0.1, 0.1, 0.1, 0.02, mat.darkGrey, 0, 0.395, -0.2); D(g, 0.07, 0.05, slotTex(), 0, 0.445, -0.2495, { ry: PI });
  C(g, 0.026, 0.045, mat.ivory, 0, 0.385, 0.03); C(g, 0.031, 0.028, mat.black, 0, 0.357, 0.03); C(g, 0.024, 0.03, mat.steel, 0, 0.327, 0.03, null, 0.03); B(g, 0.1, 0.006, 0.026, mat.blackMetal, 0.015, 0.374, 0.03);
  var hd = grp(g, 0, 0.115, 0.085); hd.rotation.x = PI / 6;
  RB(hd, 0.1, 0.115, 0.075, 0.02, mat.ivory, 0, 0, 0); RB(hd, 0.135, 0.04, 0.065, 0.02, mat.ivory, 0, 0.11, 0);
  [-1, 1].forEach(function (s) { C(hd, 0.015, 0.014, mat.chrome, s * 0.033, 0.15, 0); C(hd, 0.0135, 0.055, mat.black, s * 0.033, 0.16, 0); C(hd, 0.0175, 0.014, mat.rubber, s * 0.033, 0.21, 0);
    C(g, 0.028, 0.022, mat.black, s * 0.086, 0.095, -0.06, 'x'); C(g, 0.015, 0.02, mat.steel, s * 0.105, 0.095, -0.06, 'x'); });
  C(g, 0.018, 0.045, mat.steel, -0.095, 0.1, 0.045, 'x'); B(g, 0.065, 0.055, 0.055, mat.navy, -0.15, 0.0725, 0.045); led(g, 0.003, -0.165, 0.115, 0.0725, mat.ledGreen);
  cable(g, [[-0.185, 0.1, 0.045], [-0.21, 0.09, 0.03], [-0.2, 0.01, -0.08], [-0.16, 0.006, -0.22]], 0.003);
  D(g, 0.08, 0.02, lab('倒立顕微鏡', { w: 192, h: 48, bg: '#eeeadb', fg: '#3a5f96', size: 30 }), 0, 0.025, 0.2012); led(g, 0.004, 0.07, 0.025, 0.2, mat.ledGreen);
  knob(g, 0.012, 0.01, -0.07, 0.025, 0.2);
  return fin(g, 'invertedMicroscope', 0.33, 0.495, 0.5); });

/* ================= 8. stereo (dissecting) microscope ================= */
def('stereoMicroscope', function (o) { var g = new T.Group(), x = -0.08;
  RB(g, 0.24, 0.025, 0.28, 0.02, mat.ivory, x, 0, 0); C(g, 0.05, 0.002, mat.black, x, 0.025, 0.03); dish(g, x, 0.027, 0.03, 0.03, true, false);
  C(g, 0.012, 0.32, mat.chrome, x, 0.025, -0.1); B(g, 0.07, 0.09, 0.06, mat.ivory, x, 0.165, -0.09); B(g, 0.05, 0.04, 0.08, mat.ivory, x, 0.19, -0.03);
  C(g, 0.02, 0.02, mat.black, x - 0.045, 0.21, -0.09, 'x'); C(g, 0.02, 0.02, mat.black, x + 0.045, 0.21, -0.09, 'x');
  C(g, 0.04, 0.09, mat.ivory, x, 0.17, 0.03, null, 0.052); C(g, 0.03, 0.03, mat.black, x, 0.14, 0.03); C(g, 0.014, 0.125, mat.black, x, 0.215, 0.03, 'x');
  var hd = grp(g, x, 0.25, 0.03); hd.rotation.x = PI / 4; B(hd, 0.1, 0.04, 0.05, mat.ivory, 0, -0.005, 0);
  [-1, 1].forEach(function (s) { C(hd, 0.015, 0.07, mat.ivory, s * 0.03, 0.02, 0); C(hd, 0.013, 0.03, mat.black, s * 0.03, 0.09, 0); C(hd, 0.017, 0.012, mat.rubber, s * 0.03, 0.115, 0); });
  RB(g, 0.1, 0.09, 0.15, 0.012, mat.paleGrey, 0.15, 0, -0.06); knob(g, 0.016, 0.014, 0.15, 0.05, 0.015); led(g, 0.004, 0.185, 0.07, 0.015, mat.ledGreen); D(g, 0.08, 0.04, slotTex(), 0.2012, 0.05, -0.06, { ry: PI / 2 });
  [[0.13, [-0.035, 0.095, 0.085]], [0.17, [-0.02, 0.105, -0.015]]].forEach(function (q) { var e = q[1];
    tube(g, [[q[0], 0.09, -0.07], [q[0], 0.2, -0.07], [q[0] - 0.03, 0.3, -0.05], [(q[0] + e[0]) / 2 + 0.01, 0.27, (e[2] - 0.05) / 2], [e[0] + 0.02, e[1] + 0.045, e[2] + (e[2] > 0.03 ? 0.012 : -0.012)], e], 0.005, mat.blackMetal, 30, 6);
    S(g, 0.0075, mat.lightWarm, e[0], e[1], e[2]); });
  var f = grp(g, 0.1, 0.001, 0.11, 0.3); B(f, 0.005, 0.002, 0.11, mat.steel, 0.003, 0, 0).rotation.y = 0.04; B(f, 0.005, 0.002, 0.11, mat.steel, -0.003, 0, 0).rotation.y = -0.04;
  var sc = grp(g, 0.17, 0.001, 0.1, -0.5); B(sc, 0.006, 0.002, 0.1, mat.steel, 0.004, 0, 0).rotation.y = 0.1; B(sc, 0.006, 0.002, 0.1, mat.steel, -0.004, 0, 0).rotation.y = -0.1;
  torus(sc, 0.012, 0.003, mat.steel, 0.02, 0.003, -0.058, 0, PI / 2); torus(sc, 0.012, 0.003, mat.steel, -0.02, 0.003, -0.058, 0, PI / 2);
  return fin(g, 'stereoMicroscope', 0.44, 0.34, 0.3); });

/* ================= 10. lab bench (island module) ================= */
var BOTG = null;
function bottleRow(g, R, x0, x1, y, zs) { // instanced assorted reagent bottles
  BOTG = BOTG || LG([0, 0, 0.95, 0, 1, 0.04, 1, 0.7, 0.45, 0.86, 0.45, 0.92], 14);
  var bodies = [], caps = [], labs = [], kinds = [[0x6a3d1c, [0x222222, 0xeeeeea, 0xb23a30]], [0xecece6, [0x2b62b8, 0xb23a30, 0xecece6]], [0xbfd9e2, [0x2b62b8, 0xe08a2e]], [0x8a5a2a, [0x222222]]];
  zs.forEach(function (z) { for (var x = x0; x < x1 - 0.03;) { var k = kinds[(R() * kinds.length) | 0], r = 0.024 + R() * 0.022, h = r * (3.2 + R() * 1.6);
    if (R() < 0.12) { x += 0.06; continue; } x += r;
    bodies.push({ p: [x, y, z + (R() - 0.5) * 0.02], s: [r, h, r], c: k[0] }); caps.push({ p: [x, y + h * 0.95, z], s: [r * 0.56, h * 0.1, r * 0.56], c: k[1][(R() * k[1].length) | 0] });
    labs.push({ p: [x, y + h * 0.36, z], s: [r * 1.015, h * 0.34, r * 1.015], c: R() < 0.2 ? 0xf2e6a0 : 0xf6f5ee }); x += r + 0.008 + R() * 0.02; } });
  inst(g, BOTG, mat.instW, bodies); inst(g, G.cyl, mat.instW, caps); inst(g, G.open, mat.instW, labs);
}
mk('instW', 0xffffff, 0.5); mk('instM', 0xffffff, 0.8); mk('glassPlate', 0xe4f1f4, 0.08, 0, Object.assign({ opacity: 0.5 }, TR));
def('labBench', function (o) { o = o || {}; var w = o.w || 1.8, d = o.d || 0.75, h = o.h || 0.9, shelf = o.shelf !== false, g = new T.Group(), R = rng(o.seed || 41);
  RB(g, w, 0.03, d, 0.008, mat.epoxy, 0, h - 0.03, 0); B(g, w - 0.04, 0.1, d - 0.14, mat.darkGrey, 0, 0, 0); B(g, w - 0.02, h - 0.13, d - 0.06, mat.paleGrey, 0, 0.1, 0);
  var n = Math.max(1, Math.round(w / 0.45)), mw = (w - 0.02) / n, fr = [], hd = [], H = h - 0.15, y0 = 0.11;
  [1, -1].forEach(function (s) { for (var i = 0; i < n; i++) { var cx = -(w - 0.02) / 2 + mw * (i + 0.5), fz = s * (d / 2 - 0.03 + 0.008), fw = mw - 0.008, top = y0 + H - 0.14;
    fr.push({ p: [cx, top + 0.07, fz], s: [fw, 0.134, 0.016] }); hd.push({ p: [cx, top + 0.1, fz + s * 0.016], s: [0.11, 0.012, 0.016] });
    if ((i + (s > 0 ? 0 : 1)) % 2 === 0) { var dh = (H - 0.14) / 2; for (var k = 0; k < 2; k++) { fr.push({ p: [cx, y0 + dh * (k + 0.5), fz], s: [fw, dh - 0.006, 0.016] }); hd.push({ p: [cx, y0 + dh * (k + 1) - 0.045, fz + s * 0.016], s: [0.11, 0.012, 0.016] }); } }
    else { fr.push({ p: [cx, y0 + (H - 0.14) / 2, fz], s: [fw, H - 0.146, 0.016] }); hd.push({ p: [cx + fw / 2 - 0.035, top - 0.09, fz + s * 0.016], s: [0.012, 0.11, 0.016] }); } } });
  inst(g, G.box, mat.white, fr); inst(g, G.box, mat.steel, hd);
  if (shelf) { var xs = w > 2.4 ? [-1, 0, 1] : [-1, 1]; xs.forEach(function (s) { B(g, 0.03, 0.64, 0.03, mat.steel, s * (w / 2 - 0.04), h, 0); });
    [0.3, 0.62].forEach(function (sy) { B(g, w - 0.04, 0.02, 0.3, mat.laminate, 0, h + sy - 0.02, 0); B(g, w - 0.04, 0.035, 0.004, mat.steel, 0, h + sy - 0.005, 0.15); B(g, w - 0.04, 0.035, 0.004, mat.steel, 0, h + sy - 0.005, -0.15); });
    bottleRow(g, R, -w / 2 + 0.08, w / 2 - 0.08, h + 0.3, [0.075, -0.075]);
    var bx = [], cols = [0xc8b28c, 0xf0efe8, 0xa9cfe6, 0xc8b28c, 0xdfe3e6];
    for (var x = -w / 2 + 0.1; x < w / 2 - 0.3;) { var bw = 0.14 + R() * 0.14, bh = 0.07 + R() * 0.1; if (R() < 0.25) { x += 0.15; continue; } bx.push({ p: [x + bw / 2, h + 0.62 + bh / 2, (R() - 0.5) * 0.04], s: [bw, bh, 0.2 + R() * 0.06], c: cols[(R() * cols.length) | 0] }); x += bw + 0.015 + R() * 0.05; }
    inst(g, G.box, mat.instM, bx); B(g, 0.3, 0.03, 0.05, mat.white, w / 2 - 0.3, h + 0.2, 0); }
  return fin(g, 'labBench', w, shelf ? h + 0.8 : h, d); });

/* ================= 11. stool ================= */
def('stool', function (o) { o = o || {}; var g = new T.Group(), sh = o.h || 0.58;
  for (var i = 0; i < 5; i++) { var lg = grp(g, 0, 0, 0, i * PI * 2 / 5); B(lg, 0.23, 0.02, 0.035, mat.steelDark, 0.125, 0.045, 0); S(lg, 0.023, mat.rubber, 0.235, 0.023, 0, 0.7, 1, 1); }
  C(g, 0.032, 0.07, mat.steelDark, 0, 0.035, 0); C(g, 0.022, 0.2, mat.black, 0, 0.1, 0); C(g, 0.013, sh - 0.3, mat.chrome, 0, 0.29, 0);
  torus(g, 0.2, 0.009, mat.chrome, 0, 0.25, 0, 0, PI / 2); for (i = 0; i < 3; i++) { var sp = grp(g, 0, 0, 0, i * PI * 2 / 3); B(sp, 0.2, 0.008, 0.016, mat.chrome, 0.1, 0.246, 0); }
  C(g, 0.11, 0.012, mat.steelDark, 0, sh - 0.022, 0); L(g, [0, 0, 0.16, 0, 0.172, 0.012, 0.172, 0.04, 0.155, 0.055, 0, 0.058], mat.black, 0, sh - 0.01, 0, 24); B(g, 0.1, 0.008, 0.012, mat.black, 0.1, sh - 0.03, 0);
  return fin(g, 'stool', 0.5, sh + 0.048, 0.5); });

/* ================= 12. vibration-isolation table ================= */
def('airTable', function (o) { o = o || {}; var g = new T.Group(), w = o.w || 1.2, d = o.d || 0.9, h = o.h || 0.8; tableOn(g, w, d, h); return fin(g, 'airTable', w, h, d); });

/* ================= 13. Faraday cage ================= */
function meshPanel(p, w, h, x, y, z, rx, ry) {
  var base = tx('cuMesh', 32, 32, function (c) { c.clearRect(0, 0, 32, 32); c.fillStyle = '#c07a3c'; c.fillRect(0, 0, 32, 5); c.fillRect(0, 0, 5, 32); c.fillStyle = '#e0a060'; c.fillRect(0, 0, 32, 2); c.fillRect(0, 0, 2, 32); });
  var t = base.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(Math.round(w / 0.014), Math.round(h / 0.014));
  return P(p, w, h, new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.1, side: T.DoubleSide, depthWrite: false, roughness: 0.5, metalness: 0.3 }), x, y, z, rx, ry);
}
def('faradayCage', function (o) { o = o || {}; var g = new T.Group(), w = o.w || 0.9, h = o.h || 0.8, d = o.d || 0.6, t = 0.02, m = mat.alu;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { B(g, t, h, t, m, s[0] * (w - t) / 2, 0, s[1] * (d - t) / 2); });
  [-1, 1].forEach(function (s) { B(g, w - 2 * t, t, t, m, 0, h - t, s * (d - t) / 2); B(g, t, t, d - 2 * t, m, s * (w - t) / 2, h - t, 0); B(g, t, t, d - 2 * t, m, s * (w - t) / 2, 0, 0); B(g, t, t, d - 2 * t, m, s * (w - t) / 2, h * 0.5, 0); });
  B(g, w - 2 * t, t, t, m, 0, 0, -(d - t) / 2); B(g, w - 2 * t, t, t, m, 0, h * 0.5, -(d - t) / 2);
  meshPanel(g, w - t, h - t, 0, h / 2, -(d - t) / 2); meshPanel(g, d - t, h - t, -(w - t) / 2, h / 2, 0, 0, PI / 2); meshPanel(g, d - t, h - t, (w - t) / 2, h / 2, 0, 0, PI / 2); meshPanel(g, w - t, d - t, 0, h - t / 2, 0, PI / 2);
  C(g, 0.022, w - 0.05, mat.copper, 0, h - 0.045, d / 2 + 0.012, 'x'); B(g, 0.02, 0.03, 0.03, m, -(w / 2 - 0.05), h - 0.05, d / 2); B(g, 0.02, 0.03, 0.03, m, w / 2 - 0.05, h - 0.05, d / 2);
  C(g, 0.006, 0.012, mat.brass, -(w / 2 + 0.005), 0.06, -(d / 2 - 0.03), 'x');
  cable(g, [[-(w / 2 + 0.012), 0.06, -(d / 2 - 0.03)], [-(w / 2 + 0.04), 0.05, -(d / 2 - 0.03)], [-(w / 2 + 0.06), 0.008, -(d / 2 - 0.06)], [-(w / 2 + 0.07), 0.004, -(d / 2 - 0.2)], [-(w / 2 + 0.05), 0.004, -(d / 2 - 0.3)]], 0.0035, mat.leaf);
  D(g, 0.07, 0.022, lab('接地 GND', { w: 160, h: 48, bg: '#f2e24a', fg: '#1a1a1a', size: 28 }), -(w / 2 - 0.01) - 0.0115, 0.1, -(d / 2 - 0.07), { ry: -PI / 2 });
  return fin(g, 'faradayCage', w, h, d); });

/* ================= 14. amplifier rack ================= */
function panelTex(key, wpx, hpx, bg, fg, title, draw) { return tx('pnl' + key, wpx, hpx, function (c, w, h) {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
  txt(c, title, 26, 15, 14, fg, 'left', true); draw(c, w, h, fg); }); }
def('amplifierRack', function (o) { var g = new T.Group(), w = 0.55, h = 1.2, d = 0.6, pw = 0.483, zf = d / 2 - 0.022, leds = [], sock = [], scr = [], knobs = [];
  casters(g, w - 0.1, d - 0.1, 0.03); B(g, 0.02, h - 0.06, d, mat.blackMetal, -(w / 2 - 0.01), 0.06, 0); B(g, 0.02, h - 0.06, d, mat.blackMetal, w / 2 - 0.01, 0.06, 0);
  B(g, w - 0.04, 0.03, d, mat.blackMetal, 0, 0.06, 0); B(g, w - 0.04, 0.02, d, mat.blackMetal, 0, h - 0.02, 0); B(g, w - 0.04, h - 0.11, 0.01, mat.blackMetal, 0, 0.09, -(d / 2 - 0.005));
  B(g, 0.016, h - 0.11, 0.004, mat.alu, -0.247, 0.09, zf - 0.008); B(g, 0.016, h - 0.11, 0.004, mat.alu, 0.247, 0.09, zf - 0.008);
  function unit(y, hh, depth, tex, basic) { B(g, 0.44, hh - 0.01, depth, mat.darkGrey, 0, y + 0.005, zf - 0.006 - depth / 2); B(g, pw, hh - 0.004, 0.006, mat.grey, 0, y + 0.002, zf - 0.003);
    D(g, pw, hh - 0.004, tex, 0, y + hh / 2, zf + 0.0012, { basic: basic });
    [-1, 1].forEach(function (s) { scr.push({ p: [s * 0.232, y + 0.014, zf + 0.001], s: [0.004, 0.003, 0.004], r: [PI / 2, 0, 0] }); scr.push({ p: [s * 0.232, y + hh - 0.014, zf + 0.001], s: [0.004, 0.003, 0.004], r: [PI / 2, 0, 0] }); }); }
  function L_(x, y, m) { var l = led(g, 0.0045, x, y, zf + 0.002, m); l.userData.on = m; leds.push(l); return l; }
  function K(x, y, r) { knob(g, r || 0.014, 0.016, x, y, zf); }
  // power supply
  var y = 0.1; unit(y, 0.18, 0.4, panelTex('psu', 512, 186, '#26282b', '#e8e8e8', '電源  POWER SUPPLY  ±15V', function (c, w, hh, fg) { c.fillStyle = '#111'; for (var i = 0; i < 22; i++) c.fillRect(250 + i * 10, 40, 5, 110); txt(c, 'ON', 60, 150, 12, fg); txt(c, 'V', 130, 160, 12, fg); txt(c, 'A', 200, 160, 12, fg); }));
  B(g, 0.03, 0.045, 0.012, mat.red, -0.185, y + 0.07, zf); gauge(g, -0.118, y + 0.085, zf - 0.006, 0.028, 0.62); gauge(g, -0.05, y + 0.085, zf - 0.006, 0.028, 0.35); L_(-0.185, y + 0.14, mat.ledGreen).userData.steady = 1;
  // blank drawer
  y = 0.28; unit(y, 0.14, 0.4, panelTex('blank', 512, 144, '#35383c', '#bbb', '', function (c) { c.fillStyle = '#17181a'; for (var i = 0; i < 40; i++) for (var j = 0; j < 4; j++) c.fillRect(56 + i * 10, 40 + j * 18, 6, 10); })); B(g, 0.12, 0.012, 0.02, mat.steel, 0, y + 0.115, zf);
  // A/D converter
  y = 0.42; unit(y, 0.12, 0.3, panelTex('adc', 512, 124, '#cfd3d6', '#1e2a3a', 'A/D 変換器  A/D CONVERTER  16 bit', function (c, w, hh, fg) { for (var i = 0; i < 8; i++) { txt(c, 'CH' + (i + 1), 62 + i * 38, 112, 9, fg); } txt(c, 'USB', 420, 98, 10, fg); c.fillStyle = '#222'; c.fillRect(404, 70, 32, 16); txt(c, 'RUN', 470, 98, 10, fg); }));
  for (var i = 0; i < 8; i++) { bnc(sock, -0.183 + i * 0.0358, y + 0.07, zf); bnc(sock, -0.183 + i * 0.0358, y + 0.035, zf); } L_(0.2, y + 0.07, mat.ledGreen); L_(0.2, y + 0.05, mat.ledAmber); L_(0.215, y + 0.07, mat.ledGreen).userData.steady = 1;
  // 64-ch amplifier
  y = 0.54; unit(y, 0.26, 0.38, panelTex('amp', 512, 271, '#dcd9cb', '#22303f', '64ch 増幅器  MULTI-CHANNEL AMPLIFIER', function (c, w, hh, fg) {
    c.strokeStyle = fg; c.lineWidth = 1.5; c.strokeRect(30, 34, 216, 222); for (var i = 0; i < 8; i++) { txt(c, String(i + 1), 50 + i * 25.4, 44, 9, fg); txt(c, 'ABCDEFGH'[i], 38, 62 + i * 25.4, 9, fg); }
    txt(c, '利得 GAIN', 330, 50, 12, fg, 'center', true); txt(c, '×1000   ×5000', 330, 118, 10, fg); txt(c, 'HPF 100Hz', 300, 228, 10, fg); txt(c, 'LPF 5kHz', 370, 228, 10, fg); txt(c, 'ACTIVITY', 462, 50, 10, fg); txt(c, 'INPUT 68P', 440, 250, 10, fg); c.strokeRect(270, 34, 130, 96); c.strokeRect(270, 150, 130, 90); }));
  for (i = 0; i < 8; i++) for (var j = 0; j < 8; j++) bnc(sock, -0.1935 + i * 0.024, y + 0.199 - j * 0.024, zf);
  for (i = 0; i < 8; i++) { var sx = 0.028 + (i % 4) * 0.028, sy = y + 0.18 - ((i / 4) | 0) * 0.03; scr.push({ p: [sx, sy, zf + 0.007], s: [0.0025, 0.014, 0.0025], r: [PI / 2 + (i % 3 ? 0.4 : -0.4), 0, 0] }); }
  K(0.042, y + 0.085); K(0.108, y + 0.085); for (i = 0; i < 8; i++) L_(0.195, y + 0.19 - i * 0.017, mat.ledGreen); L_(0.215, y + 0.19, mat.ledAmber).userData.steady = 1;
  B(g, 0.07, 0.016, 0.014, mat.blackMetal, 0.175, y + 0.03, zf);
  // stimulator / isolator
  y = 0.80; unit(y, 0.17, 0.34, panelTex('stim', 512, 176, '#3a3e43', '#f0f0f0', '電気刺激装置  STIMULATOR / ISOLATOR', function (c, w, hh, fg) { c.fillStyle = '#07120c'; c.fillRect(30, 40, 120, 60); seg7(c, '50', 70, 62, 26, '#ffb52e'); txt(c, 'µA', 122, 66, 13, '#ffb52e'); txt(c, '0.2 ms  1 Hz', 90, 88, 11, '#ffb52e');
    ['振幅 AMPL', '幅 WIDTH', '間隔 INTVL', 'TRAIN'].forEach(function (s, i) { txt(c, s, 216 + i * 62, 150, 10, fg); c.strokeStyle = fg; c.lineWidth = 1; c.beginPath(); c.arc(216 + i * 62, 92, 30, PI * 0.75, PI * 2.25); c.stroke(); }); txt(c, 'OUT +', 50, 160, 10, fg); txt(c, 'OUT −', 110, 160, 10, fg); txt(c, 'PULSE', 470, 150, 10, fg); }));
  for (i = 0; i < 4; i++) K(-0.038 + i * 0.0585, y + 0.08, 0.017); bnc(sock, -0.194, y + 0.04, zf); bnc(sock, -0.138, y + 0.04, zf); var pulse = L_(0.202, y + 0.08, mat.ledRed);
  // temperature controller
  y = 0.97; unit(y, 0.12, 0.28, panelTex('temp', 512, 124, '#e7e3d4', '#22303f', '温度コントローラ  TEMPERATURE CONTROLLER', function (c, w, hh, fg) { c.fillStyle = '#07120c'; c.fillRect(40, 34, 150, 66); seg7(c, '37.0', 104, 66, 40, '#ff5540'); txt(c, '℃', 172, 50, 14, '#ff5540'); txt(c, 'SET', 300, 108, 10, fg); txt(c, 'HEATER', 420, 108, 10, fg); }));
  K(0.045, y + 0.065, 0.018); L_(0.165, y + 0.065, mat.ledAmber);
  // top vent
  unit(1.09, 0.09, 0.2, TX.pnlblank);
  inst(g, G.cyl, mat.steel, sock); inst(g, G.cyl, mat.chrome, scr);
  cable(g, [[-0.194, 0.84, zf + 0.012], [-0.2, 0.8, zf + 0.06], [-0.19, 0.6, zf + 0.07], [-0.185, 0.5, zf + 0.05], [-0.183, 0.49, zf + 0.012]], 0.003);
  cable(g, [[-0.138, 0.84, zf + 0.012], [-0.13, 0.79, zf + 0.07], [-0.14, 0.58, zf + 0.08], [-0.147, 0.5, zf + 0.05], [-0.147, 0.49, zf + 0.012]], 0.003, mat.midGrey);
  tube(g, [[0.175, 0.578, zf + 0.012], [0.18, 0.56, zf + 0.06], [0.2, 0.3, zf + 0.07], [0.24, 0.08, zf + 0.06], [0.3, 0.02, zf + 0.03]], 0.008, mat.paleGrey, 24, 6);
  g.userData.step = function (t) { for (var i = 0; i < leds.length; i++) { var l = leds[i], on; if (l.userData.steady) continue;
    if (l === pulse) on = (t % 1) < 0.12; else { var q = Math.sin(Math.floor(t * (5 + i % 4)) * (12.9898 + i * 3.7)) * 43758.5453; on = (q - Math.floor(q)) > 0.45; }
    l.material = on ? l.userData.on : mat.ledOff; } };
  return fin(g, 'amplifierRack', w, h, d); });

/* ================= 15. oscilloscope ================= */
function liveCanvas(wpx, hpx) { var cv = document.createElement('canvas'); cv.width = wpx; cv.height = hpx; var t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; return { cv: cv, c: cv.getContext('2d'), tex: t, mat: new T.MeshBasicMaterial({ map: t }) }; }
def('oscilloscope', function (o) { var g = new T.Group(), w = 0.35, d = 0.15, zf = d / 2, sw = 0.2, sh = 0.13, sock = [];
  feet(g, w, d, 0.012, 0.012); RB(g, w, 0.188, d, 0.012, mat.paleGrey, 0, 0.012, 0); B(g, sw + 0.016, sh + 0.016, 0.004, mat.black, -0.065, 0.105 - sh / 2 - 0.008, zf - 0.001);
  D(g, 0.115, 0.17, tx('oscPanel', 176, 260, function (c) { c.fillStyle = '#c4c8c9'; c.fillRect(0, 0, 176, 260); txt(c, 'オシロスコープ', 88, 14, 13, '#22303f', 'center', true); txt(c, 'DIGITAL  100 MHz', 88, 30, 9, '#22303f');
    txt(c, 'CH1', 46, 48, 10, '#b89000', 'center', true); txt(c, 'CH2', 122, 48, 10, '#1c8aa0', 'center', true); txt(c, 'VOLTS/DIV', 88, 100, 8, '#333'); txt(c, 'TIME/DIV', 50, 196, 8, '#333');
    ['#e9e9e4', '#e9e9e4', '#e9e9e4', '#5cc46c'].forEach(function (k, i) { c.fillStyle = k; c.fillRect(96 + (i % 2) * 34, 150 + ((i / 2) | 0) * 22, 26, 14); }); }), 0.108, 0.106, zf + 0.0012);
  knob(g, 0.013, 0.014, 0.083, 0.148, zf); knob(g, 0.013, 0.014, 0.133, 0.148, zf); knob(g, 0.008, 0.012, 0.083, 0.113, zf); knob(g, 0.008, 0.012, 0.133, 0.113, zf); knob(g, 0.013, 0.014, 0.083, 0.085, zf);
  [0.066, 0.094, 0.122, 0.15].forEach(function (x) { bnc(sock, x, 0.036, zf); }); inst(g, G.cyl, mat.steel, sock); led(g, 0.004, -0.15, 0.028, zf, mat.ledGreen);
  B(g, 0.14, 0.012, 0.03, mat.darkGrey, 0, 0.2, 0); B(g, 0.012, 0.02, 0.03, mat.darkGrey, -0.064, 0.198, 0); B(g, 0.012, 0.02, 0.03, mat.darkGrey, 0.064, 0.198, 0);
  var lc = liveCanvas(256, 166), c = lc.c, scr = P(g, sw, sh, lc.mat, -0.065, 0.105, zf + 0.0035);
  function spike(s) { var cell = Math.floor(s / 46), q = Math.sin(cell * 91.7) * 43758.5453; q -= Math.floor(q); if (q < 0.45) return 0; var u = s - cell * 46 - 8 - q * 20; return u < 0 || u > 9 ? 0 : (u < 3 ? -u * 14 : u < 5 ? -42 + (u - 3) * 32 : 22 - (u - 5) * 5.5); }
  function draw(t) { if (scr.material !== lc.mat) return; c.fillStyle = '#06100c'; c.fillRect(0, 0, 256, 166); c.strokeStyle = '#1d3a2c'; c.lineWidth = 1; c.beginPath();
    for (var i = 1; i < 10; i++) { c.moveTo(i * 25.6, 0); c.lineTo(i * 25.6, 166); } for (i = 1; i < 8; i++) { c.moveTo(0, i * 20.75); c.lineTo(256, i * 20.75); } c.stroke();
    var off = t * 60; c.strokeStyle = '#ffd84a'; c.lineWidth = 1.5; c.beginPath(); for (var x = 0; x <= 256; x += 2) { var s = x + off, n = Math.sin(s * 1.7) * 2 + Math.sin(s * 0.53 + 1) * 2.5, yy = 58 + n + spike(s); if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke();
    c.strokeStyle = '#4ad8ff'; c.beginPath(); for (x = 0; x <= 256; x += 2) { s = x + off * 0.7 + 300; yy = 124 + Math.sin(s * 0.9) * 2 + spike(s * 1.3 + 17) * 0.5; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); } c.stroke();
    txt(c, 'CH1 50µV', 34, 10, 10, '#ffd84a'); txt(c, 'CH2 50µV', 96, 10, 10, '#4ad8ff'); txt(c, '5ms', 236, 10, 10, '#ccc'); lc.tex.needsUpdate = true; }
  draw(0); g.userData.step = ticker(0.06, draw); g.userData.screen = scr; g.userData.screenSize = { w: sw, h: sh };
  return fin(g, 'oscilloscope', w, 0.215, d); });

/* ================= 16. PC station ================= */
function gridTex() { return tx('scrGrid', 256, 144, function (c) { c.fillStyle = '#0b0f14'; c.fillRect(0, 0, 256, 144); c.strokeStyle = '#18222c'; c.lineWidth = 1; c.beginPath(); for (var i = 0; i <= 16; i++) { c.moveTo(i * 16, 0); c.lineTo(i * 16, 144); } for (i = 0; i <= 9; i++) { c.moveTo(0, i * 16); c.lineTo(256, i * 16); } c.stroke(); }); }
function keysTex() { return tx('keys', 256, 80, function (c) { c.fillStyle = '#2c2e31'; c.fillRect(0, 0, 256, 80); c.fillStyle = '#4a4d52'; for (var j = 0; j < 5; j++) for (var i = 0; i < 17; i++) { if (j === 4 && i > 3 && i < 10) continue; c.fillRect(6 + i * 14.5, 6 + j * 14, 11.5, 11); } c.fillRect(64, 62, 84, 11); }); }
function monitor(p, x, y, z, ry, sw, sh) { var m = grp(p, x, y, z, ry);
  RB(m, 0.22, 0.012, 0.17, 0.03, mat.black, 0, 0, 0); B(m, 0.045, 0.2, 0.025, mat.black, 0, 0.012, -0.03); RB(m, sw + 0.022, sh + 0.03, 0.03, 0.006, mat.black, 0, 0.1, 0); B(m, sw * 0.5, sh * 0.5, 0.02, mat.black, 0, 0.1 + sh * 0.25, -0.02);
  var s = P(m, sw, sh, new T.MeshBasicMaterial({ map: gridTex() }), 0, 0.1 + 0.018 + sh / 2, 0.0162); led(m, 0.0025, sw / 2 - 0.02, 0.108, 0.015, mat.ledBlue); return s; }
def('pcStation', function (o) { var g = new T.Group(), w = 1.4, h = 0.72, d = 0.7, sw = 0.53, sh = 0.3;
  RB(g, w, 0.03, d, 0.01, mat.laminate, 0, h - 0.03, 0); B(g, 0.03, h - 0.03, d - 0.1, mat.paleGrey, -(w / 2 - 0.04), 0, 0); B(g, 0.03, h - 0.03, d - 0.1, mat.paleGrey, w / 2 - 0.04, 0, 0); B(g, w - 0.11, 0.32, 0.015, mat.paleGrey, 0, 0.34, -(d / 2 - 0.07));
  RB(g, 0.19, 0.44, 0.44, 0.01, mat.blackMetal, 0.5, 0.01, 0); feet(grp(g, 0.5, 0, 0), 0.19, 0.44, 0.01, 0.012);
  D(g, 0.17, 0.42, tx('tower', 96, 236, function (c) { c.fillStyle = '#232427'; c.fillRect(0, 0, 96, 236); c.fillStyle = '#34363a'; c.fillRect(10, 12, 76, 22); c.fillRect(10, 40, 76, 22); c.fillStyle = '#15161a'; for (var i = 0; i < 14; i++) c.fillRect(12, 110 + i * 8, 72, 4); c.fillStyle = '#55595e'; c.beginPath(); c.arc(48, 86, 8, 0, 7); c.fill(); c.fillStyle = '#111'; c.fillRect(22, 80, 10, 5); c.fillRect(64, 80, 10, 5); }), 0.5, 0.23, 0.2212);
  var hdd = led(g, 0.003, 0.47, 0.305, 0.2215, mat.ledAmber); led(g, 0.003, 0.5, 0.345, 0.2215, mat.ledGreen);
  var s1 = monitor(g, -0.28, h, -0.14, 0.2, sw, sh), s2 = monitor(g, 0.28, h, -0.14, -0.2, sw, sh);
  B(g, 0.43, 0.018, 0.135, mat.darkGrey, -0.03, h, 0.17); D(g, 0.42, 0.125, keysTex(), -0.03, h + 0.0192, 0.17, { rx: -PI / 2 });
  B(g, 0.22, 0.003, 0.18, mat.navy, 0.33, h, 0.17); S(g, 0.03, mat.black, 0.33, h + 0.014, 0.17, 1, 0.55, 1.7);
  cable(g, [[0.33, h + 0.01, 0.12], [0.34, h + 0.005, 0.02], [0.45, h + 0.005, -0.2], [0.5, h - 0.05, -0.36], [0.5, 0.35, -0.25]], 0.0025);
  g.userData.screens = [s1, s2]; g.userData.screen = s1; g.userData.screenSize = { w: sw, h: sh };
  g.userData.step = function (t) { var q = Math.sin(Math.floor(t * 9) * 78.233) * 43758.5453; hdd.material = (q - Math.floor(q)) > 0.5 ? mat.ledAmber : mat.ledOff; };
  return fin(g, 'pcStation', w, h + 0.45, d); });

/* ================= 17. MEA dish & headstage ================= */
function meaTex() { return tx('mea', 512, 512, function (c) { c.clearRect(0, 0, 512, 512); var mm = 10.24, gold = '#d9b23c', C0 = 256, el = [];
  for (var r = 0; r < 8; r++) for (var q = 0; q < 8; q++) el.push([C0 + (q - 3.5) * 7, C0 + (r - 3.5) * 7]);
  function E(row, col) { return el[row * 8 + col]; }
  c.strokeStyle = gold; c.fillStyle = gold; c.lineWidth = 1.3;
  for (var side = 0; side < 4; side++) for (var i = 0; i < 16; i++) { var u = C0 + (i - 7.5) * 2.7 * mm, px, py, e, mx, my;
    if (side === 0) { px = u; py = 2.4 * mm; e = E(i & 1, i >> 1); c.fillRect(px - 9, 0.8 * mm, 18, 2.4 * mm); py = 3.2 * mm; mx = C0 + (i - 7.5) * 9; my = C0 - 110; }
    else if (side === 1) { px = u; e = E(7 - (i & 1), i >> 1); c.fillRect(px - 9, 512 - 3.2 * mm, 18, 2.4 * mm); py = 512 - 3.2 * mm; mx = C0 + (i - 7.5) * 9; my = C0 + 110; }
    else if (side === 2) { py = u; e = E(2 + (i >> 2), i & 3); c.fillRect(0.8 * mm, py - 9, 2.4 * mm, 18); px = 3.2 * mm; mx = C0 - 110; my = C0 + (i - 7.5) * 9; }
    else { py = u; e = E(2 + (i >> 2), 7 - (i & 3)); c.fillRect(512 - 3.2 * mm, py - 9, 2.4 * mm, 18); px = 512 - 3.2 * mm; mx = C0 + 110; my = C0 + (i - 7.5) * 9; }
    c.beginPath(); c.moveTo(px, py); c.lineTo(mx, my); c.lineTo(e[0], e[1]); c.stroke(); }
  c.fillStyle = '#3a2f10'; el.forEach(function (e) { c.fillRect(e[0] - 1.5, e[1] - 1.5, 3, 3); }); }); }
def('meaDish', function (o) { o = o || {}; var g = new T.Group(), s = 0.05;
  B(g, s, 0.001, s, mat.glassPlate, 0, 0, 0); D(g, s, s, meaTex(), 0, 0.0012, 0, { rx: -PI / 2, alpha: true });
  C(g, 0.0102, 0.006, mat.medium, 0, 0.0013, 0); O(g, 0.011, 0.01, mat.glassPlate, 0, 0.001, 0); torus(g, 0.011, 0.0005, mat.white, 0, 0.011, 0, 0, PI / 2);
  if (o.lid !== false) { O(g, 0.0125, 0.004, mat.glassClear, 0, 0.0078, 0); C(g, 0.0125, 0.0008, mat.glassClear, 0, 0.0118, 0); }
  return fin(g, 'meaDish', s, 0.0126, s); });
def('headstage', function (o) { o = o || {}; var g = new T.Group(), s = 0.16, pins = [], i;
  RB(g, s, 0.014, s, 0.012, mat.alu, 0, 0, 0);
  D(g, s - 0.012, s - 0.012, tx('hsTop', 256, 256, function (c) { var R = rng(5); c.fillStyle = '#cdd0d3'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#2f6b46'; c.fillRect(22, 22, 212, 212); c.fillStyle = '#cdd0d3'; c.fillRect(70, 70, 116, 116);
    for (var i = 0; i < 90; i++) { var a = R() * 4 | 0, u = 30 + R() * 190, v = 28 + R() * 30; c.fillStyle = ['#151515', '#b9a070', '#333', '#ddd'][(R() * 4) | 0]; var ww = 4 + R() * 9, hh = 3 + R() * 5; if (a === 0) c.fillRect(u, v, ww, hh); else if (a === 1) c.fillRect(u, 256 - v - hh, ww, hh); else if (a === 2) c.fillRect(v, u, hh, ww); else c.fillRect(256 - v - hh, u, hh, ww); }
    c.fillStyle = '#2b2f35'; c.beginPath(); c.arc(128, 128, 64, 0, 7); c.fill(); c.fillStyle = '#d9b23c'; for (i = 0; i < 64; i++) { var an = i * PI / 32; c.fillRect(128 + Math.cos(an) * 70 - 1.5, 128 + Math.sin(an) * 70 - 1.5, 3, 3); }
    txt(c, 'MEA プリアンプ 64ch', 128, 246, 11, '#333', 'center', true); }), 0, 0.0152, 0, { rx: -PI / 2 });
  torus(g, 0.0385, 0.0012, mat.chrome, 0, 0.0155, 0, 0, PI / 2);
  if (o.dish !== false) g.userData.dish = add(g, LP.meaDish({ lid: false }), 0, 0.0156, 0);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { C(g, 0.006, 0.008, mat.black, q[0] * 0.068, 0.014, q[1] * 0.068, null, null, 8); B(g, 0.006, 0.003, 0.012, mat.steel, q[0] * 0.028, 0.0166, q[1] * 0.028).rotation.y = q[0] * q[1] * PI / 4; });
  var lg = grp(g, 0, 0.018, -0.064); lg.rotation.x = -(o.lidAngle == null ? 1.8 : o.lidAngle);
  var hs = 0.06; prism(lg, [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]], 0.008, mat.alu, 0, 0, hs + 0.004, 'y', [0, 0, 0.027]);
  for (i = 0; i < 16; i++) { var u = (i - 7.5) * 0.0027; pins.push({ p: [u, -0.0025, hs + 0.004 - 0.0215], s: [0.0007, 0.005, 0.0007] }, { p: [u, -0.0025, hs + 0.004 + 0.0215], s: [0.0007, 0.005, 0.0007] }, { p: [-0.0215, -0.0025, hs + 0.004 + u], s: [0.0007, 0.005, 0.0007] }, { p: [0.0215, -0.0025, hs + 0.004 + u], s: [0.0007, 0.005, 0.0007] }); }
  inst(lg, G.cyl, mat.gold, pins);
  B(lg, 0.03, 0.006, 0.008, mat.steelDark, 0, 0.001, 2 * hs + 0.006); C(g, 0.004, 0.11, mat.steel, 0, 0.018, -0.064, 'x'); B(g, 0.02, 0.008, 0.012, mat.steelDark, -0.045, 0.014, -0.066); B(g, 0.02, 0.008, 0.012, mat.steelDark, 0.045, 0.014, -0.066);
  B(g, 0.012, 0.012, 0.07, mat.blackMetal, -0.074, 0.014, 0);
  prism(g, [[-0.08, 0.0215], [-0.11, 0.018], [-0.14, 0.004], [-0.26, 0.002], [-0.26, 0.0005], [-0.14, 0.0025], [-0.11, 0.0165], [-0.08, 0.02]], 0.06, mat.paleGrey, 0, 0, 0, 'z');
  B(g, 0.01, 0.006, 0.066, mat.blackMetal, -0.262, 0, 0);
  g.userData.lid = lg; g.userData.extent = { minX: -0.267, maxX: 0.08 };
  return fin(g, 'headstage', s, 0.14, s); });

/* ================= 18. whiteboard ================= */
def('whiteboard', function (o) { o = o || {}; var g = new T.Group(), w = o.w || 2.4, h = o.h || 1.2, f = 0.02;
  B(g, w + 2 * f, h + 2 * f, 0.016, mat.alu, 0, -h / 2 - f, 0.008); B(g, w + 2 * f, f, 0.01, mat.alu, 0, h / 2, 0.021); B(g, w + 2 * f, f, 0.01, mat.alu, 0, -h / 2 - f, 0.021); B(g, f, h, 0.01, mat.alu, -(w + f) / 2, -h / 2, 0.021); B(g, f, h, 0.01, mat.alu, (w + f) / 2, -h / 2, 0.021);
  var t = tx('wbDefault', 1024, 512, function (c) { var R = rng(77); c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 1024, 512); c.lineCap = 'round'; c.lineWidth = 3;
    txt(c, '今週のゼミ  Lab meeting', 190, 44, 30, '#1b1b1b', 'center'); txt(c, 'τ dV/dt = −V + R·I(t)', 760, 60, 30, '#1c3f9a'); txt(c, '・培養 21 日目 → MEA 記録', 200, 100, 22, '#1b1b1b'); txt(c, '・刺激 → 応答 → 学習？', 180, 136, 22, '#c0281e');
    c.strokeStyle = '#1b1b1b'; c.beginPath(); c.moveTo(90, 440); c.lineTo(90, 220); c.moveTo(90, 440); c.lineTo(480, 440); c.stroke();
    for (var r = 0; r < 8; r++) for (var i = 0; i < 26; i++) { if (R() < 0.55) continue; var x = 100 + i * 14 + R() * 6, y = 240 + r * 24; c.strokeStyle = (i % 9 < 2) ? '#c0281e' : '#1b1b1b'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 14); c.stroke(); }
    txt(c, 'time', 440, 466, 20, '#1b1b1b'); txt(c, 'ch', 60, 240, 20, '#1b1b1b');
    var ns = [[640, 250], [800, 200], [900, 330], [740, 400], [610, 380]]; c.strokeStyle = '#1c3f9a'; ns.forEach(function (a, i) { var b = ns[(i + 1) % 5], b2 = ns[(i + 2) % 5]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.moveTo(a[0], a[1]); c.lineTo(b2[0], b2[1]); c.stroke(); });
    ns.forEach(function (a) { c.fillStyle = '#f4f4f0'; c.strokeStyle = '#1b1b1b'; c.beginPath(); c.arc(a[0], a[1], 24, 0, 7); c.fill(); c.stroke(); }); txt(c, 'network', 760, 470, 22, '#1c3f9a'); });
  var s = P(g, w, h, new T.MeshBasicMaterial({ map: t }), 0, 0, 0.0175);
  var ty = -h / 2 - f - 0.012; B(g, w * 0.6, 0.012, 0.07, mat.alu, 0, ty, 0.035); B(g, w * 0.6, 0.02, 0.004, mat.alu, 0, ty, 0.07);
  [mat.black, mat.red, mat.blue].forEach(function (m, i) { C(g, 0.008, 0.1, mat.white, -0.25 + i * 0.16, ty + 0.02, 0.04, 'x'); C(g, 0.0085, 0.035, m, -0.25 + i * 0.16 + 0.065, ty + 0.02, 0.04, 'x'); });
  B(g, 0.13, 0.012, 0.05, mat.fabricGrey, 0.4, ty + 0.012, 0.038); B(g, 0.13, 0.022, 0.05, mat.blue, 0.4, ty + 0.024, 0.038);
  g.userData.screen = s; g.userData.screenSize = { w: w, h: h };
  return fin(g, 'whiteboard', w + 2 * f, h + 2 * f + 0.03, 0.075); });

/* ================= 19. bookshelf ================= */
def('bookshelf', function (o) { o = o || {}; var g = new T.Group(), w = 0.9, h = 1.9, d = 0.35, R = rng(o.seed || 51), bk = [], sp = [];
  var pal = [0x7a2e2e, 0x2e4a7a, 0x2f5e44, 0x8a6a2a, 0x4a4a55, 0xb8b2a0, 0xd9d4c4, 0x5a3d6a, 0xa33b2f, 0x1f3a4a, 0xe8e4d8, 0xc9a23a], bind = [0x2b62b8, 0x6f7479, 0xe9e9e4, 0x26355a, 0x3c8c56];
  B(g, 0.02, h, d, mat.paleGrey, -(w / 2 - 0.01), 0, 0); B(g, 0.02, h, d, mat.paleGrey, w / 2 - 0.01, 0, 0); B(g, w - 0.04, h - 0.06, 0.008, mat.paleGrey, 0, 0.06, -(d / 2 - 0.004));
  var ys = [0.08, 0.44, 0.8, 1.16, 1.52, 1.88]; ys.forEach(function (y) { B(g, w - 0.04, 0.02, d - 0.01, mat.paleGrey, 0, y - 0.02, 0.002); });
  for (var s = 0; s < 5; s++) { var y = ys[s], x = -w / 2 + 0.03, lim = w / 2 - 0.03, zf = d / 2 - 0.03, mode = s === 4 ? 2 : s === 0 ? 1 : 0;
    while (x < lim - 0.03) { var r = R();
      if (r < 0.07 && lim - x > 0.3) { var n = 2 + (R() * 4 | 0), bw = 0.2 + R() * 0.05, yy = y; for (var i = 0; i < n; i++) { var th = 0.015 + R() * 0.03; bk.push({ p: [x + bw / 2 + (R() - 0.5) * 0.02, yy + th / 2, zf - 0.09], s: [bw, th, 0.15 + R() * 0.04], c: pal[(R() * pal.length) | 0] }); yy += th; } x += bw + 0.01; continue; }
      if (r < 0.14) { x += 0.03 + R() * 0.08; continue; }
      var binder = mode === 1 ? R() < 0.85 : mode === 2 ? R() < 0.1 : R() < 0.25, t = binder ? 0.05 + R() * 0.03 : 0.014 + R() * 0.032, bh = binder ? 0.31 : 0.19 + R() * 0.09, dp = binder ? 0.28 : 0.15 + R() * 0.07;
      if (x + t > lim) break; var col = binder ? bind[(R() * bind.length) | 0] : pal[(R() * pal.length) | 0];
      bk.push({ p: [x + t / 2, y + bh / 2, zf - dp / 2], s: [t, bh, dp], c: col });
      if (binder) sp.push({ p: [x + t / 2, y + bh * 0.68, zf + 0.0012], s: [t * 0.7, 0.09, 0.002], c: 0xf6f5ee }); else if (R() < 0.5) sp.push({ p: [x + t / 2, y + bh * (0.25 + R() * 0.5), zf + 0.0012], s: [t * 0.75, 0.02 + R() * 0.04, 0.002], c: R() < 0.5 ? 0xf0e8c8 : 0x222222 });
      x += t + 0.0015; } }
  inst(g, G.box, mat.instM, bk); inst(g, G.box, mat.instM, sp); B(g, 0.32, 0.16, 0.24, mat.card, 0.2, h, 0); B(g, 0.06, 0.161, 0.241, mat.paper, 0.2, h, 0).scale.x = 0.05;
  return fin(g, 'bookshelf', w, h + 0.16, d); });

/* ================= 20. shoe cupboard (getabako), slippers, umbrella stand ================= */
G.toe = new T.SphereGeometry(1, 10, 6, 0, PI, 0, PI / 2);
mk('instD', 0xffffff, 0.75, 0, { side: T.DoubleSide }); mk('tea', 0x9db84a, 0.3);
function slipperPair(soles, vamps, x, y, z, ry, col, gap) { var c = Math.cos(ry || 0), s = Math.sin(ry || 0);
  [-1, 1].forEach(function (k) { var ox = k * (gap || 0.055), a = (ry || 0) + k * 0.06, px = x + ox * c, pz = z - ox * s;
    soles.push({ p: [px, y, pz], r: [0, a, 0], c: 0x2a2a2c }); vamps.push({ p: [px + Math.sin(a) * 0.028, y + 0.011, pz + Math.cos(a) * 0.028], s: [0.047, 0.042, 0.095], r: [0, a, 0], c: col }); }); }
function slipperInst(g, soles, vamps) { inst(g, rbGeo(0.092, 0.012, 0.25, 0.045), mat.instM, soles); inst(g, G.toe, mat.instD, vamps); }
var SLCOL = [0x2f5e44, 0x26355a, 0x6b4a2e, 0x4c5258, 0x7a2e2e, 0x2f5e44, 0x3a6ea5];
def('shoeShelf', function (o) { o = o || {}; var g = new T.Group(), w = 1.2, h = 0.9, d = 0.35, t = 0.018, R = rng(o.seed || 61), soles = [], vamps = [], tags = [];
  B(g, w - 0.04, 0.06, d - 0.04, mat.woodDark, 0, 0, 0); B(g, t, h - 0.06, d, mat.wood, -(w - t) / 2, 0.06, 0); B(g, t, h - 0.06, d, mat.wood, (w - t) / 2, 0.06, 0);
  B(g, w + 0.02, t, d + 0.01, mat.wood, 0, h - t, 0.005); B(g, w - 2 * t, t, d, mat.wood, 0, 0.06, 0); B(g, w - 2 * t, h - 0.06 - t, 0.006, mat.woodDark, 0, 0.06, -(d / 2 - 0.003));
  var cw = (w - 2 * t - 3 * t) / 4, ch = (h - 0.06 - 2 * t - 2 * t) / 3, i, j;
  for (i = 1; i < 4; i++) B(g, t, h - 0.06 - 2 * t, d - 0.01, mat.wood, -(w / 2 - t) + i * (cw + t) - t / 2, 0.06 + t, 0);
  for (j = 1; j < 3; j++) B(g, w - 2 * t, t, d - 0.012, mat.wood, 0, 0.06 + t + j * (ch + t) - t, -0.001);
  for (j = 0; j < 3; j++) for (i = 0; i < 4; i++) { var cx = -(w / 2 - t) + i * (cw + t) + cw / 2, cy = 0.06 + t + j * (ch + t);
    tags.push({ p: [cx, cy + ch + t / 2, d / 2 - (j === 2 ? -0.006 : 0.006)], s: [0.07, 0.013, 0.002], c: 0xf6f5ee });
    if (R() < 0.72) slipperPair(soles, vamps, cx + (R() - 0.5) * 0.03, cy, 0.02 + (R() - 0.5) * 0.03, (R() - 0.5) * 0.12, SLCOL[(R() * SLCOL.length) | 0]); }
  slipperInst(g, soles, vamps); inst(g, G.box, mat.instM, tags);
  var sg = grp(g, -0.35, h, 0.02); sg.rotation.x = -0.25; B(sg, 0.24, 0.09, 0.006, mat.white, 0, 0, 0); D(sg, 0.23, 0.08, lab('土足厳禁|スリッパに履き替えてください', { w: 320, h: 112, bg: '#fbfaf5', fg: '#b3261e', border: '#b3261e' }), 0, 0.045, 0.0042); B(g, 0.2, 0.004, 0.06, mat.white, -0.35, h, 0);
  return fin(g, 'shoeShelf', w + 0.02, h + 0.09, d + 0.01); });
def('slippers', function (o) { o = o || {}; var g = new T.Group(), s = [], v = []; slipperPair(s, v, 0, 0, 0, 0, o.color == null ? 0x2f5e44 : o.color, 0.06); slipperInst(g, s, v); return fin(g, 'slippers', 0.22, 0.055, 0.26); });
def('umbrellaStand', function (o) { var g = new T.Group(), a = 0.115;
  B(g, 0.26, 0.02, 0.26, mat.black, 0, 0, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { C(g, 0.005, 0.44, mat.steelDark, s[0] * a, 0.02, s[1] * a); });
  [0.25, 0.455].forEach(function (y) { [-1, 1].forEach(function (s) { C(g, 0.005, 2 * a, mat.steelDark, 0, y, s * a, 'x'); C(g, 0.005, 2 * a, mat.steelDark, s * a, y, 0, 'z'); }); });
  [[-0.04, 0.03, 0.13, mat.plasticW, mat.white], [0.045, -0.03, -0.1, mat.navy, mat.woodDark]].forEach(function (u) { var m = grp(g, u[0], 0.02, u[1]); m.rotation.z = u[2]; m.rotation.x = u[2] * 0.6;
    C(m, 0.004, 0.07, mat.steel, 0, 0, 0); C(m, 0.012, 0.56, u[3], 0, 0.06, 0, null, 0.034, 10); C(m, 0.006, 0.14, u[4], 0, 0.62, 0);
    torus(m, 0.03, 0.008, u[4], 0.03, 0.76, 0, PI); C(m, 0.008, 0.03, u[4], 0.06, 0.73, 0); });
  return fin(g, 'umbrellaStand', 0.26, 0.82, 0.26); });

/* ================= 21. lab coat rack (wall) ================= */
def('labCoatRack', function (o) { var g = new T.Group(), R = rng(71);
  RB(g, 0.9, 0.09, 0.02, 0.008, mat.wood, 0, -0.045, 0.01);
  var ct = tx('coat', 128, 300, function (c) { c.fillStyle = '#f1f1ec'; c.fillRect(0, 0, 128, 300); c.strokeStyle = '#b9b9b2'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(40, 0); c.lineTo(64, 70); c.lineTo(88, 0); c.moveTo(64, 70); c.lineTo(64, 300); c.moveTo(20, 0); c.lineTo(52, 60); c.lineTo(40, 0); c.moveTo(108, 0); c.lineTo(76, 60); c.lineTo(88, 0); c.stroke();
    c.strokeRect(78, 86, 32, 36); c.strokeRect(12, 196, 38, 46); c.strokeRect(78, 196, 38, 46); c.fillStyle = '#d7d7d0'; [96, 140, 184, 228].forEach(function (y) { c.beginPath(); c.arc(70, y, 3, 0, 7); c.fill(); });
    c.fillStyle = '#2b62b8'; c.fillRect(86, 76, 4, 14); c.fillStyle = '#c4372f'; c.fillRect(94, 78, 4, 12); c.strokeStyle = '#deded8'; [[26, 120], [100, 150], [36, 260]].forEach(function (q) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[0] - 6, q[1] + 60); c.stroke(); }); });
  for (var i = 0; i < 5; i++) { var x = -0.36 + i * 0.18; C(g, 0.006, 0.05, mat.steel, x, 0, 0.045, 'z'); S(g, 0.009, mat.steel, x, 0.004, 0.07); }
  [-0.36, 0, 0.36].forEach(function (x, i) { var c = grp(g, x, -0.012, 0.062, (R() - 0.5) * 0.2), L0 = 0.95 + R() * 0.08;
    prism(c, [[-0.05, 0], [0.05, 0], [0.2, -0.06], [0.22, -L0], [-0.22, -L0], [-0.2, -0.06]], 0.045, mat.fabricWhite, 0, 0, 0, 'z');
    D(c, 0.385, L0 - 0.07, ct, 0, -0.065 - (L0 - 0.07) / 2, 0.024);
    [-1, 1].forEach(function (s) { var sl = B(c, 0.085, 0.56, 0.04, mat.fabricWhite, s * 0.235, -0.63, -0.002); sl.rotation.z = s * 0.07; });
    C(c, 0.004, 0.03, mat.white, 0, 0.0, 0, 'x'); });
  return fin(g, 'labCoatRack', 0.94, 1.1, 0.12); });

/* ================= 22. researcher's desk + office chair ================= */
function starBase(g, len) { for (var i = 0; i < 5; i++) { var lg = grp(g, 0, 0, 0, i * PI * 2 / 5 + 0.3); B(lg, len, 0.022, 0.04, mat.black, len / 2 + 0.01, 0.05, 0); S(lg, 0.025, mat.rubber, len + 0.005, 0.025, 0, 0.7, 1, 1); } C(g, 0.035, 0.08, mat.black, 0, 0.04, 0); }
def('officeChair', function (o) { var g = new T.Group(); starBase(g, 0.27); C(g, 0.022, 0.16, mat.black, 0, 0.12, 0); C(g, 0.014, 0.14, mat.chrome, 0, 0.27, 0);
  B(g, 0.2, 0.03, 0.2, mat.black, 0, 0.39, 0); RB(g, 0.48, 0.075, 0.46, 0.09, mat.fabricGrey, 0, 0.42, 0.01); B(g, 0.07, 0.03, 0.2, mat.black, 0, 0.4, -0.2);
  var b = grp(g, 0, 0.42, -0.25); b.rotation.x = -0.14; B(b, 0.06, 0.4, 0.022, mat.black, 0, 0, -0.02); RB(b, 0.44, 0.5, 0.06, 0.028, mat.fabricGrey, 0, 0.17, 0.02);
  [-1, 1].forEach(function (s) { B(g, 0.03, 0.2, 0.045, mat.black, s * 0.265, 0.43, -0.03); B(g, 0.05, 0.02, 0.05, mat.black, s * 0.25, 0.42, -0.03); RB(g, 0.06, 0.028, 0.25, 0.02, mat.black, s * 0.265, 0.63, 0); });
  return fin(g, 'officeChair', 0.62, 1.1, 0.62); });
def('deskTheory', function (o) { var g = new T.Group(), w = 1.5, h = 0.72, d = 0.75, R = rng(81), i;
  RB(g, w, 0.03, d, 0.012, mat.wood, 0, h - 0.03, 0); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (s) { B(g, 0.04, h - 0.03, 0.04, mat.darkGrey, s[0] * (w / 2 - 0.06), 0, s[1] * (d / 2 - 0.06)); });
  B(g, w - 0.16, 0.04, 0.02, mat.darkGrey, 0, h - 0.07, -(d / 2 - 0.06)); B(g, 0.4, 0.57, d - 0.16, mat.paleGrey, 0.48, 0.05, 0); casters(grp(g, 0.48, 0, 0), 0.32, d - 0.26, 0.022);
  for (i = 0; i < 3; i++) { B(g, 0.385, 0.176, 0.016, mat.white, 0.48, 0.06 + i * 0.187, (d - 0.16) / 2); B(g, 0.12, 0.012, 0.014, mat.steel, 0.48, 0.2 + i * 0.187, (d - 0.16) / 2 + 0.016); }
  var lp = grp(g, -0.12, h, 0.06, 0.08); RB(lp, 0.32, 0.016, 0.22, 0.012, mat.alu, 0, 0, 0); D(lp, 0.28, 0.1, keysTex(), 0, 0.0172, -0.03, { rx: -PI / 2 }); B(lp, 0.09, 0.001, 0.055, mat.grey, 0, 0.016, 0.07);
  var lid = grp(lp, 0, 0.016, -0.108); lid.rotation.x = -0.3; B(lid, 0.32, 0.215, 0.008, mat.alu, 0, 0, 0);
  var scr = P(lid, 0.296, 0.185, new T.MeshBasicMaterial({ map: tx('laptop', 256, 160, function (c) { c.fillStyle = '#10141c'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#1b2230'; c.fillRect(0, 0, 256, 12); var Q = rng(9), cols = ['#7fb4ff', '#d8d8d8', '#f2a65a', '#8fd18f'];
    for (var i = 0; i < 13; i++) { var x = 8 + ((Q() * 3) | 0) * 8; for (var k = 0; k < 3; k++) { var ww = 10 + Q() * 30; c.fillStyle = cols[(Q() * 4) | 0]; c.fillRect(x, 20 + i * 10, ww, 4); x += ww + 5; if (x > 120) break; } }
    c.strokeStyle = '#3a4456'; c.strokeRect(142, 24, 104, 84); c.strokeStyle = '#f2a65a'; c.lineWidth = 1.5; c.beginPath(); for (i = 0; i < 50; i++) { var yy = 96 - 60 * (1 - Math.exp(-i / 12)) + Q() * 6; if (i) c.lineTo(146 + i * 2, yy); else c.moveTo(146, yy); } c.stroke(); txt(c, 'free energy', 194, 120, 10, '#aab'); }) }), 0, 0.1125, 0.0045);
  for (i = 0; i < 7; i++) { var pp = B(g, 0.21, 0.004, 0.297, mat.paper, 0.2 + (R() - 0.5) * 0.02, h + i * 0.004, 0.12 + (R() - 0.5) * 0.02); pp.rotation.y = (R() - 0.5) * 0.25; if (i === 6) { var dd = D(g, 0.2, 0.287, paperTex(3, '論文 Draft v7', 'plot'), pp.position.x, h + 0.0292, pp.position.z, { rx: -PI / 2 }); dd.rotation.z = pp.rotation.y; } }
  B(g, 0.17, 0.03, 0.24, mat.navy, 0.2, h, -0.2).rotation.y = 0.2; B(g, 0.16, 0.022, 0.22, mat.red, 0.205, h + 0.03, -0.195).rotation.y = -0.1;
  var mg = grp(g, -0.45, h, 0.2); L(mg, [0, 0, 0.036, 0, 0.04, 0.005, 0.04, 0.09, 0.036, 0.09, 0.036, 0.012, 0, 0.012], mat.white); C(mg, 0.0355, 0.003, mat.amber, 0, 0.07, 0); torus(mg, 0.025, 0.006, mat.white, 0.04, 0.048, 0, PI, 0, 0, -PI / 2);
  var lm = grp(g, -0.6, h, -0.22, -0.6); C(lm, 0.08, 0.015, mat.black, 0, 0, 0); var a1 = grp(lm, 0, 0.015, 0); a1.rotation.z = -0.25; C(a1, 0.006, 0.3, mat.steelDark, 0, 0, 0); S(a1, 0.012, mat.black, 0, 0.3, 0);
  var a2 = grp(a1, 0, 0.3, 0); a2.rotation.z = -1.25; C(a2, 0.006, 0.26, mat.steelDark, 0, 0, 0); var hd = grp(a2, 0, 0.26, 0); hd.rotation.z = -1.1; C(hd, 0.025, 0.09, mat.black, 0, 0, 0, null, 0.065); S(hd, 0.022, mat.lightWarm, 0, 0.075, 0);
  var pl = grp(g, 0.63, h, -0.24); L(pl, [0, 0, 0.045, 0, 0.06, 0.09, 0.064, 0.09, 0.064, 0.102, 0, 0.102], mat.terra); C(pl, 0.056, 0.004, mat.woodDark, 0, 0.1, 0); var lv = [];
  for (i = 0; i < 12; i++) { var a = i * 2.4, tl = 0.25 + R() * 0.7, ln = 0.06 + R() * 0.05; lv.push({ p: [Math.cos(a) * ln * 0.6 * Math.sin(tl), 0.1 + ln * Math.cos(tl) * 0.9, -Math.sin(a) * ln * 0.6 * Math.sin(tl)], s: [0.011, ln, 0.03], r: [0, a, -tl] }); }
  var lm2 = inst(pl, G.sph, mat.leaf, lv); lm2.instanceMatrix.needsUpdate = true;
  var pg = grp(g, -0.32, h, -0.26); O(pg, 0.035, 0.09, mat.darkGrey, 0, 0, 0); C(pg, 0.035, 0.004, mat.darkGrey, 0, 0, 0); [mat.blue, mat.red, mat.black, mat.yellow].forEach(function (m, i) { var p = C(pg, 0.004, 0.14, m, -0.012 + i * 0.008, 0.004, (i % 2) * 0.012 - 0.006); p.rotation.z = (i - 1.5) * 0.12; p.rotation.x = (i % 2 - 0.5) * 0.2; });
  g.userData.screen = scr; g.userData.screenSize = { w: 0.296, h: 0.185 };
  return fin(g, 'deskTheory', w, h + 0.42, d); });

/* ================= 23. zebrafish rack ================= */
/* a zebrafish, nose along +x, two units long: striped flanks, forked tail, dorsal and anal fins. One shared geometry for every tank. */
function zfGeo() { var NS = 10, NA = 12, P = [], C = [], I = [], i, k, c = new T.Color(), gold = lin(0xf3e9bd), blue = lin(0x2a47a8), back = lin(0x5d6648), belly = lin(0xf6f3ea), silver = lin(0xd9dde0);
  function hh(s) { return 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + 0.9 * s)), 0.7) + 0.02; }
  function push(x, y, z, col) { P.push(x, y, z); C.push(col.r, col.g, col.b); return P.length / 3 - 1; }
  for (i = 0; i < NS; i++) { var s = i / (NS - 1), x = 1 - s * 1.55, h = hh(s), w = h * 0.55;
    for (k = 0; k < NA; k++) { var a = k / NA * Math.PI * 2, sa = Math.sin(a), q = Math.round(sa * 100);
      if (q >= 99) c.copy(back); else if (q <= -99) c.copy(belly); else if (q === 0 || Math.abs(q) === 87) c.copy(blue); else c.copy(gold);
      if (s < 0.16) c.copy(q >= 99 ? back : silver); push(x, sa * h, Math.cos(a) * w, c);
      if (i < NS - 1) { var a0 = i * NA + k, a1 = i * NA + (k + 1) % NA; I.push(a0, a0 + NA, a1, a1, a0 + NA, a1 + NA); } } }
  var tip = push(1.07, 0, 0, silver); for (k = 0; k < NA; k++) I.push(tip, k, (k + 1) % NA);
  var bt = push(-0.5, 0.07, 0, gold), bb = push(-0.5, -0.07, 0, gold), tt = push(-1, 0.3, 0, blue), tb = push(-1, -0.3, 0, blue), no = push(-0.8, 0, 0, gold); I.push(bt, tt, no, bt, no, bb, bb, no, tb);
  var d0 = push(0.02, 0.2, 0, back), d1 = push(-0.36, 0.15, 0, back), d2 = push(-0.3, 0.36, 0, gold); I.push(d0, d2, d1);
  var n0 = push(-0.05, -0.2, 0, belly), n1 = push(-0.42, -0.12, 0, belly), n2 = push(-0.36, -0.3, 0, blue); I.push(n0, n1, n2);
  var e1 = push(0.78, 0.035, 0.085, lin(0x08090a)), e2 = push(0.86, 0.02, 0.07, lin(0x08090a)), e3 = push(0.8, -0.03, 0.08, lin(0x08090a)); I.push(e1, e2, e3);
  var f1 = push(0.78, 0.035, -0.085, lin(0x08090a)), f2 = push(0.86, 0.02, -0.07, lin(0x08090a)), f3 = push(0.8, -0.03, -0.08, lin(0x08090a)); I.push(f1, f3, f2);
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
var ZFG = zfGeo(), ZFM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.1, side: T.DoubleSide });
window.LabZebrafish = { geo: ZFG, mat: ZFM };
def('fishRack', function (o) { o = o || {}; var g = new T.Group(), w = 1.2, h = 1.9, d = 0.4, R = rng(o.seed || 91), tw = 0.19, th = 0.17, td = 0.3, rows = [0.5, 0.83, 1.16, 1.49];
  var tanks = [], waters = [], lids = [], tags = [], drops = [], fish = [], nf = 4, i, j, k;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { B(g, 0.03, h - 0.02, 0.03, mat.steel, s[0] * (w / 2 - 0.015), 0.02, s[1] * (d / 2 - 0.015)); C(g, 0.022, 0.02, mat.rubber, s[0] * (w / 2 - 0.015), 0, s[1] * (d / 2 - 0.015)); });
  B(g, w, 0.02, d, mat.steel, 0, h - 0.02, 0); B(g, w - 0.06, 0.012, 0.03, mat.lightWarm, 0, h - 0.035, 0.1); B(g, w - 0.03, 0.015, d - 0.03, mat.steel, 0, 0.04, 0);
  rows.forEach(function (y, r) { B(g, w - 0.03, 0.012, d - 0.03, mat.paleGrey, 0, y - 0.012, 0); B(g, w - 0.03, 0.03, 0.012, mat.steel, 0, y - 0.03, d / 2 - 0.01);
    C(g, 0.012, w - 0.08, mat.grey, 0, y + th + 0.07, -(d / 2 - 0.06), 'x'); B(g, w - 0.08, 0.035, 0.04, mat.paleGrey, 0, y, -(d / 2 - 0.035));
    for (i = 0; i < 5; i++) { var x = -0.44 + i * 0.22, z = 0.015; tanks.push({ p: [x, y + th / 2, z], s: [tw, th, td] }); waters.push({ p: [x, y + th * 0.42, z], s: [tw - 0.008, th * 0.8, td - 0.008] }); lids.push({ p: [x, y + th + 0.005, z], s: [tw + 0.006, 0.01, td + 0.006] });
      tags.push({ p: [x - 0.04, y + th * 0.6, z + td / 2 + 0.0015], s: [0.06, 0.03, 0.001], c: R() < 0.25 ? 0xf2e6a0 : 0xf6f5ee }); drops.push({ p: [x, y + th + 0.04, -(d / 2 - 0.07)], s: [0.003, 0.06, 0.003] });
      for (k = 0; k < nf; k++) fish.push({ cx: x, cy: y + 0.025 + R() * (th * 0.62), cz: z, ax: 0.03 + R() * 0.04, az: 0.03 + R() * 0.08, w: 0.5 + R() * 0.9, ph: R() * 6.28, ph2: R() * 6.28, sc: 0.8 + R() * 0.5 }); } });
  C(g, 0.014, 1.5, mat.grey, w / 2 - 0.05, 0.28, -(d / 2 - 0.06));
  var fm = new T.InstancedMesh(ZFG, ZFM, fish.length); fm.frustumCulled = false; g.add(fm);
  function swim(t) { for (var i = 0; i < fish.length; i++) { var f = fish[i], a = f.w * t + f.ph, b = f.w * 0.63 * t + f.ph2; _d.position.set(f.cx + Math.sin(a) * f.ax, f.cy + Math.sin(b * 0.5) * 0.012, f.cz + Math.sin(b) * f.az);
    _d.rotation.set(0, Math.atan2(-Math.cos(b) * f.az * 0.63, Math.cos(a) * f.ax) + Math.sin(t * 9 + f.ph) * 0.2, 0); _d.scale.set(0.021 * f.sc, 0.021 * f.sc, 0.021 * f.sc); _d.updateMatrix(); fm.setMatrixAt(i, _d.matrix); } fm.instanceMatrix.needsUpdate = true; }
  swim(0); inst(g, G.box, mat.tankWater, waters); inst(g, G.box, mat.poly, tanks); inst(g, G.box, mat.paleBlue, lids); inst(g, G.box, mat.instM, tags); inst(g, G.cyl, mat.plasticW, drops);
  B(g, 0.9, 0.26, 0.33, mat.grey, -0.1, 0.06, 0); P(g, 0.86, 0.29, mat.water, -0.1, 0.3, 0, -PI / 2); B(g, 0.9, 0.012, 0.335, mat.midGrey, -0.1, 0.32, 0).scale.z = 0.02; C(g, 0.06, 0.34, mat.white, 0.47, 0.06, 0.02); C(g, 0.063, 0.03, mat.blue, 0.47, 0.4, 0.02);
  B(g, 0.1, 0.1, 0.14, mat.blackMetal, 0.46, 0.06, -0.11); C(g, 0.02, 0.5, mat.uv, -0.1, 0.4, -0.13, 'x');
  RB(g, 0.34, 0.15, 0.05, 0.01, mat.ivory, -0.38, 1.705, d / 2 - 0.02);
  D(g, 0.3, 0.12, tx('fishPanel', 320, 128, function (c) { c.fillStyle = '#eeeadb'; c.fillRect(0, 0, 320, 128); txt(c, 'ゼブラフィッシュ飼育システム', 160, 16, 15, '#2d4f86', 'center', true); c.fillStyle = '#07120c'; c.fillRect(14, 32, 292, 62);
    seg7(c, '28.5', 62, 58, 26, '#5dff8a'); seg7(c, '7.2', 160, 58, 26, '#ffb52e'); seg7(c, '520', 256, 58, 26, '#55b4ff'); txt(c, '℃', 62, 82, 11, '#ccc'); txt(c, 'pH', 160, 82, 11, '#ccc'); txt(c, 'µS/cm', 256, 82, 11, '#ccc'); txt(c, 'ZEBRAFISH HOUSING', 160, 112, 11, '#555'); }), -0.38, 1.78, d / 2 + 0.0062, { basic: true });
  g.userData.step = swim; return fin(g, 'fishRack', w, h, d); });

/* ================= 24. two-photon rig ================= */
function curtain(p, w, h, waves, amp, x, y, z, ry) { var geo = new T.PlaneGeometry(w, h, Math.max(8, waves * 6), 1), a = geo.attributes.position; for (var i = 0; i < a.count; i++) a.setZ(i, Math.sin((a.getX(i) / w + 0.5) * waves * PI * 2) * amp); geo.computeVertexNormals();
  var m = new T.Mesh(geo, mat.fabricBlack); m.rotation.y = ry || 0; return add(p, m, x, y, z); }
def('twoPhoton', function (o) { var g = new T.Group(), w = 1.5, d = 1.0, th = 0.8, H = 0.88; tableOn(g, w, d, th); var t = grp(g, 0, th + 0.001, 0), mx = 0.45, oz = -0.02;
  RB(t, 0.62, 0.17, 0.3, 0.01, mat.blackMetal, -0.38, 0, -0.3); D(t, 0.17, 0.06, lab('レーザー放射 注意|LASER RADIATION', { w: 288, h: 100, bg: '#f2d21f', fg: '#111', border: '#111' }), -0.5, 0.09, -0.1488);
  D(t, 0.2, 0.035, lab('チタンサファイアレーザー  920 nm', { w: 384, h: 64, bg: '#2a2b2e', fg: '#e8e8e8', size: 22 }), -0.25, 0.12, -0.1488); var em = led(t, 0.006, -0.25, 0.06, -0.15, mat.ledRed); B(t, 0.1, 0.02, 0.012, mat.steelDark, -0.25, 0.03, -0.152);
  cable(t, [[-0.69, 0.06, -0.3], [-0.73, 0.05, -0.3], [-0.76, -0.1, -0.32], [-0.76, -0.5, -0.3]], 0.012, mat.rubber); cable(t, [[-0.69, 0.1, -0.36], [-0.74, 0.09, -0.36], [-0.77, -0.1, -0.38], [-0.77, -0.5, -0.36]], 0.012, mat.blue);
  C(t, 0.014, 0.23, mat.blackMetal, 0.045, 0.085, -0.3, 'x'); B(t, 0.06, 0.07, 0.07, mat.alu, 0.03, 0.05, -0.3); C(t, 0.012, 0.05, mat.steel, 0.03, 0, -0.3);
  C(t, 0.012, 0.66, mat.steel, 0.16, 0, -0.35); B(t, 0.06, 0.012, 0.1, mat.blackMetal, 0.16, 0, -0.33); B(t, 0.055, 0.055, 0.055, mat.blackMetal, 0.16, 0.058, -0.3); B(t, 0.055, 0.055, 0.055, mat.blackMetal, 0.16, 0.568, -0.3);
  C(t, 0.012, 0.46, mat.blackMetal, 0.16, 0.11, -0.3); C(t, 0.012, 0.18, mat.blackMetal, 0.275, 0.595, -0.3, 'x'); knob(t, 0.008, 0.01, 0.16, 0.085, -0.2725, mat.chrome); knob(t, 0.008, 0.01, 0.16, 0.595, -0.2725, mat.chrome);
  B(t, 0.3, 0.02, 0.3, mat.blackMetal, mx, 0, -0.3); B(t, 0.09, 0.78, 0.09, mat.alu, mx, 0.02, -0.38); B(t, 0.03, 0.74, 0.004, mat.steelDark, mx, 0.04, -0.334);
  RB(t, 0.2, 0.2, 0.36, 0.012, mat.blackMetal, mx, 0.5, -0.155); D(t, 0.15, 0.04, lab('二光子顕微鏡|TWO-PHOTON MICROSCOPE', { w: 320, h: 80, bg: '#2a2b2e', fg: '#e8e8e8' }), mx, 0.64, 0.0262);
  C(t, 0.03, 0.1, mat.blackMetal, mx, 0.7, oz); B(t, 0.055, 0.05, 0.065, mat.navy, mx, 0.8, oz); C(t, 0.036, 0.03, mat.darkGrey, mx, 0.47, oz);
  C(t, 0.009, 0.085, mat.chrome, mx, 0.385, oz, null, 0.018); C(t, 0.0185, 0.012, mat.blue, mx, 0.445, oz);
  [0.52, 0.61].forEach(function (y, i) { B(t, 0.075, 0.07, 0.13, mat.darkGrey, mx + 0.1375, y, -0.2); led(t, 0.004, mx + 0.155, y + 0.05, -0.134, mat.ledGreen); D(t, 0.04, 0.02, lab('PMT ' + (i + 1), { w: 128, h: 64, bg: '#ddd', size: 34 }), mx + 0.13, y + 0.025, -0.1338);
    cable(t, [[mx + 0.14, y + 0.035, -0.265], [mx + 0.15, y + 0.03, -0.33], [mx + 0.17, 0.2, -0.42], [mx + 0.2, 0.01, -0.44], [mx + 0.26, 0.005, -0.47]], 0.004, mat.orange); });
  B(t, 0.16, 0.03, 0.16, mat.alu, mx, 0, oz); B(t, 0.14, 0.04, 0.14, mat.blackMetal, mx, 0.03, oz); C(t, 0.008, 0.06, mat.chrome, mx + 0.1, 0.05, oz, 'x'); C(t, 0.008, 0.06, mat.chrome, mx, 0.05, oz - 0.1, 'z');
  C(t, 0.014, 0.26, mat.steel, mx, 0.07, oz); B(t, 0.12, 0.01, 0.1, mat.alu, mx, 0.33, oz); C(t, 0.019, 0.016, mat.water, mx, 0.341, oz); C(t, 0.021, 0.022, mat.glassClear, mx, 0.34, oz); S(t, 0.004, mat.black, mx, 0.352, oz, 1.6, 0.5, 0.5);
  B(t, 0.03, 0.004, 0.008, mat.steel, mx - 0.03, 0.362, oz); B(t, 0.03, 0.004, 0.008, mat.steel, mx + 0.03, 0.362, oz); C(t, 0.005, 0.03, mat.steel, mx - 0.045, 0.34, oz); C(t, 0.005, 0.03, mat.steel, mx + 0.045, 0.34, oz);
  var sw = 0.16, sh = 0.09, sz = oz + 0.085, gt = ctex(64, 16, function (c) { for (var i = 0; i < 64; i++) { var v = Math.round(127 + 120 * Math.sin(i / 64 * PI * 2)); c.fillStyle = 'rgb(' + v + ',' + Math.round(v * 0.12) + ',' + Math.round(v * 0.1) + ')'; c.fillRect(i, 0, 1, 16); } });
  gt.wrapS = T.RepeatWrapping; gt.repeat.x = 5;
  B(t, sw + 0.012, sh + 0.012, 0.003, mat.black, mx, 0.35 - sh / 2 - 0.006, sz - 0.003); var scr = P(t, sw, sh, new T.MeshBasicMaterial({ map: gt, side: T.DoubleSide }), mx, 0.35, sz + 0.0006);
  C(t, 0.005, 0.3, mat.steel, mx - 0.09, 0, sz); C(t, 0.005, 0.3, mat.steel, mx + 0.09, 0, sz); C(t, 0.012, 0.01, mat.steelDark, mx - 0.09, 0, sz); C(t, 0.012, 0.01, mat.steelDark, mx + 0.09, 0, sz);
  C(t, 0.012, 0.3, mat.steel, mx, 0, 0.36); RB(t, 0.1, 0.05, 0.12, 0.01, mat.white, mx, 0.3, 0.36); C(t, 0.018, 0.03, mat.black, mx, 0.325, 0.29, 'z'); led(t, 0.003, mx + 0.035, 0.34, 0.3, mat.ledBlue).rotation.y = PI;
  RB(t, 0.2, 0.07, 0.15, 0.01, mat.paleGrey, -0.45, 0, 0.3); knob(t, 0.014, 0.014, -0.5, 0.035, 0.375); knob(t, 0.014, 0.014, -0.45, 0.035, 0.375); led(t, 0.004, -0.39, 0.045, 0.375, mat.ledGreen); C(t, 0.006, 0.05, mat.black, -0.45, 0.07, 0.3); S(t, 0.012, mat.black, -0.45, 0.125, 0.3);
  cable(t, [[-0.45, 0.03, 0.225], [-0.3, 0.004, 0.1], [0.1, 0.004, 0.05], [mx - 0.08, 0.02, oz]], 0.004);
  var px = w / 2 - 0.02, pz = d / 2 - 0.02; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { C(t, 0.012, H, mat.blackMetal, s[0] * px, 0, s[1] * pz); });
  [-1, 1].forEach(function (s) { C(t, 0.01, 2 * px, mat.blackMetal, 0, H - 0.01, s * pz, 'x'); C(t, 0.01, 2 * pz, mat.blackMetal, s * px, H - 0.01, 0, 'z'); });
  curtain(t, 2 * px - 0.04, H - 0.03, 16, 0.012, 0, (H - 0.03) / 2 + 0.005, -pz + 0.02); curtain(t, 2 * pz - 0.04, H - 0.03, 11, 0.012, -px + 0.02, (H - 0.03) / 2 + 0.005, 0, PI / 2);
  curtain(t, 0.2, H - 0.03, 9, 0.016, px - 0.02, (H - 0.03) / 2 + 0.005, -pz + 0.13, PI / 2); curtain(t, 0.2, H - 0.03, 9, 0.016, -px + 0.13, (H - 0.03) / 2 + 0.005, pz - 0.02);
  g.userData.screen = scr; g.userData.screenSize = { w: sw, h: sh };
  g.userData.step = function (tt) { if (scr.material.map === gt) gt.offset.x = (tt * 0.4) % 1; em.material = (tt % 2) < 1.6 ? mat.ledRed : mat.ledOff; };
  return fin(g, 'twoPhoton', w, th + H + 0.01, d); });

/* ================= 25. tea corner ================= */
def('kettleCorner', function (o) { var g = new T.Group(), w = 0.45, d = 0.35, ty = 0.735;
  casters(g, w - 0.04, d - 0.04, 0.025); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { C(g, 0.009, 0.7, mat.chrome, s[0] * (w / 2 - 0.02), 0.05, s[1] * (d / 2 - 0.02)); });
  [0.2, 0.72].forEach(function (y) { B(g, w, 0.015, d, mat.laminate, 0, y, 0); }); C(g, 0.007, d - 0.04, mat.chrome, -(w / 2 - 0.02), 0.79, 0, 'z'); C(g, 0.007, d - 0.04, mat.chrome, w / 2 - 0.02, 0.79, 0, 'z'); C(g, 0.007, w - 0.04, mat.chrome, 0, 0.79, -(d / 2 - 0.02), 'x');
  var k = grp(g, -0.09, ty, -0.02); RB(k, 0.205, 0.02, 0.225, 0.07, mat.darkGrey, 0, 0, 0); RB(k, 0.2, 0.22, 0.22, 0.07, mat.white, 0, 0.02, 0); RB(k, 0.19, 0.035, 0.21, 0.07, mat.paleGrey, 0, 0.24, 0);
  B(k, 0.06, 0.035, 0.05, mat.white, 0, 0.195, 0.11); B(k, 0.035, 0.012, 0.04, mat.red, 0, 0.275, 0.06); torus(k, 0.085, 0.007, mat.black, 0, 0.255, -0.02, PI);
  D(k, 0.09, 0.07, tx('potPanel', 128, 100, function (c) { c.fillStyle = '#e4e4de'; c.fillRect(0, 0, 128, 100); c.fillStyle = '#07120c'; c.fillRect(14, 10, 100, 36); seg7(c, '98', 52, 29, 26, '#ffb52e'); txt(c, '℃', 92, 24, 12, '#ffb52e'); txt(c, '保温', 34, 64, 13, '#333', 'center', true); txt(c, '給湯', 92, 64, 13, '#333', 'center', true); c.fillStyle = '#c4372f'; c.beginPath(); c.arc(92, 84, 8, 0, 7); c.fill(); c.fillStyle = '#888'; c.beginPath(); c.arc(34, 84, 8, 0, 7); c.fill(); }), 0, 0.12, 0.1112);
  B(k, 0.012, 0.12, 0.002, mat.paleBlue, 0.07, 0.07, 0.097);
  [[0.1, 0.09, mat.white], [0.17, 0.0, mat.paleBlue]].forEach(function (c) { L(g, [0, 0, 0.026, 0, 0.034, 0.07, 0.031, 0.07, 0.025, 0.008, 0, 0.008], c[2], c[0], ty, c[1], 16); C(g, 0.0295, 0.003, mat.tea, c[0], ty + 0.052, c[1], null, null, 16); });
  C(g, 0.04, 0.1, mat.darkGreen, 0.13, ty, -0.11); C(g, 0.041, 0.02, mat.gold, 0.13, ty + 0.1, -0.11); var lm = O(g, 0.0405, 0.06, new T.MeshStandardMaterial({ map: wrapLab('緑茶|GREEN TEA', { body: '#2f5e44', band: '#b89a3a' }), roughness: 0.7 }), 0.13, ty + 0.02, -0.11); lm.rotation.y = PI;
  bottle(g, -0.13, 0.215, 0.02, { r: 0.04, h: 0.15, body: mat.amber, cap: mat.red }); B(g, 0.15, 0.075, 0.09, mat.yellow, 0.05, 0.215, 0.03); D(g, 0.14, 0.06, lab('紅茶 TEA BAGS', { w: 224, h: 96, bg: '#f5ecd0', fg: '#7a3b1e', size: 26 }), 0.05, 0.2525, 0.0762);
  C(g, 0.03, 0.15, mat.white, 0.16, 0.215, -0.08, null, 0.04); C(g, 0.041, 0.004, mat.paleGrey, 0.16, 0.365, -0.08);
  return fin(g, 'kettleCorner', w, 1.03, d); });

/* ================= 26. wall furniture & safety ================= */
def('noticeBoard', function (o) { o = o || {}; var g = new T.Group(), w = o.w || 1.2, h = o.h || 0.9, R = rng(o.seed || 101), pins = [], pc = [0xc4372f, 0x2b62b8, 0xe6bd3a, 0x3c8c56, 0xf3f3ef];
  B(g, w + 0.04, h + 0.04, 0.02, mat.wood, 0, -h / 2 - 0.02, 0.01);
  D(g, w, h, tx('cork', 256, 192, function (c) { c.fillStyle = '#b98d5e'; c.fillRect(0, 0, 256, 192); noise(c, 256, 192, 9000, ['#a87c4e', '#c79a6a', '#9c7143', '#d0a676', '#b98d5e'], 1.6, 5); }), 0, 0, 0.0212); TX.cork.wrapS = TX.cork.wrapT = T.RepeatWrapping; TX.cork.repeat.set(2, 2);
  var pw = 0.297, ph = 0.42, px = -w / 2 + 0.06 + pw / 2, scr = P(g, pw, ph, new T.MeshBasicMaterial({ map: tx('poster', 256, 362, function (c) { c.fillStyle = '#f3f2ea'; c.fillRect(0, 0, 256, 362); c.fillStyle = '#2d4f86'; c.fillRect(0, 0, 256, 54); txt(c, 'お知らせ  NOTICE', 128, 28, 24, '#fff', 'center', true);
    txt(c, '研究室セミナー', 128, 90, 24, '#222', 'center', true); txt(c, '毎週金曜 15:00', 128, 124, 18, '#444'); c.strokeStyle = '#99a'; for (var i = 0; i < 9; i++) { c.beginPath(); c.moveTo(28, 160 + i * 20); c.lineTo(228 - (i % 3) * 30, 160 + i * 20); c.stroke(); } }) }), px, 0, 0.0232);
  pins.push({ p: [px - pw / 2 + 0.02, ph / 2 - 0.02, 0.026], c: pc[0] }, { p: [px + pw / 2 - 0.02, ph / 2 - 0.02, 0.026], c: pc[0] });
  var items = [['実験室使用ルール', 'lines'], ['当番表', 'table'], ['', 'plot'], ['ゴミの分別', 'lines'], ['', 'memo'], ['緊急連絡先', 'lines'], ['', 'memo'], ['', 'memo']], x0 = px + pw / 2 + 0.05, n = Math.max(1, Math.floor((w / 2 - 0.03 - x0) / 0.2)), k = 0;
  for (var r = 0; r < 2; r++) for (var i = 0; i < n; i++, k++) { var it = items[k % items.length], memo = it[1] === 'memo', aw = memo ? 0.09 : 0.16, ah = memo ? 0.09 : 0.226, cx = x0 + (i + 0.5) * ((w / 2 - 0.03 - x0) / n) + (R() - 0.5) * 0.02, cy = (r ? -1 : 1) * Math.min(0.21, h / 4) + (R() - 0.5) * 0.04;
    D(g, aw, ah, paperTex(k + 10, it[0], it[1]), cx, cy, 0.0222 + k * 0.0002, { rz: (R() - 0.5) * 0.14 }); pins.push({ p: [cx, cy + ah / 2 - 0.012, 0.026], c: pc[(R() * 5) | 0] }); }
  pins.forEach(function (p) { p.s = [0.006, 0.006, 0.006]; }); inst(g, G.sph, mat.instW, pins);
  g.userData.screen = scr; g.userData.screenSize = { w: pw, h: ph };
  return fin(g, 'noticeBoard', w + 0.04, h + 0.04, 0.03); });

G.circ = new T.CircleGeometry(1, 40);
def('wallClock', function (o) { var g = new T.Group(), r = 0.15;
  C(g, r, 0.035, mat.black, 0, 0, 0.0175, 'z', null, 40);
  var ft = tx('clock', 256, 256, function (c) { c.fillStyle = '#f7f6f0'; c.fillRect(0, 0, 256, 256); for (var i = 0; i < 60; i++) { var a = i * PI / 30, l = i % 5 ? 6 : 14; c.strokeStyle = '#222'; c.lineWidth = i % 5 ? 1.5 : 4; c.beginPath(); c.moveTo(128 + Math.sin(a) * 120, 128 - Math.cos(a) * 120); c.lineTo(128 + Math.sin(a) * (120 - l), 128 - Math.cos(a) * (120 - l)); c.stroke(); }
    for (i = 1; i <= 12; i++) txt(c, String(i), 128 + Math.sin(i * PI / 6) * 90, 128 - Math.cos(i * PI / 6) * 90, 26, '#222', 'center', true); });
  var f = new T.Mesh(G.circ, new T.MeshStandardMaterial({ map: ft, roughness: 0.7 })); f.scale.setScalar(r * 0.92); add(g, f, 0, 0, 0.0362);
  var hh = grp(g, 0, 0, 0.038), mm = grp(g, 0, 0, 0.0395), ss = grp(g, 0, 0, 0.041); B(hh, 0.011, 0.075, 0.0015, mat.black, 0, -0.01, 0); B(mm, 0.007, 0.115, 0.0015, mat.black, 0, -0.012, 0); B(ss, 0.0025, 0.13, 0.001, mat.red, 0, -0.025, 0); C(g, 0.008, 0.006, mat.black, 0, 0, 0.041, 'z');
  g.userData.step = function () { var n = new Date(), s = n.getSeconds(), m = n.getMinutes() + s / 60, hr = (n.getHours() % 12) + m / 60; hh.rotation.z = -hr * PI / 6; mm.rotation.z = -m * PI / 30; ss.rotation.z = -s * PI / 30; };
  g.userData.step(); return fin(g, 'wallClock', 2 * r, 2 * r, 0.045); });

def('fireExtinguisher', function (o) { var g = new T.Group();
  RB(g, 0.2, 0.03, 0.2, 0.02, mat.red, 0, 0, 0); L(g, [0, 0, 0.065, 0, 0.07, 0.01, 0.07, 0.36, 0.05, 0.42, 0.02, 0.44, 0.02, 0.46], mat.red, 0, 0.03, 0, 20);
  var lm = O(g, 0.0704, 0.16, new T.MeshStandardMaterial({ map: wrapLab('消火器|ABC 粉末 10型', { body: '#c4372f', band: '#c4372f' }), roughness: 0.6 }), 0, 0.17, 0); lm.rotation.y = PI;
  C(g, 0.02, 0.035, mat.steel, 0, 0.49, 0); B(g, 0.022, 0.012, 0.11, mat.black, 0, 0.525, 0.02); var lv = B(g, 0.022, 0.01, 0.12, mat.black, 0, 0.552, 0.02); lv.rotation.x = -0.2; C(g, 0.012, 0.008, mat.yellow, 0.022, 0.508, 0, 'x');
  cable(g, [[-0.02, 0.505, 0], [-0.07, 0.5, 0.01], [-0.085, 0.4, 0.02], [-0.082, 0.2, 0.02]], 0.008, mat.rubber); C(g, 0.012, 0.06, mat.black, -0.082, 0.14, 0.02, null, 0.008);
  C(g, 0.008, 1.22, mat.steel, 0, 0.03, -0.085); B(g, 0.1, 0.3, 0.008, mat.red, 0, 0.95, -0.085);
  D(g, 0.09, 0.29, tx('feSign', 64, 200, function (c) { c.fillStyle = '#c4372f'; c.fillRect(0, 0, 64, 200); ['消', '火', '器'].forEach(function (s, i) { txt(c, s, 32, 40 + i * 60, 46, '#fff', 'center', true); }); }), 0, 1.1, -0.0798);
  return fin(g, 'fireExtinguisher', 0.2, 1.25, 0.2); });

def('exitSign', function (o) { var g = new T.Group(), w = 0.44, h = 0.16;
  B(g, w, h, 0.05, mat.white, 0, -h / 2, 0.025); B(g, 0.12, 0.02, 0.04, mat.paleGrey, 0, h / 2, 0.02);
  var s = P(g, w - 0.02, h - 0.02, new T.MeshBasicMaterial({ map: tx('exit', 420, 140, function (c) { c.fillStyle = '#1c9a55'; c.fillRect(0, 0, 420, 140); c.fillStyle = '#fff'; c.fillRect(22, 14, 92, 112); c.strokeStyle = '#1c9a55'; c.fillStyle = '#1c9a55'; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.arc(74, 38, 10, 0, 7); c.fill(); c.lineWidth = 10; c.beginPath(); c.moveTo(70, 54); c.lineTo(58, 84); c.moveTo(70, 56); c.lineTo(90, 66); c.lineTo(100, 58); c.moveTo(68, 58); c.lineTo(48, 62); c.lineTo(42, 76); c.moveTo(58, 84); c.lineTo(74, 98); c.lineTo(70, 118); c.moveTo(58, 84); c.lineTo(46, 100); c.lineTo(30, 104); c.stroke();
    txt(c, '非常口', 262, 62, 74, '#fff', 'center', true); txt(c, 'EXIT', 262, 116, 24, '#fff', 'center', true); }) }), 0, 0, 0.0512);
  g.userData.screen = s; g.userData.screenSize = { w: w - 0.02, h: h - 0.02 };
  return fin(g, 'exitSign', w, h + 0.02, 0.052); });

def('eyewash', function (o) { var g = new T.Group();
  C(g, 0.1, 0.012, mat.steel, 0, 0, 0); C(g, 0.022, 0.9, mat.steel, 0, 0.012, 0); C(g, 0.03, 0.05, mat.steelDark, 0, 0.84, 0);
  L(g, [0, 0, 0.03, 0, 0.13, 0.07, 0.14, 0.075, 0.14, 0.085, 0.125, 0.08, 0.03, 0.012, 0, 0.012], new T.MeshStandardMaterial({ color: lin(0x3c8c56), roughness: 0.5, side: T.DoubleSide }), 0, 0.9, 0, 28);
  C(g, 0.009, 0.11, mat.steelDark, 0, 0.94, 0, 'x'); [-1, 1].forEach(function (s) { C(g, 0.009, 0.05, mat.steelDark, s * 0.05, 0.94, 0); C(g, 0.016, 0.014, mat.yellow, s * 0.05, 0.988, 0); });
  C(g, 0.008, 0.2, mat.steel, 0.11, 0.87, 0.02, 'x'); B(g, 0.1, 0.13, 0.008, mat.yellow, 0.21, 0.82, 0.06); B(g, 0.012, 0.02, 0.06, mat.steel, 0.2, 0.86, 0.03);
  C(g, 0.008, 0.6, mat.steel, 0, 0.9, -0.041); B(g, 0.22, 0.15, 0.006, mat.green, 0, 1.4, -0.03);
  D(g, 0.21, 0.14, lab('洗眼器|EYE WASH', { w: 288, h: 192, bg: '#2f8a4e', fg: '#fff', border: '#fff', size: 62 }), 0, 1.475, -0.0258);
  return fin(g, 'eyewash', 0.32, 1.55, 0.3); });

LP.rng = rng;
window.LabProps = LP;
})();
