/* extras.js: the music (a koto, synthesised in the browser) and the visitors' book (kept in the page's shared store). */
(() => {
  const Lab = window.Lab, el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

  /* ================= music: plucked strings in hirajoshi, the standard koto tuning =================
     Thirteen strings, D G A B-flat D E-flat G A B-flat D E-flat G A. Each note is a Karplus-Strong string computed once.
     Phrases are made up as they go: stepwise lines, octave pairs, a pressed string that bends upward, now and then a falling run. */
  const Music = (() => { let ctx = null, out = null, dry = null, bufs = {}, next = 0, timer = null, on = false, room = 'corridor', water = null, duck = 1;
    const F = [146.83, 196, 220, 233.08, 293.66, 311.13, 392, 440, 466.16, 587.33, 622.25, 783.99, 880], cl = i => Math.max(0, Math.min(12, i)), R = Math.random;
    const string = f => { if (bufs[f]) return bufs[f]; const sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * 3.4), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), ring = new Float32Array(N);
      let lp = 0; for (let i = 0; i < N; i++) { lp = lp * .4 + (R() * 2 - 1) * .6; ring[i] = lp * (i < N * .12 ? i / (N * .12) : 1); }
      const damp = .9972 - f / 90000; let p = 0; for (let i = 0; i < len; i++) { const cur = ring[p], nx = ring[(p + 1) % N]; ring[p] = damp * (cur * .52 + nx * .48); d[i] = cur; p = (p + 1) % N; }
      for (let i = 0; i < 120; i++) d[i] *= i / 120; for (let i = len - 3000; i < len; i++) d[i] *= (len - i) / 3000; return bufs[f] = b; };
    const note = (i, t, vel, bend, rate) => { const s = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; s.buffer = string(F[cl(i)]); const r0 = rate || 1; s.playbackRate.setValueAtTime(r0, t); if (bend) { s.playbackRate.setValueAtTime(r0, t + .12); s.playbackRate.linearRampToValueAtTime(r0 * 1.0595, t + .42); }
      g.gain.setValueAtTime(vel * .5, t); if (pan) { pan.pan.value = (cl(i) - 6) / 14; s.connect(g).connect(pan).connect(dry); } else s.connect(g).connect(dry); s.start(t); };
    const phrase = () => { const lo = room === 'hall' ? 0 : room === 'fish' ? 5 : 2, hi = room === 'hall' ? 7 : room === 'fish' ? 12 : 10, beat = room === 'hall' ? 1.15 : room === 'fish' ? .95 : .82; let s = lo + Math.floor(R() * (hi - lo + 1)), t = next;
      if (R() < .16) { const top = Math.min(12, s + 5); for (let k = 0; k < 6; k++) { note(top - k, t, .22 + .05 * k); t += .085; } note(top - 6 < 0 ? 0 : top - 6, t + .2, .5); t += beat * 2.5; }
      else { const n = 3 + Math.floor(R() * 4); for (let k = 0; k < n; k++) { const dur = beat * [1, 1, .5, 2, 1.5, 1][Math.floor(R() * 6)], last = k === n - 1; note(s, t, .45 + R() * .3, R() < .16 || (last && R() < .4)); if (R() < .22) note(s, t + .012, .3, false, .5); t += last ? dur * 1.6 : dur; s = Math.max(lo, Math.min(hi, s + [-2, -1, -1, 1, 1, 2, 0][Math.floor(R() * 7)])); } }
      next = t + beat * (1.5 + R() * 3.5) * (room === 'fish' ? 1.5 : 1); };
    const tick = () => { if (!on) return; if (next < ctx.currentTime + .1) next = ctx.currentTime + .4; while (next < ctx.currentTime + 2.5) phrase(); };
    const build = () => { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); dry = ctx.createGain(); dry.connect(out);
      const dl = ctx.createDelay(1), fb = ctx.createGain(), lpf = ctx.createBiquadFilter(), wet = ctx.createGain(); dl.delayTime.value = .29; fb.gain.value = .34; lpf.type = 'lowpass'; lpf.frequency.value = 1900; wet.gain.value = .32; dry.connect(dl); dl.connect(lpf); lpf.connect(fb); fb.connect(dl); lpf.connect(wet); wet.connect(out);
      /* water for the fish room: soft filtered noise, slowly swelling */
      const sr = ctx.sampleRate, nb = ctx.createBuffer(1, sr * 4, sr), nd = nb.getChannelData(0); let v = 0; for (let i = 0; i < nd.length; i++) { v = v * .985 + (R() * 2 - 1) * .015; nd[i] = v * 6; } const ns = ctx.createBufferSource(), bp = ctx.createBiquadFilter(); ns.buffer = nb; ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = .6; water = ctx.createGain(); water.gain.value = 0; ns.connect(bp).connect(water).connect(out); ns.start();
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .13; lg.gain.value = 180; lfo.connect(lg).connect(bp.frequency); lfo.start(); };
    return { set(v) { on = v; try { if (v) { if (!ctx) build(); ctx.resume(); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.linearRampToValueAtTime(.55 * duck, ctx.currentTime + 1.2); next = ctx.currentTime + .6; clearInterval(timer); timer = setInterval(tick, 400); tick(); } else if (ctx) { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.linearRampToValueAtTime(0, ctx.currentTime + .6); clearInterval(timer); } } catch (e) {} },
      room(r) { if (r === room || !r) return; room = r; if (ctx && water) water.gain.linearRampToValueAtTime(r === 'fish' ? .5 : 0, ctx.currentTime + 2); },
      duck(q) { duck = q; if (ctx && on) out.gain.linearRampToValueAtTime(.55 * q, ctx.currentTime + .8); }, get on() { return on; } }; })();

  /* ================= the visitors' book ================= */
  const HANDS = [['Brush pen', '"Zen Kurenaido"'], ['Soft pencil', '"Yomogi"'], ['Fountain pen', '"Klee One"']], hand = k => HANDS[Math.max(0, Math.min(2, k | 0))][1] + ',"Bradley Hand","Segoe Print","Comic Sans MS",cursive';
  const Book = Lab.book = { entries: [], state: 'loading', db: null, uid: null, owner: false, subs: [], hand };
  const fire = () => Book.subs.forEach(f => { try { f(); } catch (e) {} });
  (async () => { const to = setTimeout(() => { if (Book.state === 'loading') { Book.state = 'closed'; fire(); } }, 10000);
    try { if (!window.claude || !claude.use) throw 0; const db = await claude.use('db'), user = await claude.use('user'); if (!db) throw 0; Book.db = db; Book.uid = user ? await user.id() : null; Book.owner = user ? await user.isOwner() : false;
      db.collection('book').onSnapshot(snap => { clearTimeout(to); Book.entries = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(e => e && typeof e.text === 'string' && e.text.trim()).sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))).slice(0, 300); Book.state = 'open'; fire(); }, () => { clearTimeout(to); if (Book.state === 'loading') Book.state = 'closed'; fire(); });
    } catch (e) { clearTimeout(to); Book.state = 'closed'; fire(); } })();
  const when = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); };
  Lab.custom = Lab.custom || {};
  Lab.custom.book = () => { const box = el('div', 'book'), form = el('form', 'book-form'), ta = el('textarea'), nm = el('input'), row = el('div', 'row'), sign = el('button', 'sign', 'Sign the book'), note = el('p', 'book-note'), page = el('div', 'book-page'), list = el('div', 'book-list'); let hk = 0, busy = false;
    try { hk = +localStorage.getItem('lab-hand') || 0; } catch (e) {}
    ta.id = 'book-text'; ta.maxLength = 280; ta.rows = 3; ta.placeholder = 'Write a line or two. It appears on the page in handwriting.'; ta.setAttribute('aria-label', 'Your comment'); nm.id = 'book-name'; nm.maxLength = 40; nm.placeholder = 'Sign it (name, place, or leave blank)'; nm.setAttribute('aria-label', 'Your signature'); sign.type = 'submit';
    const prev = el('p', 'ink'), psig = el('p', 'ink sig'); page.append(prev, psig);
    const show = () => { prev.textContent = ta.value || 'Your words will look like this.'; prev.style.opacity = ta.value ? 1 : .45; psig.textContent = nm.value ? '— ' + nm.value : ''; prev.style.fontFamily = psig.style.fontFamily = hand(hk); };
    HANDS.forEach((h, k) => { const b = el('button', '', h[0]); b.type = 'button'; b.style.fontFamily = hand(k); b.setAttribute('aria-pressed', k === hk ? 'true' : 'false'); b.onclick = () => { hk = k; [...row.children].forEach((c, j) => c.setAttribute('aria-pressed', j === k ? 'true' : 'false')); try { localStorage.setItem('lab-hand', String(k)); } catch (e) {} show(); }; row.appendChild(b); });
    ta.oninput = nm.oninput = show; show(); form.append(ta, nm, row, page, sign, note);
    form.onsubmit = async e => { e.preventDefault(); const text = ta.value.trim(); if (!text || busy) { if (!text) note.textContent = 'Write something first.'; return; } if (!Book.db || !Book.uid) { note.textContent = 'The visitors’ book cannot be signed on this site.'; return; }
      busy = true; sign.disabled = true; note.textContent = 'Writing…'; try { await Book.db.doc('book/' + Book.uid).set({ text: text.slice(0, 280), name: nm.value.trim().slice(0, 40), hand: hk, at: new Date().toISOString(), tilt: Math.round((Math.random() - .5) * 30) / 10 }); note.textContent = 'Signed. Thank you. Writing again replaces your entry.'; if (Lab.tone) Lab.tone(587, .5, .03); }
      catch (err) { note.textContent = err && /permission|not_granted|denied|forbidden/i.test(String(err.code || err.message)) ? 'This view can read the book but not sign it. The owner can share the page with you as a contributor.' : 'The book could not be reached just now. Try again in a moment.'; } busy = false; sign.disabled = false; };
    const draw = () => { list.innerHTML = ''; if (Book.state === 'loading') { list.appendChild(el('p', 'book-note', 'Opening the book…')); return; } if (Book.state === 'closed') { list.appendChild(el('p', 'book-note', 'The visitors’ book is not kept on this site.')); return; }
      if (!Book.entries.length) { list.appendChild(el('p', 'book-note', 'No one has signed yet. The first page is yours.')); return; }
      Book.entries.forEach(en => { const a = el('article', 'entry'), p = el('p', 'ink'), s = el('p', 'ink sig'); p.textContent = en.text; s.textContent = (en.name ? '— ' + en.name + ' · ' : '') + when(en.at); p.style.fontFamily = s.style.fontFamily = hand(en.hand); a.style.transform = 'rotate(' + (Math.max(-1.5, Math.min(1.5, +en.tilt || 0))) + 'deg)'; a.append(p, s);
        if (Book.owner || en.id === Book.uid) { const r = el('button', 'rm', en.id === Book.uid ? 'Remove my entry' : 'Remove'); r.type = 'button'; let armed = false; r.onclick = async () => { if (!armed) { armed = true; r.textContent = 'Select again to remove'; return; } try { await Book.db.doc('book/' + en.id).delete(); } catch (e) { r.textContent = 'Could not remove'; } }; a.appendChild(r); } list.appendChild(a); }); };
    Book.subs = Book.subs.filter(f => !f.own); draw.own = true; Book.subs.push(draw); draw();
    if (Book.uid) { const mine = Book.entries.find(e => e.id === Book.uid); if (mine) { ta.value = mine.text; nm.value = mine.name || ''; show(); } }
    box.append(form, el('h3', '', 'Pages so far'), list); return box; };
})();
