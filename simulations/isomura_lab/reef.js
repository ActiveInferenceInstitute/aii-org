/* reef.js — a living marine reef aquarium for three.js r128 (global THREE).
   window.LabReef.create(opts) -> reef   (see bottom of file for the API)
   Tank-local coordinates: x along the glass (-L/2..L/2), y up from the tank
   bottom (0..H = water surface), z front-to-back (+z = viewing glass).
   The behaviour is an illustrative agent simulation, not a model of fish
   cognition: the wrasse's mirror phases are scripted on a timer to show the
   phases reported in the mirror-test literature. */
(function () {
  'use strict';

  // ───────────────────────── small helpers ─────────────────────────
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function ih(i, j, k) {
    var n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function sm(e0, e1, x) {
    var t = (x - e0) / (e1 - e0);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }
  function vn(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    var fx = x - xi, fy = y - yi, fz = z - zi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    var a = ih(xi, yi, zi), b = ih(xi + 1, yi, zi), c = ih(xi, yi + 1, zi), d = ih(xi + 1, yi + 1, zi);
    var e = ih(xi, yi, zi + 1), f = ih(xi + 1, yi, zi + 1), g = ih(xi, yi + 1, zi + 1), h = ih(xi + 1, yi + 1, zi + 1);
    var l0 = a + (b - a) * fx, l1 = c + (d - c) * fx, l2 = e + (f - e) * fx, l3 = g + (h - g) * fx;
    var m0 = l0 + (l1 - l0) * fy, m1 = l2 + (l3 - l2) * fy;
    return m0 + (m1 - m0) * fz;
  }
  function fbm(x, y, z) {
    return (vn(x, y, z) * 0.57 + vn(x * 2.03 + 11.1, y * 2.03 + 3.7, z * 2.03 + 7.3) * 0.29 +
      vn(x * 4.1 + 5.2, y * 4.1 + 9.4, z * 4.1 + 1.9) * 0.14) * 2 - 1;
  }
  function s2l(c) {
    c = c < 0 ? 0 : c > 1 ? 1 : c;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // Geometry accumulator. Colours are given in sRGB and stored linear.
  function Builder() { this.p = []; this.c = []; this.i = []; this.a = []; this.n = 0; }
  Builder.prototype.v = function (x, y, z, r, g, b, a0, a1) {
    this.p.push(x, y, z); this.c.push(s2l(r), s2l(g), s2l(b)); this.a.push(a0 || 0, a1 || 0);
    return this.n++;
  };
  Builder.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  Builder.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };
  Builder.prototype.geom = function (THREE, kind) {
    var g = new THREE.BufferGeometry(), k;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (kind === 'mask') {
      var uv = new Float32Array(this.n * 2), m = new Float32Array(this.n);
      for (k = 0; k < this.n; k++) {
        var x = this.p[k * 3], y = this.p[k * 3 + 1], z = this.p[k * 3 + 2];
        uv[k * 2] = (x + y * 0.4) / 0.6; uv[k * 2 + 1] = (z + y * 0.4) / 0.6;
        m[k] = this.a[k * 2];
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('aMask', new THREE.BufferAttribute(m, 1));
    } else if (kind === 'sway') {
      g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.a, 2));
    }
    g.setIndex(this.i);
    return g;
  };

  // Tapered tube from a to b; c0/c1 are [r,g,b]; w0/w1 go to the builder's extra channel.
  function tube(B, ax, ay, az, bx, by, bz, r0, r1, sides, c0, c1, w0, w1, ph, cap) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    dx /= l; dy /= l; dz /= l;
    var ux, uy, uz;
    if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; uz = 0; } else { ux = 0; uy = 1; uz = 0; }
    var dot = ux * dx + uy * dy + uz * dz; ux -= dx * dot; uy -= dy * dot; uz -= dz * dot;
    l = Math.sqrt(ux * ux + uy * uy + uz * uz); ux /= l; uy /= l; uz /= l;
    var wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux;
    var s0 = B.n, r, k;
    for (r = 0; r < 2; r++) {
      for (k = 0; k < sides; k++) {
        var ang = k / sides * 6.2832, cs = Math.cos(ang), sn = Math.sin(ang);
        var nx = ux * cs + wx * sn, ny = uy * cs + wy * sn, nz = uz * cs + wz * sn;
        var rad = r ? r1 : r0, col = r ? c1 : c0, sh = 0.76 + 0.24 * ny + 0.06 * nz;
        B.v((r ? bx : ax) + nx * rad, (r ? by : ay) + ny * rad, (r ? bz : az) + nz * rad,
          col[0] * sh, col[1] * sh, col[2] * sh, r ? w1 : w0, ph);
      }
    }
    for (k = 0; k < sides; k++) B.quad(s0 + k, s0 + (k + 1) % sides, s0 + sides + (k + 1) % sides, s0 + sides + k);
    if (cap) {
      var tip = B.v(bx + dx * r1 * 0.9, by + dy * r1 * 0.9, bz + dz * r1 * 0.9, c1[0], c1[1], c1[2], w1, ph);
      for (k = 0; k < sides; k++) B.tri(s0 + sides + k, s0 + sides + (k + 1) % sides, tip);
    }
  }

  // Tileable Worley-style caustic field (bright net on black).
  function causticField(rnd, S) {
    var data = new Float32Array(S * S);
    function layer(n, gain, width) {
      var px = [], py = [], k, x, y, sc = Math.sqrt(n);
      for (k = 0; k < n; k++) { px.push(rnd()); py.push(rnd()); }
      for (y = 0; y < S; y++) {
        for (x = 0; x < S; x++) {
          var u = (x + 0.5) / S + 0.018 * Math.sin(6.2832 * y / S * 2);
          var v = (y + 0.5) / S + 0.018 * Math.sin(6.2832 * x / S * 3);
          var f1 = 9, f2 = 9;
          for (k = 0; k < n; k++) {
            var dx = u - px[k], dy = v - py[k];
            dx -= Math.round(dx); dy -= Math.round(dy);
            var d = dx * dx + dy * dy;
            if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
          }
          var e = (Math.sqrt(f2) - Math.sqrt(f1)) * sc;
          var val = Math.max(0, 1 - e * width);
          data[y * S + x] += val * val * val * gain;
        }
      }
    }
    layer(16, 0.8, 1.7);
    layer(46, 0.38, 1.9);
    return data;
  }

  // ───────────────────────── create ─────────────────────────
  function create(opts) {
    var THREE = window.THREE;
    opts = opts || {};
    var L = opts.L || 3.2, H = opts.H || 0.9, D = opts.D || 0.8;
    var base = opts.base != null ? opts.base : 0.85, seed = opts.seed != null ? opts.seed : 7;
    var rnd = mulberry(seed * 7919 + 13);
    var XM = L / 2, ZM = D / 2;
    var kx = L / 3.2, ky = H / 0.9, kz = D / 0.8, ks = Math.min(kx, ky, kz);
    var TAU = 6.283185307;

    var group = new THREE.Group(); group.name = 'LabReef';
    var tank = new THREE.Group(); tank.position.y = base; group.add(tank);
    function lin(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }

    // ── terrain functions ──
    function sandY(x, z) {
      return 0.045 + 0.03 * sm(ZM * 0.6, -ZM, z) + 0.014 * fbm(x * 1.7 + seed, 3.3, z * 1.7) +
        0.0032 * Math.sin(x * 42 + 4 * vn(x * 3, 1.5, z * 3) + z * 9);
    }
    var LUMPS = [
      [0.10, 0.12, -0.06, 0.14, 0.21, 0.14],   // 0 arch pillar A
      [0.68, 0.11, -0.08, 0.15, 0.20, 0.14],   // 1 arch pillar B (cleaning station)
      [0.39, 0.37, -0.07, 0.40, 0.085, 0.13],  // 2 arch span
      [-1.05, 0.13, -0.14, 0.30, 0.22, 0.19],  // 3 left main
      [-0.78, 0.06, 0.02, 0.17, 0.11, 0.14],   // 4 left low (anemone)
      [-1.15, 0.34, -0.18, 0.16, 0.12, 0.12],  // 5 left top
      [1.12, 0.12, -0.14, 0.27, 0.21, 0.18],   // 6 right main
      [1.30, 0.30, -0.20, 0.15, 0.16, 0.11],   // 7 right top
      [0.95, 0.05, 0.06, 0.14, 0.09, 0.11],    // 8 right low (shrimp)
      [-0.38, 0.04, -0.16, 0.16, 0.08, 0.12]   // 9 rubble under the staghorn
    ];
    var k, i, j;
    for (k = 0; k < LUMPS.length; k++) {
      var lu = LUMPS[k];
      lu[0] *= kx; lu[1] *= ky; lu[2] *= kz; lu[3] *= ks; lu[4] *= ks; lu[5] *= ks;
    }
    function rockR(q, dx, dy, dz) {
      var o = q * 17.3 + seed * 1.7;
      return 1 + 0.30 * fbm(dx * 1.6 + o, dy * 1.6 + o * 0.7, dz * 1.6 - o) +
        0.10 * (vn(dx * 5 + o, dy * 5, dz * 5 - o) * 2 - 1) + 0.045 * (vn(dx * 11 - o, dy * 11 + o, dz * 11) * 2 - 1);
    }
    var RP = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
    function rockP(q, dx, dy, dz) {
      var l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
      var lu = LUMPS[q], r = rockR(q, dx, dy, dz);
      RP.x = lu[0] + dx * lu[3] * r; RP.y = lu[1] + dy * lu[4] * r; RP.z = lu[2] + dz * lu[5] * r;
      var nx = dx / lu[3], ny = dy / lu[4], nz = dz / lu[5]; l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      RP.nx = nx / l; RP.ny = ny / l; RP.nz = nz / l;
      return RP;
    }

    // ── textures ──
    var CS = 256, cfield = causticField(rnd, CS);
    function canvasTex(fn) {
      var cv = document.createElement('canvas'); cv.width = cv.height = CS;
      var cx = cv.getContext('2d'), im = cx.createImageData(CS, CS), d = im.data;
      for (var q = 0; q < CS * CS; q++) { fn(Math.min(1, cfield[q]), d, q * 4); d[q * 4 + 3] = 255; }
      cx.putImageData(im, 0, 0);
      var t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
      return t;
    }
    var causticTex = canvasTex(function (g, d, o) { d[o] = g * 225; d[o + 1] = g * 245; d[o + 2] = g * 255; });
    var surfTex = canvasTex(function (g, d, o) {
      d[o] = 26 + g * 200; d[o + 1] = 104 + g * 150; d[o + 2] = 186 + g * 69;
    });
    surfTex.repeat.set(L / 0.5, D / 0.5);

    // ── materials ──
    var uOffA = { value: new THREE.Vector2() }, uOffB = { value: new THREE.Vector2() }, uGain = { value: 1.0 };
    var uTime = { value: 0 };
    var sceneMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: causticTex, side: THREE.DoubleSide });
    sceneMat.onBeforeCompile = function (sh) {
      sh.uniforms.uOffA = uOffA; sh.uniforms.uOffB = uOffB; sh.uniforms.uGain = uGain;
      sh.vertexShader = 'attribute float aMask;\nvarying float vMask;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvMask = aMask;');
      sh.fragmentShader = 'uniform vec2 uOffA;\nuniform vec2 uOffB;\nuniform float uGain;\nvarying float vMask;\n' +
        sh.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>',
          '#include <color_fragment>\n' +
          '\tfloat cA = mapTexelToLinear( texture2D( map, vUv + uOffA ) ).g;\n' +
          '\tfloat cB = mapTexelToLinear( texture2D( map, vUv * 1.37 + uOffB ) ).g;\n' +
          '\tfloat cc = ( min( cA, cB ) * 1.5 + ( cA + cB ) * 0.10 ) * vMask * uGain;\n' +
          '\tdiffuseColor.rgb = diffuseColor.rgb * ( 0.92 + cc * 1.5 ) + vec3( 0.20, 0.42, 0.62 ) * cc * 0.16;\n');
    };
    var swayMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    swayMat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'attribute vec2 aSway;\nuniform float uTime;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' +
          '\ttransformed.x += ( sin( uTime * 1.15 + aSway.y + position.y * 3.0 ) + 0.6 * sin( uTime * 0.41 + aSway.y * 0.5 ) ) * aSway.x;\n' +
          '\ttransformed.z += cos( uTime * 0.9 + aSway.y * 1.3 + position.x * 2.0 ) * aSway.x * 0.55;\n');
    };
    var fishMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.55, metalness: 0.15 });
    var standMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.7, metalness: 0.05 });

    // ── furniture: stand, frame, glass, light bar ──
    function box(w, h, d, x, y, z, mat, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); (parent || group).add(m); return m;
    }
    box(L + 0.06, base - 0.03, D + 0.06, 0, (base - 0.03) / 2, 0, standMat);
    box(L + 0.09, 0.03, D + 0.09, 0, base - 0.015, 0, darkMat);
    box(L + 0.1, 0.04, D + 0.1, 0, 0.02, 0, darkMat);
    for (i = -1; i <= 1; i++) box(0.004, base - 0.12, 0.004, i * L / 4, base / 2, ZM + 0.031, darkMat); // door seams
    var TOP = H + 0.05, TR = 0.016;
    [0.02, TOP + 0.012].forEach(function (y, q) {
      var hh = q ? 0.024 : 0.04;
      box(L + 0.03, hh, TR, 0, y, ZM + 0.004, darkMat, tank); box(L + 0.03, hh, TR, 0, y, -ZM - 0.004, darkMat, tank);
      box(TR, hh, D + 0.03, XM + 0.004, y, 0, darkMat, tank); box(TR, hh, D + 0.03, -XM - 0.004, y, 0, darkMat, tank);
    });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (s) {
      box(0.014, TOP + 0.024, 0.014, s[0] * (XM + 0.004), (TOP + 0.024) / 2, s[1] * (ZM + 0.004), darkMat, tank);
    });
    box(L + 0.016, TOP, 0.006, 0, TOP / 2, -ZM - 0.005, darkMat, tank); // opaque back
    var barY = TOP + 0.24;
    box(L * 0.92, 0.035, 0.2, 0, barY, 0, darkMat, tank);
    box(0.012, barY - TOP, 0.012, XM * 0.9, (barY + TOP) / 2, -ZM - 0.012, darkMat, tank);
    box(0.012, barY - TOP, 0.012, -XM * 0.9, (barY + TOP) / 2, -ZM - 0.012, darkMat, tank);
    box(0.012, 0.012, ZM + 0.02, XM * 0.9, barY, -ZM / 2 - 0.006, darkMat, tank);
    box(0.012, 0.012, ZM + 0.02, -XM * 0.9, barY, -ZM / 2 - 0.006, darkMat, tank);
    var lamp = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.88, 0.14),
      new THREE.MeshBasicMaterial({ color: lin(0xbfe2ff) }));
    lamp.rotation.x = Math.PI / 2; lamp.position.set(0, barY - 0.0185, 0); tank.add(lamp);

    var glassMat = new THREE.MeshBasicMaterial({ color: lin(0xa8d4ff), transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide });
    function pane(w, h, x, y, z, ry) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
      m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 10; tank.add(m); return m;
    }
    pane(L, TOP, 0, TOP / 2, ZM + 0.003, 0);
    pane(D, TOP, XM + 0.003, TOP / 2, 0, Math.PI / 2);
    pane(D, TOP, -XM - 0.003, TOP / 2, 0, -Math.PI / 2);

    // ── back wall gradient ──
    (function () {
      var B = new Builder(), rows = 8, q;
      var c0 = [0.012, 0.055, 0.19], c1 = [0.03, 0.21, 0.55], c2 = [0.10, 0.44, 0.86];
      for (q = 0; q <= rows; q++) {
        var t = q / rows, c = t < 0.55 ? mixc(c0, c1, t / 0.55) : mixc(c1, c2, (t - 0.55) / 0.45);
        B.v(-XM, t * TOP, -ZM + 0.001, c[0], c[1], c[2]); B.v(XM, t * TOP, -ZM + 0.001, c[0], c[1], c[2]);
      }
      for (q = 0; q < rows; q++) B.quad(q * 2, q * 2 + 1, q * 2 + 3, q * 2 + 2);
      tank.add(new THREE.Mesh(B.geom(THREE), new THREE.MeshBasicMaterial({ vertexColors: true })));
      // end walls as seen from inside the water (internal reflection look); culled from outside so
      // the tank stays see-through from the room. No depth write so the mirror reflection can sit behind.
      var E = new Builder();
      for (q = 0; q <= rows; q++) {
        var t2 = q / rows, e = t2 < 0.55 ? mixc(c0, c1, t2 / 0.55) : mixc(c1, c2, (t2 - 0.55) / 0.45);
        E.v(0, t2 * H, -ZM, e[0] * 0.8, e[1] * 0.8, e[2] * 0.85); E.v(0, t2 * H, ZM, e[0] * 0.62, e[1] * 0.62, e[2] * 0.7);
      }
      for (q = 0; q < rows; q++) E.quad(q * 2, q * 2 + 1, q * 2 + 3, q * 2 + 2);
      var eg = E.geom(THREE);
      [-1, 1].forEach(function (sg) {
        var m = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: sg < 0 ? THREE.BackSide : THREE.FrontSide }));
        m.position.x = sg * (XM - 0.001); m.renderOrder = 0; tank.add(m);
      });
    })();

    // ── static scenery: sand, rock, hard corals (one mesh, caustics in the material) ──
    var S = new Builder();
    (function sand() {
      var NX = 120, NZ = 30, ix, iz, s0 = S.n;
      for (iz = 0; iz <= NZ; iz++) {
        for (ix = 0; ix <= NX; ix++) {
          var x = -XM + L * ix / NX, z = -ZM + D * iz / NZ, y = sandY(x, z);
          var rip = Math.sin(x * 42 + 4 * vn(x * 3, 1.5, z * 3) + z * 9);
          var g = (0.60 + 0.07 * rip + 0.09 * vn(x * 60, 0.5, z * 60) + 0.05 * fbm(x * 4, 2, z * 4)) * (0.72 + 0.28 * sm(-ZM, ZM * 0.6, z));
          S.v(x, y, z, 0.86 * g, 0.92 * g, 1.0 * g, 1, 0);
        }
      }
      for (iz = 0; iz < NZ; iz++) for (ix = 0; ix < NX; ix++) {
        var a = s0 + iz * (NX + 1) + ix;
        S.quad(a, a + NX + 1, a + NX + 2, a + 1);
      }
      // skirts so no gap shows at the glass
      var top, bot, prevT = -1, prevB = -1;
      for (ix = 0; ix <= NX; ix++) {
        top = s0 + NZ * (NX + 1) + ix; bot = S.v(-XM + L * ix / NX, 0, ZM, 0.42, 0.46, 0.52, 0, 0);
        if (prevT >= 0) S.quad(prevT, prevB, bot, top);
        prevT = top; prevB = bot;
      }
      [0, NX].forEach(function (cx) {
        prevT = -1;
        for (iz = 0; iz <= NZ; iz++) {
          top = s0 + iz * (NX + 1) + cx; bot = S.v(cx ? XM : -XM, 0, -ZM + D * iz / NZ, 0.42, 0.46, 0.52, 0, 0);
          if (prevT >= 0) S.quad(prevT, prevB, bot, top);
          prevT = top; prevB = bot;
        }
      });
    })();
    (function rocks() {
      var ico = new THREE.IcosahedronGeometry(1, 10), pos = ico.attributes.position, n = pos.count, q;
      for (q = 0; q < LUMPS.length; q++) {
        var map = {}, idx = new Array(n), lu = LUMPS[q];
        for (var v = 0; v < n; v++) {
          var dx = pos.getX(v), dy = pos.getY(v), dz = pos.getZ(v);
          var key = Math.round(dx * 5000) + '_' + Math.round(dy * 5000) + '_' + Math.round(dz * 5000);
          if (map[key] !== undefined) { idx[v] = map[key]; continue; }
          var r = rockR(q, dx, dy, dz); rockP(q, dx, dy, dz);
          var x = RP.x, y = RP.y, z = RP.z, ny = RP.ny, nz = RP.nz;
          var n1 = vn(x * 9 + 3, y * 9, z * 9), n2 = fbm(x * 4.2 + 7 + q, y * 4.2, z * 4.2), n3 = vn(x * 21, y * 21 + 4, z * 21);
          var c = mixc([0.34, 0.29, 0.34], [0.50, 0.43, 0.46], n1);
          var cor = sm(0.0, 0.35, n2);
          c = mixc(c, n1 > 0.5 ? [0.78, 0.44, 0.62] : [0.56, 0.36, 0.70], cor * 0.85);
          if (n3 > 0.62 && ny > 0.2) c = mixc(c, [0.32, 0.55, 0.34], (n3 - 0.62) * 2.2);
          if (n2 < -0.35) c = mixc(c, [0.72, 0.52, 0.34], 0.5);
          var sh = (0.30 + 0.70 * sm(-0.7, 0.9, ny + nz * 0.35)) * (0.55 + 0.45 * sm(0.72, 1.2, r)) *
            (0.82 + 0.18 * n3) * (0.6 + 0.4 * sm(-0.01, 0.12, y - sandY(x, z)));
          map[key] = idx[v] = S.v(x, y, z, c[0] * sh, c[1] * sh, c[2] * sh, clamp(ny * 1.1 + 0.15, 0, 1), 0);
        }
        for (v = 0; v < n; v += 3) S.tri(idx[v], idx[v + 1], idx[v + 2]);
      }
      ico.dispose();
    })();

    function acro(B, x, y, z, dx, dy, dz, len, r, depth, cb, ct, maxd) {
      var ex = x + dx * len, ey = y + dy * len, ez = z + dz * len;
      var t0 = 1 - (depth + 1) / (maxd + 1), t1 = 1 - depth / (maxd + 1);
      tube(B, x, y, z, ex, ey, ez, r, r * 0.7, 5, mixc(cb, ct, t0 * t0), mixc(cb, ct, t1 * t1), 0.9, 1, 0, depth === 0);
      if (depth > 0) {
        var n = depth > 2 ? 3 : 2 + (rnd() < 0.45 ? 1 : 0);
        for (var q = 0; q < n; q++) {
          var jx = dx * 0.9 + (rnd() * 2 - 1) * 0.85, jy = dy * 0.9 + rnd() * 0.6 + 0.25, jz = dz * 0.9 + (rnd() * 2 - 1) * 0.85;
          var l = Math.sqrt(jx * jx + jy * jy + jz * jz);
          acro(B, ex, ey, ez, jx / l, jy / l, jz / l, len * (0.62 + rnd() * 0.2), r * 0.7, depth - 1, cb, ct, maxd);
        }
      }
    }
    function colony(q, dx, dy, dz, trunks, len, r, depth, cb, ct) {
      rockP(q, dx, dy, dz);
      var x = RP.x, y = RP.y - 0.01, z = RP.z;
      for (var t = 0; t < trunks; t++) {
        var a = t / trunks * TAU + rnd(), sp = trunks > 1 ? 0.55 : 0;
        var jx = Math.cos(a) * sp, jz = Math.sin(a) * sp, l = Math.sqrt(jx * jx + 1 + jz * jz);
        acro(S, x + jx * 0.02, y, z + jz * 0.02, jx / l, 1 / l, jz / l, len * ks, r * ks, depth, cb, ct, depth);
      }
      return { x: x, y: y, z: z };
    }
    var staghorn = colony(9, 0, 1, 0.1, 4, 0.075, 0.011, 4, [0.42, 0.28, 0.60], [0.80, 0.76, 1.0]);
    colony(7, -0.2, 1, 0.3, 3, 0.055, 0.009, 4, [0.16, 0.48, 0.24], [0.78, 1.0, 0.58]);
    colony(5, 0.2, 1, 0.4, 3, 0.045, 0.007, 4, [0.72, 0.28, 0.45], [1.0, 0.80, 0.88]);
    colony(2, 0.55, 1, 0.25, 2, 0.04, 0.007, 3, [0.62, 0.48, 0.12], [1.0, 0.95, 0.5]);
    colony(3, 0.75, 0.75, 0.1, 2, 0.04, 0.007, 3, [0.15, 0.40, 0.62], [0.65, 0.95, 1.0]);

    function plate(cx, cy, cz, R, tx, tz, c0, c1) {
      var rings = 5, sect = 18, top = S.n, r, s;
      for (var layer = 0; layer < 2; layer++) {
        for (r = 0; r <= rings; r++) {
          for (s = 0; s < sect; s++) {
            var rho = r / rings, th = s / sect * TAU;
            var rr = R * rho * (1 + 0.13 * Math.sin(th * 3 + cx * 9) * rho);
            var px = cx + Math.cos(th) * rr, pz = cz + Math.sin(th) * rr * 0.85;
            var py = cy + R * 0.30 * rho * rho + R * 0.07 * Math.sin(th * 5 + cz * 20) * rho * rho + tx * Math.cos(th) * rr + tz * Math.sin(th) * rr;
            if (layer === 0) {
              var c = mixc(c0, c1, rho * rho), sh = (0.72 + 0.28 * rho) * (0.93 + 0.07 * Math.sin(rho * 22));
              S.v(px, py, pz, c[0] * sh, c[1] * sh, c[2] * sh, 1, 0);
            } else {
              S.v(px, py - 0.004 - 0.012 * (1 - rho), pz, c0[0] * 0.6, c0[1] * 0.6, c0[2] * 0.6, 0, 0);
            }
          }
        }
      }
      var bot = top + (rings + 1) * sect;
      for (r = 0; r < rings; r++) for (s = 0; s < sect; s++) {
        var a = r * sect + s, b = r * sect + (s + 1) % sect;
        S.quad(top + a, top + b, top + b + sect, top + a + sect);
        S.quad(bot + a, bot + a + sect, bot + b + sect, bot + b);
      }
      for (s = 0; s < sect; s++) {
        var e = rings * sect + s, f = rings * sect + (s + 1) % sect;
        S.quad(top + e, top + f, bot + f, bot + e);
      }
    }
    function plates(q, dx, dy, dz, n, R, c0, c1) {
      rockP(q, dx, dy, dz);
      var x = RP.x, y = RP.y, z = RP.z, nx = RP.nx, nz = RP.nz;
      for (var t = 0; t < n; t++) {
        var rr = R * ks * (1 - t * 0.2);
        plate(x + nx * rr * 0.6 + (t - 1) * 0.035 * ks, y - 0.01 + t * 0.045 * ks, z + nz * rr * 0.6 - t * 0.012, rr, -nx * 0.5, -nz * 0.5, c0, c1);
      }
    }
    plates(2, -0.35, 0.3, 1, 3, 0.085, [0.70, 0.28, 0.08], [1.0, 0.72, 0.34]);
    plates(6, -0.5, 0.55, 0.8, 3, 0.08, [0.14, 0.42, 0.30], [0.62, 1.0, 0.72]);
    plates(3, 0.55, 0.3, 0.8, 2, 0.075, [0.38, 0.22, 0.56], [0.88, 0.64, 1.0]);

    function brain(cx, cy, cz, rx, ry, rz, cr, cg) {
      var rings = 14, sect = 36, s0 = S.n, r, s;
      for (r = 0; r <= rings; r++) {
        for (s = 0; s < sect; s++) {
          var ph = r / rings * 1.75, th = s / sect * TAU;
          var dx = Math.sin(ph) * Math.cos(th), dy = Math.cos(ph), dz = Math.sin(ph) * Math.sin(th);
          var g = Math.sin((vn(dx * 3.2 + cx * 7, dy * 3.2, dz * 3.2) * 5 + vn(dx * 7 + 3, dy * 7 + cz * 5, dz * 7) * 2.2) * 3.1416);
          var rad = 1 + 0.06 * g, c = mixc(cg, cr, sm(-0.35, 0.5, g)), sh = 0.5 + 0.5 * sm(-0.5, 0.9, dy + dz * 0.3);
          S.v(cx + dx * rx * rad, cy + dy * ry * rad, cz + dz * rz * rad, c[0] * sh, c[1] * sh, c[2] * sh, clamp(dy + 0.4, 0, 1), 0);
        }
      }
      for (r = 0; r < rings; r++) for (s = 0; s < sect; s++) {
        var a = s0 + r * sect + s, b = s0 + r * sect + (s + 1) % sect;
        S.quad(a, b, b + sect, a + sect);
      }
    }
    brain(0.40 * kx, sandY(0.40 * kx, 0.2 * kz) + 0.012, 0.2 * kz, 0.078 * ks, 0.058 * ks, 0.072 * ks, [0.62, 0.95, 0.50], [0.10, 0.42, 0.26]);
    brain(-0.47 * kx, sandY(-0.47 * kx, 0.19 * kz) + 0.008, 0.19 * kz, 0.062 * ks, 0.04 * ks, 0.058 * ks, [1.0, 0.50, 0.24], [0.10, 0.50, 0.46]);
    rockP(3, 0.15, 0.9, 0.55); brain(RP.x, RP.y - 0.012, RP.z, 0.06 * ks, 0.045 * ks, 0.055 * ks, [0.95, 0.86, 0.45], [0.42, 0.30, 0.52]);
    rockP(6, 0.45, 0.8, 0.5); brain(RP.x, RP.y - 0.012, RP.z, 0.05 * ks, 0.04 * ks, 0.048 * ks, [0.55, 0.85, 1.0], [0.14, 0.24, 0.55]);

    function zoas(q, dx, dy, dz, n, spread, cc, cr) {
      for (var t = 0; t < n; t++) {
        rockP(q, dx + (rnd() - 0.5) * spread, dy + (rnd() - 0.5) * spread, dz + (rnd() - 0.5) * spread);
        var nx = RP.nx, ny = RP.ny, nz = RP.nz, px = RP.x + nx * 0.006, py = RP.y + ny * 0.006, pz = RP.z + nz * 0.006;
        var ux = -nz, uy = 0, uz = nx, l = Math.sqrt(ux * ux + uz * uz) || 1; ux /= l; uz /= l;
        var wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
        var rad = (0.009 + rnd() * 0.006) * ks, c0 = S.v(px, py, pz, cc[0], cc[1], cc[2], 0.6, 0), first = S.n;
        for (var e = 0; e < 7; e++) {
          var a = e / 7 * TAU, cs = Math.cos(a) * rad, sn = Math.sin(a) * rad;
          S.v(px + ux * cs + wx * sn - nx * 0.004, py + uy * cs + wy * sn - ny * 0.004, pz + uz * cs + wz * sn - nz * 0.004, cr[0], cr[1], cr[2], 0.6, 0);
        }
        for (e = 0; e < 7; e++) S.tri(c0, first + e, first + (e + 1) % 7);
      }
    }
    zoas(0, 0.3, 0.45, 1, 16, 0.55, [1.0, 0.55, 0.15], [0.20, 0.85, 0.40]);
    zoas(1, -0.25, 0.25, 1, 14, 0.5, [0.95, 0.30, 0.55], [0.25, 0.55, 1.0]);
    zoas(6, 0.15, 0.15, 1, 14, 0.5, [1.0, 0.85, 0.25], [0.85, 0.25, 0.25]);
    zoas(8, -0.5, 0.5, 0.8, 8, 0.5, [0.5, 1.0, 0.6], [0.2, 0.5, 0.9]);
    zoas(3, -0.1, 0.1, 1, 16, 0.6, [0.4, 1.0, 0.85], [0.75, 0.35, 0.85]);

    var sceneMesh = new THREE.Mesh(S.geom(THREE, 'mask'), sceneMat);
    tank.add(sceneMesh);

    // ── soft corals, sea fans, anemone column (one swaying mesh) ──
    var F = new Builder();
    function seaFan(x, y, z, ang, len, r, depth, y0, cb, ct, ph, zt) {
      var ex = x + Math.sin(ang) * len, ey = y + Math.cos(ang) * len, ez = z + zt * len;
      var w0 = 0.22 * Math.pow(Math.max(0, y - y0), 1.4), w1 = 0.22 * Math.pow(Math.max(0, ey - y0), 1.4);
      var t = depth / 5;
      tube(F, x, y, z, ex, ey, ez, r, r * 0.74, 4, mixc(ct, cb, t), mixc(ct, cb, Math.max(0, t - 0.2)), w0, w1, ph, depth === 0);
      if (depth > 0) {
        var sp = 0.32 + rnd() * 0.25;
        seaFan(ex, ey, ez, ang - sp, len * (0.72 + rnd() * 0.14), r * 0.74, depth - 1, y0, cb, ct, ph, zt + (rnd() - 0.5) * 0.15);
        seaFan(ex, ey, ez, ang + sp * (0.8 + rnd() * 0.4), len * (0.72 + rnd() * 0.14), r * 0.74, depth - 1, y0, cb, ct, ph, zt + (rnd() - 0.5) * 0.15);
        if (depth > 2 && rnd() < 0.5) seaFan(ex, ey, ez, ang + (rnd() - 0.5) * 0.2, len * 0.7, r * 0.7, depth - 2, y0, cb, ct, ph, zt);
      }
    }
    rockP(3, -0.65, 0.75, 0.25);
    seaFan(RP.x, RP.y - 0.015, RP.z, -0.12, 0.075 * ks, 0.0065 * ks, 5, RP.y, [0.80, 0.16, 0.12], [1.0, 0.55, 0.30], 0.4, 0.05);
    rockP(6, 0.8, 0.65, 0.15);
    seaFan(RP.x, RP.y - 0.015, RP.z, 0.18, 0.068 * ks, 0.006 * ks, 5, RP.y, [0.50, 0.20, 0.74], [0.92, 0.66, 1.0], 2.1, 0.05);

    function softTree(x, y, z, dx, dy, dz, len, r, depth, y0, cb, ct, ph) {
      var ex = x + dx * len, ey = y + dy * len, ez = z + dz * len;
      var w0 = 0.3 * Math.pow(Math.max(0, y - y0), 1.35), w1 = 0.3 * Math.pow(Math.max(0, ey - y0), 1.35);
      tube(F, x, y, z, ex, ey, ez, r, r * (depth ? 0.72 : 0.85), 6, mixc(ct, cb, depth / 3), mixc(ct, cb, Math.max(0, depth - 1) / 3), w0, w1, ph, depth === 0);
      if (depth > 0) {
        var n = depth > 1 ? 3 : 4;
        for (var q = 0; q < n; q++) {
          var a = q / n * TAU + rnd() * 1.5, jx = dx + Math.cos(a) * 0.8, jy = dy + 0.5, jz = dz + Math.sin(a) * 0.8;
          var l = Math.sqrt(jx * jx + jy * jy + jz * jz);
          softTree(ex, ey, ez, jx / l, jy / l, jz / l, len * (0.6 + rnd() * 0.15), r * 0.66, depth - 1, y0, cb, ct, ph + q * 0.3);
        }
      }
    }
    rockP(6, 0.05, 1, 0.3);
    softTree(RP.x, RP.y - 0.02, RP.z, 0, 1, 0, 0.07 * ks, 0.016 * ks, 3, RP.y, [0.62, 0.42, 0.66], [0.98, 0.84, 0.95], 1.2);
    rockP(5, -0.4, 1, 0.2);
    softTree(RP.x, RP.y - 0.02, RP.z, 0, 1, 0, 0.055 * ks, 0.013 * ks, 3, RP.y, [0.36, 0.56, 0.34], [0.86, 1.0, 0.70], 3.0);

    (function toadstool() {
      rockP(2, -0.8, 0.55, 0.35);
      var x = RP.x, y = RP.y - 0.015, z = RP.z, hgt = 0.075 * ks, R = 0.075 * ks, ph = 4.2, q;
      var tan = [0.80, 0.64, 0.50], cap = [0.93, 0.80, 0.62];
      tube(F, x, y, z, x, y + hgt, z, 0.022 * ks, 0.026 * ks, 8, mixc(tan, [0, 0, 0], 0.3), tan, 0, 0.006, ph, false);
      tube(F, x, y + hgt, z, x, y + hgt + 0.012, z, 0.026 * ks, R, 14, tan, mixc(tan, [0, 0, 0], 0.15), 0.006, 0.012, ph, false);
      var c0 = F.v(x, y + hgt + 0.022, z, cap[0], cap[1], cap[2], 0.008, ph), first = F.n, rings = 3, sect = 14;
      for (var r = 1; r <= rings; r++) for (q = 0; q < sect; q++) {
        var rho = r / rings, a = q / sect * TAU, rr = R * rho * (1 + 0.1 * Math.sin(a * 4) * rho), sh = 1 - 0.18 * rho;
        F.v(x + Math.cos(a) * rr, y + hgt + 0.022 - 0.01 * rho * rho + 0.008 * Math.sin(a * 4) * rho, z + Math.sin(a) * rr,
          cap[0] * sh, cap[1] * sh, cap[2] * sh, 0.008 + 0.006 * rho, ph);
      }
      for (q = 0; q < sect; q++) F.tri(c0, first + q, first + (q + 1) % sect);
      for (r = 0; r < rings - 1; r++) for (q = 0; q < sect; q++) {
        var a0 = first + r * sect + q, b0 = first + r * sect + (q + 1) % sect;
        F.quad(a0, b0, b0 + sect, a0 + sect);
      }
      for (q = 0; q < 80; q++) {
        var rr2 = Math.sqrt(rnd()) * R * 0.92, a2 = rnd() * TAU, px = x + Math.cos(a2) * rr2, pz = z + Math.sin(a2) * rr2;
        var py = y + hgt + 0.02 - 0.01 * (rr2 / R) * (rr2 / R), ln = (0.014 + rnd() * 0.012) * ks;
        tube(F, px, py, pz, px + Math.cos(a2) * ln * 0.3, py + ln, pz + Math.sin(a2) * ln * 0.3, 0.0016, 0.0022, 3,
          [0.86, 0.80, 0.60], [0.95, 1.0, 0.80], 0.008, 0.016, ph + q, true);
      }
    })();
    function xenia(q, dx, dy, dz, ph) {
      rockP(q, dx, dy, dz);
      var x = RP.x, y = RP.y - 0.01, z = RP.z;
      for (var s = 0; s < 8; s++) {
        var a = s / 8 * TAU + rnd(), sp = 0.25 + rnd() * 0.5, ln = (0.045 + rnd() * 0.035) * ks;
        var ex = x + Math.cos(a) * sp * ln, ey = y + ln, ez = z + Math.sin(a) * sp * ln, p = ph + s * 0.9;
        tube(F, x + Math.cos(a) * 0.012, y, z + Math.sin(a) * 0.012, ex, ey, ez, 0.005 * ks, 0.004 * ks, 5, [0.70, 0.56, 0.66], [0.90, 0.78, 0.86], 0.001, 0.012, p, false);
        for (var f = 0; f < 7; f++) {
          var b = f / 7 * TAU, fl = 0.02 * ks;
          tube(F, ex, ey, ez, ex + Math.cos(b) * fl * 0.8, ey + fl * 0.75, ez + Math.sin(b) * fl * 0.8, 0.0022, 0.0014, 3,
            [0.92, 0.80, 0.88], [1.0, 0.95, 0.98], 0.012, 0.02, p + f * 0.2, true);
        }
      }
    }
    xenia(1, -0.35, 1, -0.1, 0.7);
    xenia(3, 0.45, 0.85, 0.3, 2.6);
    xenia(2, 0.05, 1, 0.45, 5.0);

    // anemone
    rockP(4, 0, 1, 0.22);
    var AN = { x: RP.x, y: RP.y, z: RP.z };
    tube(F, AN.x, AN.y - 0.02, AN.z, AN.x, AN.y + 0.022, AN.z, 0.035 * ks, 0.062 * ks, 14, [0.50, 0.16, 0.44], [0.78, 0.30, 0.66], 0, 0.002, 0, false);
    tube(F, AN.x, AN.y + 0.022, AN.z, AN.x, AN.y + 0.024, AN.z, 0.062 * ks, 0.004, 14, [0.78, 0.30, 0.66], [0.70, 0.56, 0.40], 0.002, 0.002, 0, false);
    var softMesh = new THREE.Mesh(F.geom(THREE, 'sway'), swayMat);
    softMesh.frustumCulled = false; tank.add(softMesh);

    var NT = 64, tentBase = new Float32Array(NT * 8);
    var tentMesh = (function () {
      var B = new Builder(), hs = [0, 0.3, 0.6, 0.85, 1.0], rs = [0.0048, 0.004, 0.0034, 0.0036, 0.0052], len = 0.078 * ks, sides = 6, r, q;
      var cb = [0.62, 0.50, 0.34], ct = [0.95, 1.0, 0.78];
      for (r = 0; r < hs.length; r++) for (q = 0; q < sides; q++) {
        var a = q / sides * TAU, c = mixc(cb, ct, hs[r] * hs[r]), sh = 0.8 + 0.2 * Math.cos(a);
        if (r === 4) c = [1.0, 0.86, 0.92];
        B.v(0.014 * hs[r] * hs[r] + Math.cos(a) * rs[r] * ks, hs[r] * len, Math.sin(a) * rs[r] * ks, c[0] * sh, c[1] * sh, c[2] * sh);
      }
      for (r = 0; r < hs.length - 1; r++) for (q = 0; q < sides; q++) {
        var a0 = r * sides + q, b0 = r * sides + (q + 1) % sides; B.quad(a0, b0, b0 + sides, a0 + sides);
      }
      var tip = B.v(0.014, len + 0.004, 0, 1, 0.92, 0.95);
      for (q = 0; q < sides; q++) B.tri(4 * sides + q, 4 * sides + (q + 1) % sides, tip);
      var m = new THREE.InstancedMesh(B.geom(THREE), fishMat, NT);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false;
      for (q = 0; q < NT; q++) {
        var rr = Math.sqrt((q + 0.5) / NT) * 0.058 * ks, an = q * 2.39996, o = q * 8;
        var ox = Math.cos(an) * rr, oz = Math.sin(an) * rr, tilt = rr / (0.058 * ks) * 1.0;
        tentBase[o] = AN.x + ox; tentBase[o + 1] = AN.y + 0.02; tentBase[o + 2] = AN.z + oz;
        tentBase[o + 3] = Math.cos(an) * tilt; tentBase[o + 4] = 1; tentBase[o + 5] = Math.sin(an) * tilt;
        tentBase[o + 6] = rnd() * TAU; tentBase[o + 7] = 0.8 + rnd() * 0.45;
      }
      tank.add(m); return m;
    })();

    // ── water effects ──
    var shafts = [];
    (function () {
      var B = new Builder(), rows = [0, -0.35, -0.7, -1], br = [1, 0.55, 0.2, 0], r, c;
      for (r = 0; r < 4; r++) for (c = 0; c < 3; c++) {
        var e = c === 1 ? br[r] : 0;
        B.v((c - 1) * 0.5, rows[r], 0, 0.42 * e, 0.62 * e, 0.80 * e);
      }
      for (r = 0; r < 3; r++) for (c = 0; c < 2; c++) B.quad(r * 3 + c, r * 3 + c + 1, r * 3 + c + 4, r * 3 + c + 3);
      var g = B.geom(THREE);
      for (var q = 0; q < 9; q++) {
        var mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        var m = new THREE.Mesh(g, mat), ang = 0.2 + rnd() * 0.16;
        m.userData.x0 = (-0.78 + q / 8 * 1.56 + (rnd() - 0.5) * 0.1) * XM;
        m.position.set(m.userData.x0, H, (-0.8 + rnd() * 1.5) * ZM * 0.9);
        m.rotation.z = -ang; m.scale.set(0.12 + rnd() * 0.2, H * 1.02 / Math.cos(ang), 1);
        m.userData.ph = rnd() * TAU; m.userData.w = 0.25 + rnd() * 0.35;
        m.renderOrder = 2; m.frustumCulled = false; tank.add(m); shafts.push(m);
      }
    })();
    (function haze() {
      [-0.36, -0.14].forEach(function (f, q) {
        var B = new Builder(), a = q ? 0.6 : 1;
        B.v(-XM, 0, 0, 0.0, 0.03 * a, 0.10 * a); B.v(XM, 0, 0, 0.0, 0.03 * a, 0.10 * a);
        B.v(XM, H, 0, 0.05 * a, 0.20 * a, 0.36 * a); B.v(-XM, H, 0, 0.05 * a, 0.20 * a, 0.36 * a);
        B.quad(0, 1, 2, 3);
        var m = new THREE.Mesh(B.geom(THREE), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.position.z = f * D; m.renderOrder = 2; tank.add(m);
      });
    })();
    var surface = new THREE.Mesh(new THREE.PlaneGeometry(L, D),
      new THREE.MeshBasicMaterial({ map: surfTex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }));
    surface.rotation.x = -Math.PI / 2; surface.position.y = H; surface.renderOrder = 5; tank.add(surface);
    (function meniscus() {
      var mat = new THREE.MeshBasicMaterial({ color: lin(0xbfe6ff), transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
      var a = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.004), mat); a.position.set(0, H, ZM + 0.001); a.renderOrder = 6; tank.add(a);
      [-1, 1].forEach(function (s) {
        var b = new THREE.Mesh(new THREE.PlaneGeometry(D, 0.004), mat); b.rotation.y = Math.PI / 2; b.position.set(s * (XM + 0.001), H, 0); b.renderOrder = 6; tank.add(b);
      });
    })();

    var NB = 44, bubP = new Float32Array(NB * 4);
    var bubbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: lin(0xd8f2ff), transparent: true, opacity: 0.6, depthWrite: false }), NB);
    bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bubbles.frustumCulled = false; bubbles.renderOrder = 4; tank.add(bubbles);
    for (i = 0; i < NB; i++) { bubP[i * 4] = rnd(); bubP[i * 4 + 1] = 0.16 + rnd() * 0.12; bubP[i * 4 + 2] = 0.003 + rnd() * 0.004; bubP[i * 4 + 3] = rnd() * TAU; }
    // airstones
    box(0.05, 0.02, 0.03, -XM + 0.07, sandY(-XM + 0.07, -ZM + 0.09) + 0.006, -ZM + 0.09, new THREE.MeshBasicMaterial({ color: lin(0x1b2a44) }), tank);
    box(0.05, 0.02, 0.03, XM - 0.07, sandY(XM - 0.07, -ZM + 0.09) + 0.006, -ZM + 0.09, new THREE.MeshBasicMaterial({ color: lin(0x1b2a44) }), tank);

    // ── light + pick plane ──
    var light = new THREE.PointLight(0x4f9dff, 4.4, 7, 2); // candela: three's physically based falloff is on
    light.position.set(0, base + H * 0.55, ZM + 0.45); group.add(light);
    var pick = new THREE.Mesh(new THREE.PlaneGeometry(L, H), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(0, base + H / 2, ZM + 0.006); pick.name = 'reefPick'; group.add(pick);

    // ───────────────────────── fish geometry ─────────────────────────
    function K(h) { return new THREE.Color(h); }
    var BLACK = K(0x0b0b12), WHITE = K(0xf6fbff);
    function fishGeo(sp) {
      var B = new Builder(), Fn = sp.bake ? B : new Builder(), Tl = new Builder();
      var len = sp.len, N = sp.N, M = sp.M, c = new THREE.Color(), ss = [], q, r, bl = sp.bl || 1;
      for (q = 0; q <= N; q++) ss.push(q / N);
      if (sp.breaks) sp.breaks.forEach(function (b) { ss.push(b - 0.007, b + 0.007); });
      ss.sort(function (a, b) { return a - b; });
      function prof(s) { var u = 0.06 + 0.94 * s; return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, sp.a))), sp.b); }
      for (q = 0; q < ss.length; q++) {
        var s = ss[q], pr = prof(s), hh = pr * sp.h * len, ww = Math.pow(pr, 0.85) * sp.w * len;
        for (r = 0; r < M; r++) {
          var ang = r / M * TAU, v = Math.sin(ang), cz = Math.cos(ang);
          sp.col(s, v, c);
          var sh = 0.86 + 0.14 * v + 0.07 * Math.exp(-Math.pow((v - 0.5) / 0.28, 2));
          B.v((s - 0.5) * len, hh * v * (v < 0 ? bl : 1), ww * cz, c.r * sh, c.g * sh, c.b * sh);
        }
      }
      for (q = 0; q < ss.length - 1; q++) for (r = 0; r < M; r++) {
        var a0 = q * M + r, b0 = q * M + (r + 1) % M; B.quad(a0, b0, b0 + M, a0 + M);
      }
      (sp.fins || []).forEach(function (f) {
        var Kn = f.n || 6, st = Fn.n, t;
        for (t = 0; t <= Kn; t++) {
          var u = t / Kn, s2 = f.s0 + (f.s1 - f.s0) * u, top = prof(s2) * sp.h * len * (f.side < 0 ? bl : 1), fh = f.h(u) * len, x = (s2 - 0.5) * len;
          f.col(u, 0, c); Fn.v(x, f.side * top * 0.3, 0, c.r, c.g, c.b);
          f.col(u, 1, c); Fn.v(x - (f.sweep || 0) * fh, f.side * (top + fh), 0, c.r, c.g, c.b);
        }
        for (t = 0; t < Kn; t++) Fn.quad(st + t * 2, st + t * 2 + 1, st + t * 2 + 3, st + t * 2 + 2);
      });
      if (sp.pect) {
        var ps = sp.pect.s, pp = prof(ps), pw = Math.pow(pp, 0.85) * sp.w * len, py = sp.pect.v * pp * sp.h * len, sz = sp.pect.size * len, pc = sp.pect.col, pt = sp.pect.tip || pc;
        [-1, 1].forEach(function (sg) {
          var a = Fn.v((ps - 0.5) * len, py, sg * pw * 0.5, pc.r, pc.g, pc.b);
          var b = Fn.v((ps - 0.5) * len - sz, py - sz * 0.45, sg * (pw + sz * 0.5), pt.r, pt.g, pt.b);
          var d = Fn.v((ps - 0.5) * len - sz * 0.8, py + sz * 0.4, sg * (pw + sz * 0.62), pt.r, pt.g, pt.b);
          Fn.tri(a, b, d);
        });
      }
      if (sp.eye) {
        var es = sp.eye.s, ep = prof(es), ea = Math.asin(sp.eye.v), ey = ep * sp.h * len * sp.eye.v, ez = Math.pow(ep, 0.85) * sp.w * len * Math.cos(ea) * 1.03 + 0.0006, er = sp.eye.r * len, ir = sp.eye.iris;
        [-1, 1].forEach(function (sg) {
          var c0 = B.v((es - 0.5) * len, ey, sg * (ez + er * 0.25), 0.02, 0.02, 0.03), f0 = B.n, e;
          for (e = 0; e < 8; e++) B.v((es - 0.5) * len + Math.cos(e / 8 * TAU) * er * 0.62, ey + Math.sin(e / 8 * TAU) * er * 0.62, sg * (ez + er * 0.2), 0.02, 0.02, 0.03);
          for (e = 0; e < 8; e++) B.v((es - 0.5) * len + Math.cos(e / 8 * TAU) * er, ey + Math.sin(e / 8 * TAU) * er, sg * ez, ir.r, ir.g, ir.b);
          for (e = 0; e < 8; e++) { B.tri(c0, f0 + e, f0 + (e + 1) % 8); B.quad(f0 + e, f0 + (e + 1) % 8, f0 + 8 + (e + 1) % 8, f0 + 8 + e); }
        });
      }
      var tl = sp.tail, o = Tl.v(0.04 * len, 0, 0, tl.o.r, tl.o.g, tl.o.b);
      for (q = 0; q < tl.pts.length; q++) { var cc = tl.cols[q]; Tl.v(tl.pts[q][0] * len, tl.pts[q][1] * len, 0, cc.r, cc.g, cc.b); }
      for (q = 0; q < tl.pts.length - 1; q++) Tl.tri(o, 1 + q, 2 + q);
      return { body: B.geom(THREE), fins: sp.bake ? null : Fn.geom(THREE), tail: Tl.geom(THREE), tailX: -0.47 * len, sp: sp };
    }
    function flat(col) { return function (u, e, c) { c.copy(col); }; }
    function edged(col, edge) { return function (u, e, c) { c.copy(e ? edge : col); }; }

    var SPEC = {};
    (function () {
      var belly = K(0xdcfff2), back = K(0x35c9ae), head = K(0x5cc4ea), fin = K(0x9af0dc), finT = K(0xd8fff4);
      SPEC.chromis = {
        len: 0.07, h: 0.21, w: 0.085, a: 1.25, b: 0.7, N: 12, M: 8, bake: true,
        col: function (s, v, c) { c.copy(belly).lerp(back, sm(-0.7, 0.75, v)); if (s > 0.68) c.lerp(head, (s - 0.68) * 1.6); },
        fins: [{ s0: 0.22, s1: 0.78, side: 1, h: function (u) { return 0.075 * Math.sin(u * 2.6 + 0.3); }, col: edged(back, fin), sweep: 0.5, n: 4 },
        { s0: 0.2, s1: 0.5, side: -1, h: function (u) { return 0.07 * Math.sin(u * 3.1); }, col: edged(belly, fin), sweep: 0.6, n: 3 }],
        eye: { s: 0.84, v: 0.25, r: 0.04, iris: K(0xe8fff8) },
        tail: { o: fin, pts: [[0, 0.055], [-0.30, 0.20], [-0.13, 0], [-0.30, -0.20], [0, -0.055]], cols: [back, finT, fin, finT, belly] }
      };
      var wTop = K(0xf3efc4), wBlue = K(0x2a82f4), wLt = K(0x74c0ff), wEdge = K(0x8fd0ff);
      SPEC.wrasse = {
        len: 0.10, h: 0.10, w: 0.062, a: 1.12, b: 0.62, N: 26, M: 16,
        col: function (s, v, c) {
          var hw = 0.10 + 0.55 * Math.pow(1 - s, 1.7), dd = Math.abs(v - 0.12);
          if (v > 0.12) c.copy(wTop).lerp(wBlue, sm(0.72, 0.28, s)); else c.copy(WHITE).lerp(wLt, sm(0.62, 0.15, s));
          c.lerp(BLACK, sm(hw + 0.18, hw, dd));
        },
        fins: [{ s0: 0.15, s1: 0.72, side: 1, h: function () { return 0.035; }, col: edged(wLt, wEdge), n: 4 },
        { s0: 0.15, s1: 0.5, side: -1, h: function () { return 0.03; }, col: edged(wLt, wEdge), n: 3 }],
        pect: { s: 0.7, v: -0.1, size: 0.11, col: WHITE, tip: wEdge },
        eye: { s: 0.87, v: 0.2, r: 0.022, iris: K(0xf0d890) },
        tail: { o: BLACK, pts: [[0, 0.05], [-0.2, 0.115], [-0.23, 0], [-0.2, -0.115], [0, -0.05]], cols: [BLACK, wEdge, BLACK, wEdge, BLACK] }
      };
      var or = K(0xff7a18), orD = K(0xe85f0c), cBlk = K(0x1a0d08);
      var bands = [[0.70, 0.79], [0.38, 0.52], [0.09, 0.17]];
      SPEC.clown = {
        len: 0.085, h: 0.2, w: 0.11, a: 1.2, b: 0.6, N: 22, M: 10, breaks: [0.70, 0.79, 0.38, 0.52, 0.09, 0.17],
        col: function (s, v, c) {
          c.copy(or).lerp(orD, sm(0.2, 1, v) * 0.6);
          for (var q = 0; q < 3; q++) {
            var b0 = bands[q][0], b1 = bands[q][1];
            if (s >= b0 && s <= b1) c.copy(WHITE);
            else if ((s > b0 - 0.035 && s < b0) || (s > b1 && s < b1 + 0.035)) c.lerp(cBlk, 0.85);
          }
        },
        fins: [{ s0: 0.2, s1: 0.76, side: 1, h: function (u) { return 0.06 + 0.035 * Math.sin(u * 9.4); }, col: edged(or, cBlk), n: 6 },
        { s0: 0.2, s1: 0.42, side: -1, h: function (u) { return 0.08 * Math.sin(u * 3.1); }, col: edged(or, cBlk), n: 3 },
        { s0: 0.55, s1: 0.66, side: -1, h: function (u) { return 0.09; }, col: edged(or, cBlk), sweep: 0.6, n: 2 }],
        pect: { s: 0.64, v: -0.2, size: 0.15, col: or, tip: cBlk },
        eye: { s: 0.87, v: 0.22, r: 0.04, iris: K(0xffa040) },
        tail: { o: or, pts: [[0, 0.07], [-0.15, 0.13], [-0.24, 0.07], [-0.27, 0], [-0.24, -0.07], [-0.15, -0.13], [0, -0.07]], cols: [or, cBlk, cBlk, cBlk, cBlk, cBlk, or] }
      };
      var ye = K(0xffe01a), yeP = K(0xfff08a), yeD = K(0xf0c400);
      SPEC.ytang = {
        len: 0.16, h: 0.30, w: 0.058, a: 1.4, b: 0.72, N: 28, M: 18,
        col: function (s, v, c) { c.copy(ye).lerp(yeP, sm(-0.2, -1, v) * 0.5); if (s < 0.09 && Math.abs(v) < 0.3) c.lerp(WHITE, 0.6); },
        fins: [{ s0: 0.1, s1: 0.8, side: 1, h: function (u) { return 0.06 + 0.11 * (1 - u) * Math.min(1, u * 6 + 0.4); }, col: edged(ye, yeD), sweep: 0.25, n: 7 },
        { s0: 0.1, s1: 0.56, side: -1, h: function (u) { return 0.05 + 0.10 * (1 - u) * Math.min(1, u * 6 + 0.4); }, col: edged(ye, yeD), sweep: 0.25, n: 5 }],
        pect: { s: 0.68, v: -0.05, size: 0.13, col: yeD, tip: K(0xffe860) },
        eye: { s: 0.84, v: 0.3, r: 0.028, iris: K(0xfff2a0) },
        tail: { o: ye, pts: [[0, 0.06], [-0.2, 0.15], [-0.17, 0], [-0.2, -0.15], [0, -0.06]], cols: [ye, yeD, ye, yeD, ye] }
      };
      var rb = K(0x1848d8), rb2 = K(0x2c74ff), ry = K(0xffd81a);
      SPEC.regal = {
        len: 0.19, h: 0.235, w: 0.062, a: 1.3, b: 0.7, N: 40, M: 20,
        col: function (s, v, c) {
          c.copy(rb).lerp(rb2, sm(0.6, -0.6, v) * 0.6);
          var blk = 0, ex = (s - 0.45) / 0.2, ey = v / 0.38, d = Math.sqrt(ex * ex + ey * ey);
          if (s > 0.1 && s < 0.8 && v > 0.42) blk = 1;
          if (d > 1.0 && d < 1.55 && v > -0.6 && s < 0.79) blk = 1;
          if (s < 0.3 && v > 0.12) blk = 1;
          c.lerp(BLACK, blk);
          if (s < 0.2 - Math.abs(v) * 0.16) c.copy(ry);
        },
        fins: [{ s0: 0.12, s1: 0.8, side: 1, h: function (u) { return 0.045 + 0.02 * Math.sin(u * 3.1); }, col: edged(rb2, BLACK), n: 6 },
        { s0: 0.12, s1: 0.56, side: -1, h: function (u) { return 0.045; }, col: edged(rb2, BLACK), n: 4 }],
        pect: { s: 0.7, v: -0.1, size: 0.12, col: rb, tip: ry },
        eye: { s: 0.86, v: 0.28, r: 0.026, iris: K(0x30364a) },
        tail: { o: ry, pts: [[0, 0.06], [-0.21, 0.14], [-0.2, 0.06], [-0.19, 0], [-0.2, -0.06], [-0.21, -0.14], [0, -0.06]], cols: [BLACK, BLACK, ry, ry, ry, BLACK, BLACK] }
      };
      var sil = K(0xe8e6da), silD = K(0xb8b8b0), bars = [0.82, 0.55, 0.24];
      SPEC.cardinal = {
        len: 0.075, h: 0.23, w: 0.09, a: 1.5, b: 0.6, N: 20, M: 10, breaks: [0.78, 0.86, 0.51, 0.59, 0.20, 0.28],
        col: function (s, v, c) {
          c.copy(sil).lerp(silD, sm(0.2, 1, v) * 0.5);
          for (var q = 0; q < 3; q++) if (Math.abs(s - bars[q]) < 0.04) c.copy(BLACK);
        },
        fins: [{ s0: 0.5, s1: 0.6, side: 1, h: function (u) { return 0.30 - 0.1 * u; }, col: edged(silD, BLACK), sweep: 0.45, n: 2 },
        { s0: 0.18, s1: 0.36, side: 1, h: function (u) { return 0.30 * (1 - u * 0.6); }, col: edged(silD, BLACK), sweep: 0.9, n: 3 },
        { s0: 0.18, s1: 0.36, side: -1, h: function (u) { return 0.28 * (1 - u * 0.6); }, col: edged(silD, BLACK), sweep: 0.9, n: 3 },
        { s0: 0.52, s1: 0.6, side: -1, h: function (u) { return 0.30; }, col: edged(silD, BLACK), sweep: 0.5, n: 2 }],
        pect: { s: 0.66, v: -0.1, size: 0.14, col: sil, tip: WHITE },
        eye: { s: 0.84, v: 0.3, r: 0.05, iris: K(0x202028) },
        tail: { o: sil, pts: [[0, 0.06], [-0.46, 0.30], [-0.16, 0], [-0.46, -0.30], [0, -0.06]], cols: [BLACK, BLACK, sil, BLACK, BLACK] }
      };
      var gy = K(0xf4d21c), gyD = K(0xc49a10), gb = K(0x4aa6ff);
      SPEC.goby = {
        len: 0.065, h: 0.105, w: 0.095, a: 1.75, b: 0.6, N: 18, M: 10, bl: 0.6,
        col: function (s, v, c) { c.copy(gy).lerp(gyD, 0.5 * sm(0.3, 1, Math.sin(s * 34)) * sm(-0.2, 0.6, v)); if (s > 0.6 && ih(Math.floor(s * 30), Math.floor(v * 5), 3) > 0.72) c.lerp(gb, 0.8); },
        fins: [{ s0: 0.15, s1: 0.68, side: 1, h: function (u) { return 0.06 + 0.03 * Math.sin(u * 6.3); }, col: edged(gy, gyD), n: 5 },
        { s0: 0.15, s1: 0.45, side: -1, h: function () { return 0.04; }, col: edged(gy, gyD), n: 3 }],
        pect: { s: 0.68, v: -0.5, size: 0.2, col: gy, tip: yeP },
        eye: { s: 0.86, v: 0.62, r: 0.05, iris: K(0xfff0a0) },
        tail: { o: gy, pts: [[0, 0.05], [-0.14, 0.11], [-0.24, 0.06], [-0.27, 0], [-0.24, -0.06], [-0.14, -0.11], [0, -0.05]], cols: [gy, gyD, gyD, gy, gyD, gyD, gy] }
      };
    })();

    // ───────────────────────── agents ─────────────────────────
    function Agent(x, y, z, len) {
      return {
        x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, hx: 1, hy: 0, hz: 0, yaw: 0, roll: 0, ph: rnd() * TAU, amp: 0.25, spd: 0,
        len: len, sc: 1, pose: 0, flap: 0, wob: 0.3, pa: 0, fix: false, fx: 1, fy: 0, fz: 0, state: 0, timer: 0, fear: 0,
        r1: rnd(), r2: rnd(), tx: x, ty: y, tz: z, serv: 0, wait: 0, ate: -9
      };
    }
    var OBS = [];
    for (k = 0; k < LUMPS.length; k++) OBS.push([LUMPS[k][0], LUMPS[k][1], LUMPS[k][2], LUMPS[k][3] * 1.12 + 0.03, LUMPS[k][4] * 1.12 + 0.03, LUMPS[k][5] * 1.12 + 0.03]);
    OBS.push([AN.x, AN.y + 0.05, AN.z, 0.11, 0.1, 0.11]);
    OBS.push([staghorn.x, staghorn.y + 0.1, staghorn.z, 0.13, 0.15, 0.13]);

    function steerTo(a, tx, ty, tz, vmax, acc, slowR, dt) {
      var dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      var sp = d < slowR ? vmax * d / slowR : vmax, f = d > 1e-6 ? sp / d : 0;
      var ax = dx * f - a.vx, ay = dy * f - a.vy, az = dz * f - a.vz, al = Math.sqrt(ax * ax + ay * ay + az * az), m = acc * dt;
      if (al > m) { m /= al; ax *= m; ay *= m; az *= m; }
      a.vx += ax; a.vy += ay; a.vz += az;
      return d;
    }
    function physics(a, dt, turnK, avoid) {
      var q, len = a.len * a.sc;
      if (!(a.x === a.x && a.y === a.y && a.z === a.z && a.vx === a.vx && a.vy === a.vy && a.vz === a.vz)) {
        a.x = 0; a.y = H * 0.5; a.z = 0; a.vx = a.vy = a.vz = 0; a.hx = 1; a.hy = 0; a.hz = 0;
      }
      if (avoid) {
        for (q = 0; q < OBS.length; q++) {
          var o = OBS[q], ex = (a.x - o[0]) / o[3], ey = (a.y - o[1]) / o[4], ez = (a.z - o[2]) / o[5], e = ex * ex + ey * ey + ez * ez;
          if (e < 1) {
            var gx = ex / o[3], gy = ey / o[4] + 2, gz = ez / o[5] + 1, gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1, f = (1 - e);
            gx /= gl; gy /= gl; gz /= gl;
            a.vx += gx * f * 3.0 * dt; a.vy += gy * f * 3.0 * dt; a.vz += gz * f * 3.0 * dt;
            a.x += gx * f * 0.25 * dt; a.y += gy * f * 0.25 * dt; a.z += gz * f * 0.25 * dt;
          }
        }
      }
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      var mx = XM - 0.012 - len * 0.55, mz = ZM - 0.012 - len * 0.55;
      if (a.x > mx) { a.x = mx; if (a.vx > 0) a.vx = 0; } else if (a.x < -mx) { a.x = -mx; if (a.vx < 0) a.vx = 0; }
      if (a.z > mz) { a.z = mz; if (a.vz > 0) a.vz = 0; } else if (a.z < -mz) { a.z = -mz; if (a.vz < 0) a.vz = 0; }
      var lo = sandY(a.x, a.z) + 0.02 + len * 0.25, hi = H - 0.025 - len * 0.28;
      if (a.y < lo) { a.y = lo; if (a.vy < 0) a.vy = 0; } else if (a.y > hi) { a.y = hi; if (a.vy > 0) a.vy = 0; }
      var sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy + a.vz * a.vz); a.spd = sp;
      var tx = a.hx, ty = a.hy, tz = a.hz, has = false;
      if (a.fix) { tx = a.fx; ty = a.fy; tz = a.fz; has = true; }
      else if (sp > 0.02) { tx = a.vx / sp; ty = a.vy / sp; tz = a.vz / sp; has = true; }
      if (has) {
        if (tx * a.hx + ty * a.hy + tz * a.hz < -0.9) { tx += -a.hz * 0.5; tz += a.hx * 0.5; }
        var kk = 1 - Math.exp(-dt * turnK);
        a.hx += (tx - a.hx) * kk; a.hy += (ty - a.hy) * kk; a.hz += (tz - a.hz) * kk;
      }
      var hl = Math.sqrt(a.hx * a.hx + a.hz * a.hz);
      if (hl < 1e-4) { a.hx = 1; a.hz = 0; hl = 1; }
      a.hy = clamp(a.hy, -0.6 * hl, 0.6 * hl);
      hl = Math.sqrt(a.hx * a.hx + a.hy * a.hy + a.hz * a.hz); a.hx /= hl; a.hy /= hl; a.hz /= hl;
      var yaw = Math.atan2(a.hz, a.hx), dyaw = yaw - a.yaw;
      if (dyaw > Math.PI) dyaw -= TAU; else if (dyaw < -Math.PI) dyaw += TAU;
      a.yaw = yaw;
      var rt = dt > 1e-5 ? clamp(dyaw / dt * 0.1, -0.45, 0.45) : 0;
      a.roll += (rt - a.roll) * Math.min(1, dt * 4);
      a.ph += dt * TAU * (1.1 + 1.25 * sp / len);
      if (a.ph > 1e4) a.ph -= TAU * 1000;
      a.amp += ((0.2 + Math.min(0.32, sp / len * 0.07)) - a.amp) * Math.min(1, dt * 6);
    }

    // food
    var MAXF = 64, nFood = 0, fX = new Float32Array(MAXF), fY = new Float32Array(MAXF), fZ = new Float32Array(MAXF),
      fS = new Uint8Array(MAXF), fA = new Float32Array(MAXF), fP = new Float32Array(MAXF);
    var nfI = -1, nfD = 0;
    function nearestFood(x, y, z, R) {
      var best = -1, bd = R * R;
      for (var q = 0; q < nFood; q++) {
        var dx = fX[q] - x, dy = fY[q] - y, dz = fZ[q] - z, d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = q; }
      }
      nfI = best; nfD = Math.sqrt(bd);
    }
    function removeFood(q) {
      nFood--;
      if (q !== nFood) { fX[q] = fX[nFood]; fY[q] = fY[nFood]; fZ[q] = fZ[nFood]; fS[q] = fS[nFood]; fA[q] = fA[nFood]; fP[q] = fP[nFood]; }
    }
    var splashX = 0, splashY = 0, splashZ = 0;
    var foodMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: lin(0xf0a050) }), MAXF);
    foodMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); foodMesh.frustumCulled = false; foodMesh.count = 0; tank.add(foodMesh);

    // chromis shoal
    var NC = 36, chromis = [], gChr = fishGeo(SPEC.chromis);
    var chBody = new THREE.InstancedMesh(gChr.body, fishMat, NC), chTail = new THREE.InstancedMesh(gChr.tail, fishMat, NC);
    [chBody, chTail].forEach(function (m) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; tank.add(m); });
    (function () {
      var c = new THREE.Color();
      for (var q = 0; q < NC; q++) {
        var a = Agent((rnd() - 0.5) * 1.2 * kx, H * (0.5 + rnd() * 0.3), (rnd() - 0.3) * 0.3 * kz, SPEC.chromis.len);
        a.sc = 0.82 + rnd() * 0.36; a.vx = (rnd() - 0.5) * 0.2; a.vz = (rnd() - 0.5) * 0.1; a.hx = a.vx > 0 ? 1 : -1;
        chromis.push(a);
        var t = 0.88 + rnd() * 0.12; c.setRGB(t, 0.94 + rnd() * 0.06, t + (rnd() - 0.5) * 0.08);
        chBody.setColorAt(q, c); chTail.setColorAt(q, c);
      }
    })();

    // individual fish
    var inds = [], geoCache = {};
    function mkInd(name, a, scale) {
      var g = geoCache[name] || (geoCache[name] = fishGeo(SPEC[name]));
      var o = { a: a, g: g, body: new THREE.Mesh(g.body, fishMat), tail: new THREE.Mesh(g.tail, fishMat), fins: new THREE.Mesh(g.fins, fishMat), name: name };
      a.sc = scale || 1;
      [o.body, o.tail, o.fins].forEach(function (m) { m.matrixAutoUpdate = false; m.frustumCulled = false; tank.add(m); });
      inds.push(o); return o;
    }
    var ST = { x: LUMPS[1][0] + 0.15 * ks, y: LUMPS[1][1] + LUMPS[1][4] + 0.03, z: LUMPS[1][2] + LUMPS[1][5] + 0.06 };
    var SPOT = { x: ST.x + 0.03, y: ST.y + 0.06, z: Math.min(ZM - 0.16, ST.z + 0.09) };
    var wr = mkInd('wrasse', Agent(ST.x, ST.y, ST.z, 0.10)).a; wr.wob = 0.35;
    var tangY = mkInd('ytang', Agent(-0.6 * kx, H * 0.55, 0.15 * kz, 0.16)).a;
    var tangR = mkInd('regal', Agent(0.2 * kx, H * 0.4, 0.2 * kz, 0.19)).a;
    var tangs = [tangY, tangR];
    tangY.lp = { ax: 1.2 * kx, y0: 0.52, ay: 0.2, z0: 0.15 * kz, az: 0.13 * kz, om: 0.15, p: 1, th: -0.6, dir: -1, dur: 10 }; tangY.timer = 5;
    tangR.lp = { ax: 1.3 * kx, y0: 0.46, ay: 0.22, z0: 0.13 * kz, az: 0.15 * kz, om: -0.12, p: 2.5, th: 2.9, dir: 1, dur: 11 }; tangR.timer = 27;
    var HOME = { x: AN.x, y: AN.y + 0.085, z: AN.z + 0.03 };
    var clowns = [mkInd('clown', Agent(HOME.x + 0.04, HOME.y, HOME.z, 0.085), 1).a, mkInd('clown', Agent(HOME.x - 0.05, HOME.y + 0.03, HOME.z, 0.085), 0.78).a];
    clowns[0].wob = clowns[1].wob = 0.6;
    var CSP = [{ x: staghorn.x + 0.10, y: staghorn.y + 0.27, z: staghorn.z + 0.16 }, { x: staghorn.x + 0.19, y: staghorn.y + 0.20, z: staghorn.z + 0.22 }];
    var cards = [mkInd('cardinal', Agent(CSP[0].x, CSP[0].y, CSP[0].z, 0.075), 1).a, mkInd('cardinal', Agent(CSP[1].x, CSP[1].y, CSP[1].z, 0.075), 0.9).a];
    cards[0].fix = cards[1].fix = true; cards[0].fx = -0.96; cards[0].fz = 0.25; cards[1].fx = -0.96; cards[1].fz = 0.28; cards[0].hx = cards[1].hx = -1;
    cards[0].timer = 14; cards[1].timer = 22;
    var GH = { x: -0.05 * kx, z: 0.25 * kz };
    var goby = mkInd('goby', Agent(GH.x, sandY(GH.x, GH.z) + 0.012, GH.z, 0.065)).a;
    goby.fix = true; goby.fx = 0.9; goby.fy = 0.14; goby.fz = 0.3; goby.timer = 4; goby.tx = goby.x; goby.tz = goby.z;
    var NFISH = NC + inds.length;

    // mirror
    var MN = { x: Math.cos(Math.PI / 6), z: Math.sin(Math.PI / 6) };
    var M0 = { x: -XM + 0.078, y: sandY(-XM + 0.08, 0.1 * kz) + 0.03 + 0.1, z: 0.1 * kz };
    var mirrorOn = false, mirrorT = 0, mirrorArrived = false, mirrorCyc = -1, mirrorVisits = 0, cleanings = 0, client = -1, wrasseState = 'station';
    var mirrorG = new THREE.Group(); mirrorG.position.set(M0.x, M0.y, M0.z); mirrorG.rotation.y = Math.atan2(MN.x, MN.z); mirrorG.visible = false; tank.add(mirrorG);
    (function () {
      var B = new Builder();
      B.v(-0.125, -0.1, 0, 0.20, 0.42, 0.70); B.v(0.125, -0.1, 0, 0.24, 0.48, 0.76); B.v(0.125, 0.1, 0, 0.56, 0.80, 0.97); B.v(-0.125, 0.1, 0, 0.48, 0.74, 0.94);
      B.quad(0, 1, 2, 3);
      var face = new THREE.Mesh(B.geom(THREE), new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1,
        stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp
      }));
      face.renderOrder = 6; mirrorG.add(face);
      var back = new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.212), new THREE.MeshBasicMaterial({ color: lin(0x20242c) }));
      back.rotation.y = Math.PI; back.position.z = -0.003; mirrorG.add(back);
      var fm = new THREE.MeshBasicMaterial({ color: lin(0xcfd6de) });
      [[0.262, 0.006, 0, 0.103], [0.262, 0.006, 0, -0.103], [0.006, 0.2, 0.128, 0], [0.006, 0.2, -0.128, 0]].forEach(function (f) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(f[0], f[1], 0.006), fm); m.position.set(f[2], f[3], 0); mirrorG.add(m);
      });
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.262, 0.03, 0.03), fm); foot.position.set(0, -0.115, -0.012); mirrorG.add(foot);
    })();
    var reflMat = new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, color: lin(0xd0dcec), transparent: true,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc
    });
    var wrInd = inds[0];
    var reflB = new THREE.Mesh(wrInd.g.body, reflMat), reflT = new THREE.Mesh(wrInd.g.tail, reflMat), reflF = new THREE.Mesh(wrInd.g.fins, reflMat);
    [reflB, reflT, reflF].forEach(function (m) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 7; m.visible = false; tank.add(m); });
    var RM = new THREE.Matrix4();
    (function () {
      var nx = MN.x, nz = MN.z, d = nx * M0.x + nz * M0.z;
      RM.set(1 - 2 * nx * nx, 0, -2 * nx * nz, 2 * d * nx, 0, 1, 0, 0, -2 * nx * nz, 0, 1 - 2 * nz * nz, 2 * d * nz, 0, 0, 0, 1);
    })();

    // shrimp
    var shrimp = new THREE.Group(), antennae = [];
    (function () {
      var B = new Builder(), len = 0.06, N = 10, M = 12, q, r;
      for (q = 0; q <= N; q++) {
        var s = q / N, rad = 0.085 * len * (0.35 + 0.65 * Math.sin(Math.PI * (0.12 + 0.8 * s))) * (s > 0.55 ? 1.25 : 1);
        var sy = 0.16 * len * Math.sin(Math.PI * s) - (s < 0.3 ? (0.3 - s) * 0.3 * len : 0);
        for (r = 0; r < M; r++) {
          var a = r / M * TAU, v = Math.sin(a), c = v > 0.95 ? [1, 1, 1] : v > 0.3 ? [0.86, 0.10, 0.12] : [0.95, 0.66, 0.26];
          B.v((s - 0.5) * len, sy + rad * v * 1.25, rad * Math.cos(a), c[0], c[1], c[2]);
        }
      }
      for (q = 0; q < N; q++) for (r = 0; r < M; r++) { var a0 = q * M + r, b0 = q * M + (r + 1) % M; B.quad(a0, b0, b0 + M, a0 + M); }
      var t0 = B.v(-0.5 * len, 0, 0, 0.86, 0.10, 0.12);   // tail fan
      for (q = -2; q <= 2; q++) B.v(-0.5 * len - 0.016, -0.004 + Math.abs(q) * -0.001, q * 0.005, q % 2 ? 1 : 0.9, q % 2 ? 1 : 0.15, q % 2 ? 1 : 0.15);
      for (q = 0; q < 4; q++) B.tri(t0, t0 + 1 + q, t0 + 2 + q);
      for (q = 0; q < 4; q++) [-1, 1].forEach(function (sg) {   // legs
        var lx = (0.1 + q * 0.09) * len, i0 = B.v(lx, 0.003, sg * 0.003, 0.95, 0.8, 0.6);
        B.v(lx + 0.0015, 0.003, sg * 0.003, 0.95, 0.8, 0.6); B.v(lx + 0.004, -0.016, sg * 0.014, 1, 1, 1); B.tri(i0, i0 + 1, i0 + 2);
      });
      shrimp.add(new THREE.Mesh(B.geom(THREE), fishMat));
      var A2 = new Builder(), w = 0.0011;
      A2.v(0, -w, 0, 1, 1, 1); A2.v(0, w, 0, 1, 1, 1); A2.v(1, 0, 0, 1, 1, 1); A2.v(0, 0, -w, 1, 1, 1); A2.v(0, 0, w, 1, 1, 1);
      A2.tri(0, 1, 2); A2.tri(3, 4, 2);
      var ag = A2.geom(THREE);
      [[0.08, 0.5, 0.5], [0.08, 0.5, -0.5], [0.07, 0.15, 1.0], [0.07, 0.15, -1.0], [0.05, 0.9, 0.2], [0.05, 0.9, -0.2]].forEach(function (d, n) {
        var m = new THREE.Mesh(ag, fishMat); m.position.set(0.5 * len, 0.004, (n % 2 ? -1 : 1) * 0.002);
        m.scale.set(d[0], 1, 1); m.userData = { z: d[1], y: -d[2], p: n * 1.3 }; shrimp.add(m); antennae.push(m);
      });
      rockP(8, 0.1, 1, 0.25);
      shrimp.position.set(RP.x, RP.y + 0.017, RP.z); shrimp.rotation.y = -0.6; tank.add(shrimp);
    })();

    // ───────────────────────── simulation ─────────────────────────
    var simT = 0;
    function feed(x, y) {
      x = clamp(+x || 0, -XM + 0.06, XM - 0.06); y = clamp(y == null ? H : +y, 0.12, H - 0.03);
      var z0 = 0.12 * kz;
      for (var q = 0; q < 12 && nFood < MAXF; q++) {
        fX[nFood] = clamp(x + (rnd() - 0.5) * 0.12, -XM + 0.03, XM - 0.03); fY[nFood] = clamp(y + (rnd() - 0.5) * 0.06, 0.1, H - 0.01);
        fZ[nFood] = clamp(z0 + (rnd() - 0.5) * 0.2, -ZM + 0.05, ZM - 0.05); fS[nFood] = 0; fA[nFood] = 0; fP[nFood] = rnd() * TAU; nFood++;
      }
      splashX = x; splashY = y; splashZ = z0;
      for (q = 0; q < NC; q++) {
        var a = chromis[q], dx = a.x - x, dy = a.y - y, dz = a.z - z0;
        if (dx * dx + dy * dy + dz * dz < 1.3) a.fear = 1;
      }
    }
    function tryEat(a, R) {
      nearestFood(a.x + a.hx * a.len * a.sc * 0.4, a.y + a.hy * a.len * a.sc * 0.4, a.z + a.hz * a.len * a.sc * 0.4, R);
      if (nfI >= 0 && nfD < 0.022 + a.len * a.sc * 0.18 && simT - a.ate > 0.7) { a.ate = simT; removeFood(nfI); nfI = -1; return true; }
      return false;
    }
    function release(a) { a.state = 0; a.fix = false; a.timer = 26 + rnd() * 24; a.serv = 0; a.wait = 0; client = -1; }

    function sim(dt) {
      simT += dt;
      var q, p, a, b, dx, dy, dz, d, d2;
      // food
      for (q = nFood - 1; q >= 0; q--) {
        if (fS[q] === 0) {
          fY[q] -= 0.042 * dt; fX[q] += Math.sin(simT * 1.3 + fP[q]) * 0.006 * dt; fZ[q] += Math.cos(simT * 1.1 + fP[q]) * 0.004 * dt;
          if (fY[q] <= sandY(fX[q], fZ[q]) + 0.004) { fS[q] = 1; fA[q] = 0; }
        } else { fA[q] += dt; if (fA[q] > 14) removeFood(q); }
      }
      // shoal
      var wx = 0.85 * XM * Math.sin(simT * 0.11 + 1), wy = H * (0.6 + 0.16 * Math.sin(simT * 0.17)), wz = (0.06 + 0.17 * Math.sin(simT * 0.23)) * kz;
      var fd = Math.exp(-dt * 1.5);
      for (q = 0; q < NC; q++) {
        a = chromis[q];
        var sx = 0, sy = 0, sz = 0, cx = 0, cy = 0, cz = 0, avx = 0, avy = 0, avz = 0, n = 0;
        for (p = 0; p < NC; p++) {
          if (p === q) continue;
          b = chromis[p]; dx = b.x - a.x; dy = b.y - a.y; dz = b.z - a.z; d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 0.09) {
            n++; cx += b.x; cy += b.y; cz += b.z; avx += b.vx; avy += b.vy; avz += b.vz;
            if (d2 < 0.0144) { d = Math.sqrt(d2) + 1e-5; var f = (0.12 - d) / (0.12 * d); sx -= dx * f; sy -= dy * f; sz -= dz * f; }
          }
        }
        var ax = sx * 2.6, ay = sy * 2.6, az = sz * 2.6;
        if (n) { ax += (cx / n - a.x) * 0.7 + (avx / n - a.vx) * 1.3; ay += (cy / n - a.y) * 0.9 + (avy / n - a.vy) * 1.3; az += (cz / n - a.z) * 0.9 + (avz / n - a.vz) * 1.3; }
        dx = wx - a.x; dy = wy - a.y; dz = wz - a.z; d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-5;
        var wk = Math.min(0.35, d * 0.45) / d; ax += dx * wk; ay += dy * wk; az += dz * wk;
        ax += Math.sin(simT * 1.3 + a.r1 * 40) * 0.09; ay += Math.sin(simT * 1.7 + a.r2 * 40) * 0.06; az += Math.cos(simT * 1.1 + a.r1 * 23) * 0.07;
        var wm = 0.22;
        if (a.x > XM - wm) ax -= (a.x - XM + wm) * 14; else if (a.x < -XM + wm) ax -= (a.x + XM - wm) * 14;
        if (a.z > ZM - 0.14) az -= (a.z - ZM + 0.14) * 14; else if (a.z < -ZM + 0.14) az -= (a.z + ZM - 0.14) * 14;
        if (a.y > H * 0.88) ay -= (a.y - H * 0.88) * 14; else if (a.y < H * 0.3) ay -= (a.y - H * 0.3) * 6;
        var calm = (1 - a.fear) * (1 - a.fear);
        if (nFood) {
          nearestFood(a.x, a.y, a.z, 1.4);
          if (nfI >= 0) { d = nfD + 1e-5; ax += (fX[nfI] - a.x) / d * 2.0 * calm; ay += (fY[nfI] - a.y) / d * 2.0 * calm; az += (fZ[nfI] - a.z) / d * 2.0 * calm; if (a.fear < 0.3) tryEat(a, 0.1); }
        }
        if (a.fear > 0.01) {
          dx = a.x - splashX; dy = a.y - splashY - 0.1; dz = a.z - splashZ; d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.02;
          ax += dx / d * 6 * a.fear; ay += dy / d * 4 * a.fear; az += dz / d * 3 * a.fear;
          a.fear *= fd;
        } else a.fear = 0;
        var sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy + a.vz * a.vz) + 1e-5, pref = 0.13 + 0.06 * a.r2 + 0.5 * a.fear;
        ax += a.vx / sp * (pref - sp) * 3; az += a.vz / sp * (pref - sp) * 3; ay += -a.vy * 1.2;
        var al = Math.sqrt(ax * ax + ay * ay + az * az), am = 1.4 + 6 * a.fear;
        if (al > am) { am /= al; ax *= am; ay *= am; az *= am; }
        a.vx += ax * dt; a.vy += ay * dt * 0.7; a.vz += az * dt;
        sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy + a.vz * a.vz); var vm = 0.32 + 0.6 * a.fear;
        if (sp > vm) { vm /= sp; a.vx *= vm; a.vy *= vm; a.vz *= vm; }
        physics(a, dt, 7, true);
      }
      // tangs
      for (q = 0; q < 2; q++) {
        a = tangs[q]; var lp = a.lp;
        if (a.state === 0) {
          lp.th += dt * lp.om;
          if (lp.th > 1e4 || lp.th < -1e4) lp.th = 0;
          nearestFood(a.x, a.y, a.z, 0.8);
          if (nfI >= 0) { steerTo(a, fX[nfI], fY[nfI], fZ[nfI], 0.3, 0.8, 0.02, dt); tryEat(a, 0.12); }
          else steerTo(a, lp.ax * Math.sin(lp.th), H * (lp.y0 + lp.ay * Math.sin(2 * lp.th + lp.p)), lp.z0 + lp.az * Math.cos(lp.th), 0.2, 0.45, 0.12, dt);
          a.timer -= dt;
          if (a.timer <= 0) { if (client < 0 && !nFood) { client = q; a.state = 1; a.wait = 0; } else a.timer = 5; }
          a.pose += (0 - a.pose) * Math.min(1, dt * 3);
        } else if (a.state === 1) {
          d = steerTo(a, SPOT.x, SPOT.y, SPOT.z, 0.2, 0.5, 0.3, dt); a.wait += dt;
          if (d < 0.035 || a.wait > 40) { a.state = 2; a.serv = 0; a.wait = 0; lp.dir = a.hx >= 0 ? 1 : -1; }
        } else {
          steerTo(a, SPOT.x + 0.006 * Math.sin(simT * 0.7), SPOT.y + 0.008 * Math.sin(simT * 0.9), SPOT.z, 0.05, 0.4, 0.05, dt);
          a.fix = true; a.fx = lp.dir * 0.9; a.fy = 0.38; a.fz = 0.1;
          a.pose += (1 - a.pose) * Math.min(1, dt * 2.5); a.wait += dt;
          if (a.serv > lp.dur) { cleanings++; release(a); }
          else if (a.wait > 8 && a.serv < 0.01) release(a);
          else if (a.wait > 40) release(a);
        }
        physics(a, dt, a.state === 2 ? 2.5 : 3.2, a.state !== 2);
      }
      // wrasse
      a = wr; a.pa = 0; a.fix = false;
      var cl = client >= 0 ? tangs[client] : null;
      if (mirrorOn) {
        var tvx = -MN.z, tvz = MN.x, off, dist;
        if (!mirrorArrived) {
          d = steerTo(a, M0.x + MN.x * 0.13, M0.y + 0.01, M0.z + MN.z * 0.13, 0.32, 0.9, 0.15, dt);
          wrasseState = 'mirror: display';
          if (d < 0.1) { mirrorArrived = true; mirrorT = 0; mirrorCyc = -1; mirrorVisits++; }
        } else {
          mirrorT += dt;
          if (mirrorT < 20) {
            wrasseState = 'mirror: display';
            off = 0.095 * Math.sin(mirrorT * 6.3); dist = 0.065 + 0.03 * Math.sin(mirrorT * 4.7);
            steerTo(a, M0.x + MN.x * dist + tvx * off, M0.y + 0.045 * Math.sin(mirrorT * 3.1), M0.z + MN.z * dist + tvz * off, 0.5, 3.5, 0.03, dt);
          } else if (mirrorT < 50) {
            wrasseState = 'mirror: testing';
            var ct = (mirrorT - 20) / 5, cyc = Math.floor(ct), u = ct - cyc, yy = M0.y;
            if (cyc !== mirrorCyc) { mirrorCyc = cyc; mirrorVisits++; }
            if (u < 0.2) { off = -0.09 + 0.18 * (u / 0.2); dist = 0.06; }
            else if (u < 0.5) { off = 0.09; dist = 0.05; a.fix = true; a.fx = -MN.x; a.fy = 0; a.fz = -MN.z; }
            else if (u < 0.7) { off = 0.09 - 0.18 * ((u - 0.5) / 0.2); dist = 0.06; }
            else { off = -0.09; dist = 0.07; yy += 0.05 * Math.sin(mirrorT * 7); a.pa = 0.3 * Math.sin(mirrorT * 7 + 1.5); a.fix = true; a.fx = tvx; a.fy = 0; a.fz = tvz; }
            steerTo(a, M0.x + MN.x * dist + tvx * off, yy, M0.z + MN.z * dist + tvz * off, 0.35, 1.6, 0.04, dt);
          } else {
            wrasseState = 'mirror: calm';
            var c2 = Math.floor((mirrorT - 50) / 8);
            if (c2 !== mirrorCyc) { mirrorCyc = c2; mirrorVisits++; }
            off = 0.075 * Math.sin(mirrorT * 0.55); dist = 0.055 + 0.015 * Math.sin(mirrorT * 0.23);
            steerTo(a, M0.x + MN.x * dist + tvx * off, M0.y + 0.03 * Math.sin(mirrorT * 0.31), M0.z + MN.z * dist + tvz * off, 0.08, 0.3, 0.05, dt);
            if (Math.sin(mirrorT * 0.55 + 0.6) > 0.8) { a.fix = true; a.fx = -MN.x * 0.8 + tvx * 0.6; a.fy = 0; a.fz = -MN.z * 0.8 + tvz * 0.6; }
          }
        }
      } else if (cl && cl.state === 2) {
        wrasseState = 'cleaning';
        var along = Math.sin(simT * 1.0) * 0.34 * cl.len;
        d = steerTo(a, cl.x + cl.hx * along, cl.y + cl.hy * along + 0.035 * Math.sin(simT * 0.63) + 0.006 * Math.sin(simT * 13), cl.z + 0.042, 0.2, 1.0, 0.05, dt);
        if (d < 0.1) {
          cl.serv += dt; a.pa = 0.25 * Math.sin(simT * 13);
          var sgn = Math.cos(simT * 1.0) >= 0 ? 1 : -1;   // travel flank-on, parallel to the client
          a.fix = true; a.fx = cl.hx * sgn; a.fy = cl.hy * sgn; a.fz = cl.hz * sgn + 0.05;
        }
      } else {
        wrasseState = 'station';
        steerTo(a, ST.x + 0.05 * Math.sin(simT * 0.5), ST.y + 0.03 * Math.sin(simT * 0.8), ST.z + 0.035 * Math.sin(simT * 0.33), 0.12, 0.5, 0.08, dt);
        if (cl) a.pa = 0.3 * Math.sin(simT * 12);   // advertising dance as a client approaches
        if (Math.abs(a.x - ST.x) < 0.15 && Math.abs(a.z - ST.z) < 0.15) { a.fix = true; a.fx = a.hx >= 0 ? 0.98 : -0.98; a.fy = 0; a.fz = 0.15; }
      }
      physics(a, dt, 6, true);
      // clownfish
      for (q = 0; q < 2; q++) {
        a = clowns[q]; a.timer -= dt;
        nearestFood(a.x, a.y, a.z, 0.35);
        if (nfI >= 0 && Math.abs(fX[nfI] - HOME.x) < 0.45) { steerTo(a, fX[nfI], fY[nfI], fZ[nfI], 0.28, 1.0, 0.02, dt); tryEat(a, 0.1); }
        else {
          if (a.timer <= 0) {
            a.timer = 0.8 + rnd() * 2.2;
            a.tx = HOME.x + (rnd() - 0.5) * 0.2; a.ty = HOME.y + (rnd() - 0.35) * 0.09; a.tz = HOME.z + (rnd() - 0.4) * 0.16;
          }
          steerTo(a, a.tx, a.ty, a.tz, 0.11, 0.5, 0.06, dt);
        }
        physics(a, dt, 5, false);
      }
      // cardinals
      for (q = 0; q < 2; q++) {
        a = cards[q]; a.timer -= dt;
        if (a.timer <= 0) { a.timer = 16 + rnd() * 18; a.fx = -a.fx; }
        steerTo(a, CSP[q].x + 0.012 * Math.sin(simT * 0.31 + q * 2), CSP[q].y + 0.01 * Math.sin(simT * 0.43 + q), CSP[q].z + 0.008 * Math.sin(simT * 0.27 + q * 3), 0.03, 0.1, 0.05, dt);
        physics(a, dt, 1.2, false);
        a.flap = 0.5 + 0.5 * Math.sin(simT * 9 + q * 2);
      }
      // goby
      a = goby; a.timer -= dt;
      if (a.state === 0) {
        if (a.timer <= 0) {
          nearestFood(a.x, a.y, a.z, 0.4);
          if (nfI >= 0 && fS[nfI] === 1) { a.tx = fX[nfI]; a.tz = fZ[nfI]; }
          else { a.tx = clamp(GH.x + (rnd() - 0.5) * 0.36, -XM + 0.1, XM - 0.1); a.tz = clamp(GH.z + (rnd() - 0.5) * 0.12, -ZM + 0.08, ZM - 0.07); }
          a.state = 1;
        }
      } else {
        dx = a.tx - a.x; dz = a.tz - a.z; d = Math.sqrt(dx * dx + dz * dz);
        if (d < 0.004) { a.state = 0; a.timer = 3 + rnd() * 6; a.spd = 0; tryEat(a, 0.06); }
        else { var stp = Math.min(d, 0.22 * dt); a.x += dx / d * stp; a.z += dz / d * stp; a.fx = dx / d * 0.98; a.fz = dz / d * 0.98; a.spd = 0.2; }
      }
      a.y = sandY(a.x, a.z) + 0.013;
      if (!(a.x === a.x && a.z === a.z)) { a.x = GH.x; a.z = GH.z; }
      var gk = 1 - Math.exp(-dt * 8);
      a.hx += (a.fx - a.hx) * gk; a.hy += (0.14 - a.hy) * gk; a.hz += (a.fz - a.hz) * gk;
      d = Math.sqrt(a.hx * a.hx + a.hy * a.hy + a.hz * a.hz);
      if (d < 1e-3 || Math.sqrt(a.hx * a.hx + a.hz * a.hz) < 1e-3) { a.hx = 1; a.hy = 0; a.hz = 0; d = 1; }
      a.hx /= d; a.hy /= d; a.hz /= d;
      a.ph += dt * TAU * (0.6 + a.spd * 20); a.amp = 0.12 + a.spd; if (a.state === 0) a.spd = 0;
    }

    // ───────────────────────── posing ─────────────────────────
    var Xx, Xy, Xz, Yx, Yy, Yz, Zx, Zy, Zz, Tx, Ty, Tz, Ux, Uy, Uz;
    function basis(a) {
      var fx = a.hx, fy = a.hy + a.pa, fz = a.hz, l = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= l; fy /= l; fz /= l;
      var zl = Math.sqrt(fx * fx + fz * fz) || 1, zx = -fz / zl, zz = fx / zl;
      var yx = -zz * fy, yy = zz * fx - zx * fz, yz = zx * fy;
      var cr = Math.cos(a.roll), sr = Math.sin(a.roll);
      Yx = yx * cr + zx * sr; Yy = yy * cr; Yz = yz * cr + zz * sr;
      var rzx = zx * cr - yx * sr, rzy = -yy * sr, rzz = zz * cr - yz * sr;
      var w = -a.wob * a.amp * Math.sin(a.ph), cw = Math.cos(w), sw = Math.sin(w);
      Xx = fx * cw - rzx * sw; Xy = fy * cw - rzy * sw; Xz = fz * cw - rzz * sw;
      Zx = fx * sw + rzx * cw; Zy = fy * sw + rzy * cw; Zz = fz * sw + rzz * cw;
      var t = a.amp * 1.5 * Math.sin(a.ph - 1.0), ct = Math.cos(t), st = Math.sin(t);
      Tx = Xx * ct - Zx * st; Ty = Xy * ct - Zy * st; Tz = Xz * ct - Zz * st;
      Ux = Xx * st + Zx * ct; Uy = Xy * st + Zy * ct; Uz = Xz * st + Zz * ct;
    }
    function wBody(e, o, a, s, sy, sz) {
      e[o] = Xx * s; e[o + 1] = Xy * s; e[o + 2] = Xz * s; e[o + 3] = 0;
      e[o + 4] = Yx * s * sy; e[o + 5] = Yy * s * sy; e[o + 6] = Yz * s * sy; e[o + 7] = 0;
      e[o + 8] = Zx * s * sz; e[o + 9] = Zy * s * sz; e[o + 10] = Zz * s * sz; e[o + 11] = 0;
      e[o + 12] = a.x; e[o + 13] = a.y; e[o + 14] = a.z; e[o + 15] = 1;
    }
    function wTail(e, o, a, s, tx) {
      e[o] = Tx * s; e[o + 1] = Ty * s; e[o + 2] = Tz * s; e[o + 3] = 0;
      e[o + 4] = Yx * s; e[o + 5] = Yy * s; e[o + 6] = Yz * s; e[o + 7] = 0;
      e[o + 8] = Ux * s; e[o + 9] = Uy * s; e[o + 10] = Uz * s; e[o + 11] = 0;
      e[o + 12] = a.x + Xx * s * tx; e[o + 13] = a.y + Xy * s * tx; e[o + 14] = a.z + Xz * s * tx; e[o + 15] = 1;
    }
    function pose(t) {
      var q, a, e, o;
      e = chBody.instanceMatrix.array; var e2 = chTail.instanceMatrix.array;
      for (q = 0; q < NC; q++) { a = chromis[q]; basis(a); wBody(e, q * 16, a, a.sc, 1, 1); wTail(e2, q * 16, a, a.sc, gChr.tailX); }
      chBody.instanceMatrix.needsUpdate = true; chTail.instanceMatrix.needsUpdate = true;
      for (q = 0; q < inds.length; q++) {
        o = inds[q]; a = o.a; basis(a);
        wBody(o.body.matrix.elements, 0, a, a.sc, 1, 1);
        wBody(o.fins.matrix.elements, 0, a, a.sc, 1 + 0.28 * a.pose, 1 + 0.8 * a.pose + 0.5 * a.flap + 0.25 * Math.sin(a.ph * 0.5));
        wTail(o.tail.matrix.elements, 0, a, a.sc, o.g.tailX);
        o.body.matrixWorldNeedsUpdate = o.fins.matrixWorldNeedsUpdate = o.tail.matrixWorldNeedsUpdate = true;
      }
      var showR = false;
      if (mirrorOn) {
        var dd = (wr.x - M0.x) * MN.x + (wr.z - M0.z) * MN.z;
        showR = dd > 0 && dd < 0.45;
        if (showR) {
          reflB.matrix.multiplyMatrices(RM, wrInd.body.matrix); reflT.matrix.multiplyMatrices(RM, wrInd.tail.matrix); reflF.matrix.multiplyMatrices(RM, wrInd.fins.matrix);
          reflB.matrixWorldNeedsUpdate = reflT.matrixWorldNeedsUpdate = reflF.matrixWorldNeedsUpdate = true;
        }
      }
      reflB.visible = reflT.visible = reflF.visible = showR;
      // food
      e = foodMesh.instanceMatrix.array;
      for (q = 0; q < nFood; q++) {
        o = q * 16; var s = 0.0058 * (fS[q] ? clamp((14 - fA[q]) / 2, 0, 1) : 1), c = Math.cos(fP[q] + t * 2 * (1 - fS[q])), sn = Math.sin(fP[q] + t * 2 * (1 - fS[q]));
        e[o] = c * s; e[o + 1] = sn * s; e[o + 2] = 0; e[o + 3] = 0; e[o + 4] = -sn * s; e[o + 5] = c * s; e[o + 6] = 0; e[o + 7] = 0;
        e[o + 8] = 0; e[o + 9] = 0; e[o + 10] = s; e[o + 11] = 0; e[o + 12] = fX[q]; e[o + 13] = fY[q]; e[o + 14] = fZ[q]; e[o + 15] = 1;
      }
      foodMesh.count = nFood; foodMesh.instanceMatrix.needsUpdate = true;
      // bubbles
      e = bubbles.instanceMatrix.array;
      for (q = 0; q < NB; q++) {
        o = q * 16; var u = bubP[q * 4] + t * bubP[q * 4 + 1]; u -= Math.floor(u);
        var side = q & 1 ? 1 : -1, bx = side * (XM - 0.07) + Math.sin(t * 2.3 + bubP[q * 4 + 3]) * (0.004 + 0.02 * u), by = 0.07 + u * (H - 0.075);
        var bz = -ZM + 0.09 + Math.cos(t * 1.9 + bubP[q * 4 + 3] * 2) * (0.004 + 0.015 * u), bs = bubP[q * 4 + 2] * (0.7 + 0.6 * u);
        e[o] = bs; e[o + 1] = 0; e[o + 2] = 0; e[o + 3] = 0; e[o + 4] = 0; e[o + 5] = bs * 1.1; e[o + 6] = 0; e[o + 7] = 0;
        e[o + 8] = 0; e[o + 9] = 0; e[o + 10] = bs; e[o + 11] = 0; e[o + 12] = bx; e[o + 13] = by; e[o + 14] = bz; e[o + 15] = 1;
      }
      bubbles.instanceMatrix.needsUpdate = true;
      // anemone tentacles
      e = tentMesh.instanceMatrix.array;
      var cur = 0.18 * Math.sin(t * 0.5);
      for (q = 0; q < NT; q++) {
        o = q * 16; var b = q * 8, ph = tentBase[b + 6], sc = tentBase[b + 7];
        var dx = tentBase[b + 3] + Math.sin(t * 1.2 + ph) * 0.22 + cur, dy = tentBase[b + 4], dz = tentBase[b + 5] + Math.cos(t * 0.9 + ph * 1.7) * 0.2;
        var l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
        // X = normalize(Y × (0,0,1)), Z = X × Y
        var x1 = dy, x2 = -dx, xl = Math.sqrt(x1 * x1 + x2 * x2) || 1; x1 /= xl; x2 /= xl;
        var z1 = x2 * dz, z2 = -x1 * dz, z3 = x1 * dy - x2 * dx;
        e[o] = x1 * sc; e[o + 1] = x2 * sc; e[o + 2] = 0; e[o + 3] = 0; e[o + 4] = dx * sc; e[o + 5] = dy * sc; e[o + 6] = dz * sc; e[o + 7] = 0;
        e[o + 8] = z1 * sc; e[o + 9] = z2 * sc; e[o + 10] = z3 * sc; e[o + 11] = 0; e[o + 12] = tentBase[b]; e[o + 13] = tentBase[b + 1]; e[o + 14] = tentBase[b + 2]; e[o + 15] = 1;
      }
      tentMesh.instanceMatrix.needsUpdate = true;
      // shrimp antennae
      for (q = 0; q < antennae.length; q++) {
        var m = antennae[q], ud = m.userData;
        m.rotation.set(0, ud.y + 0.25 * Math.sin(t * 0.9 + ud.p), ud.z + 0.2 * Math.sin(t * 1.3 + ud.p * 2));
      }
      // light, water
      uTime.value = t;
      uOffA.value.set(t * 0.021, t * 0.013); uOffB.value.set(-t * 0.016, t * 0.024);
      surfTex.offset.set(t * 0.03, t * 0.017);
      for (q = 0; q < shafts.length; q++) {
        var sh = shafts[q], br = 0.42 + 0.3 * Math.sin(t * sh.userData.w + sh.userData.ph) + 0.12 * Math.sin(t * 1.7 + q);
        sh.material.color.setScalar(br < 0.05 ? 0.05 : br);
        sh.position.x = sh.userData.x0 + 0.05 * Math.sin(t * 0.13 + sh.userData.ph);
      }
    }
    function step(t, dt) {
      if (!(dt > 0)) dt = 0; if (dt > 0.1) dt = 0.1;
      if (!(t === t) || t == null) t = simT;
      if (dt > 0) {
        var n = dt > 0.034 ? Math.ceil(dt / 0.034) : 1, h = dt / n;
        for (var q = 0; q < n; q++) sim(h);
      }
      pose(t % 3600);
    }
    function setMirror(on) {
      on = !!on;
      if (on === mirrorOn) return;
      mirrorOn = on; mirrorG.visible = on; mirrorArrived = false; mirrorT = 0; mirrorCyc = -1;
      if (!on) wrasseState = 'station';
    }
    var stateObj = { fish: NFISH, food: 0, cleanings: 0, mirrorVisits: 0, wrasseState: 'station' };
    function state() {
      stateObj.food = nFood; stateObj.cleanings = cleanings; stateObj.mirrorVisits = mirrorVisits; stateObj.wrasseState = wrasseState;
      return stateObj;
    }

    // ───────────────────────── 2D schematic ─────────────────────────
    var sandProf = []; for (i = 0; i <= 32; i++) sandProf.push(sandY(-XM + L * i / 32, 0.1));
    function fish2d(ctx, px, py, s, a, len, hr, body, tail, stripe) {
      var l = len * a.sc * s, dir = a.hx >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(px, py); ctx.scale(dir, 1); ctx.rotate(-Math.asin(clamp(a.hy, -0.7, 0.7)));
      ctx.fillStyle = tail; ctx.beginPath(); ctx.moveTo(-l * 0.4, 0); ctx.lineTo(-l * 0.72, -l * hr * 0.75); ctx.lineTo(-l * 0.72, l * hr * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, l * 0.5, Math.max(1.2, l * hr), 0, 0, TAU); ctx.fill();
      if (stripe) { ctx.strokeStyle = stripe; ctx.lineWidth = Math.max(1, l * hr * 0.7); ctx.beginPath(); ctx.moveTo(l * 0.42, -l * hr * 0.1); ctx.lineTo(-l * 0.45, 0); ctx.stroke(); }
      ctx.restore();
    }
    function draw2d(ctx, w, h) {
      var q, a, pad = Math.max(8, Math.min(w, h) * 0.06);
      var s = Math.min((w - pad * 2) / L, (h - pad * 2) / H), ox = w / 2, oy = h / 2 + H * s / 2;
      function PX(x) { return ox + x * s; } function PY(y) { return oy - y * s; }
      ctx.save();
      ctx.fillStyle = '#061226'; ctx.fillRect(0, 0, w, h);
      var g = ctx.createLinearGradient(0, PY(H), 0, PY(0)); g.addColorStop(0, '#1c5fae'); g.addColorStop(1, '#0a2552');
      ctx.fillStyle = g; ctx.fillRect(PX(-XM), PY(H), L * s, H * s);
      ctx.save(); ctx.beginPath(); ctx.rect(PX(-XM), PY(H), L * s, H * s); ctx.clip();
      ctx.fillStyle = '#3d3558';
      for (q = 0; q < LUMPS.length; q++) { var lu = LUMPS[q]; ctx.beginPath(); ctx.ellipse(PX(lu[0]), PY(lu[1]), lu[3] * s, lu[4] * s, 0, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#e6c9a0'; ctx.lineWidth = Math.max(1, s * 0.006);
      for (q = -3; q <= 3; q++) { ctx.beginPath(); ctx.moveTo(PX(AN.x), PY(AN.y)); ctx.lineTo(PX(AN.x + q * 0.018), PY(AN.y + 0.07 - Math.abs(q) * 0.006)); ctx.stroke(); }
      ctx.fillStyle = '#b9c6d6'; ctx.beginPath(); ctx.moveTo(PX(-XM), PY(0));
      for (q = 0; q <= 32; q++) ctx.lineTo(PX(-XM + L * q / 32), PY(sandProf[q]));
      ctx.lineTo(PX(XM), PY(0)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(PX(ST.x), PY(ST.y + 0.03), 0.11 * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (mirrorOn) {
        ctx.fillStyle = '#cfe6ff'; ctx.fillRect(PX(M0.x - 0.02), PY(M0.y + 0.1), Math.max(2, 0.03 * s), 0.2 * s);
      }
      ctx.fillStyle = '#f0a050';
      for (q = 0; q < nFood; q++) { ctx.beginPath(); ctx.arc(PX(fX[q]), PY(fY[q]), Math.max(1, s * 0.006), 0, TAU); ctx.fill(); }
      for (q = 0; q < NC; q++) { a = chromis[q]; fish2d(ctx, PX(a.x), PY(a.y), s, a, 0.07, 0.2, '#7fe8cf', '#c6fff0'); }
      fish2d(ctx, PX(cards[0].x), PY(cards[0].y), s, cards[0], 0.075, 0.25, '#e6e4d8', '#22242c');
      fish2d(ctx, PX(cards[1].x), PY(cards[1].y), s, cards[1], 0.075, 0.25, '#e6e4d8', '#22242c');
      fish2d(ctx, PX(clowns[0].x), PY(clowns[0].y), s, clowns[0], 0.085, 0.21, '#ff7a18', '#ffffff');
      fish2d(ctx, PX(clowns[1].x), PY(clowns[1].y), s, clowns[1], 0.085, 0.21, '#ff7a18', '#ffffff');
      fish2d(ctx, PX(goby.x), PY(goby.y), s, goby, 0.065, 0.12, '#f4d21c', '#c49a10');
      fish2d(ctx, PX(tangY.x), PY(tangY.y), s, tangY, 0.16, 0.3, '#ffe01a', '#f0c400');
      fish2d(ctx, PX(tangR.x), PY(tangR.y), s, tangR, 0.19, 0.24, '#2458e6', '#ffd81a', '#0b0b12');
      fish2d(ctx, PX(wr.x), PY(wr.y), s, wr, 0.10, 0.11, '#e8f6ff', '#3a8cf4', '#0b0b12');
      ctx.restore();
      ctx.strokeStyle = 'rgba(190,220,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(PX(-XM) + 0.5, PY(H) + 0.5, L * s - 1, H * s - 1);
      ctx.restore();
    }

    pose(0);
    return {
      group: group, step: step, feed: feed, setMirror: setMirror, state: state, pick: pick, light: light, draw2d: draw2d,
      // extras (read-only, for hosts/tests)
      size: { L: L, H: H, D: D, base: base }, station: ST, mirror: M0,
      debug: function () {
        var out = [], q, a;
        for (q = 0; q < NC; q++) { a = chromis[q]; out.push(['chromis', a.x, a.y, a.z, a.hx, a.hy, a.hz]); }
        for (q = 0; q < inds.length; q++) { a = inds[q].a; out.push([inds[q].name, a.x, a.y, a.z, a.hx, a.hy, a.hz]); }
        return out;
      }
    };
  }

  window.LabReef = { create: create };
})();
