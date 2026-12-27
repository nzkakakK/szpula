// Rozpoznawanie twarzy w całości na telefonie: klatki -> twarze -> grupy tej samej osoby.
import { frames, drawn, look as glance, diff } from './media.js';
let ready;
const load = () => ready ||= (async () => {
  const f = await import('./vendor/face/face-api.js'); await f.tf.setBackend('webgl').catch(() => f.tf.setBackend('cpu')); await f.tf.ready();
  await Promise.all([f.nets.ssdMobilenetv1, f.nets.faceLandmark68Net, f.nets.faceRecognitionNet].map(n => n.loadFromUri('vendor/face')));
  return f;
})().catch(e => { ready = null; throw e; });
export const dist = (a, b) => { let s = 0; for (let i = 0; i < 128; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
export const SAME = .5, MAYBE = .62;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

// Obrót całej klatki; margin dokłada tło, bo wykrywacz gubi twarze wypełniające kadr
function turn(src, deg, margin = 0) {
  const a = deg * Math.PI / 180, C = Math.abs(Math.cos(a)), D = Math.abs(Math.sin(a)), m = 1 + margin, c = canvas((src.width * C + src.height * D) * m, (src.width * D + src.height * C) * m), x = c.getContext('2d');
  x.fillStyle = '#777'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(src, -src.width / 2, -src.height / 2); return c;
}
// Ciemne ujęcia rozjaśniamy, inaczej twarze giną w cieniu
function light(src) {
  const t = canvas(16, 16), x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, 16, 16);
  const p = x.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += (p[i] + p[i + 1] + p[i + 2]) / 3; s /= 256;
  const c = canvas(src.width, src.height), y = c.getContext('2d'); y.drawImage(src, 0, 0);
  for (let k = s < 35 ? 2 : s < 70 ? 1 : 0; k > 0; k--) { const d = canvas(c.width, c.height); d.getContext('2d').drawImage(c, 0, 0); y.globalCompositeOperation = 'screen'; y.drawImage(d, 0, 0); }
  return c;
}
const mid = P => ({ x: P.reduce((a, p) => a + p.x, 0) / P.length, y: P.reduce((a, p) => a + p.y, 0) / P.length });
const eyes = l => { const a = mid(l.getLeftEye()), b = mid(l.getRightEye()); return Math.atan2(b.y - a.y, b.x - a.x); };
// Prostujemy twarz według linii oczu i liczymy cechy także z odbicia: dużo pewniejsze przy przechylonej głowie
async function describe(f, src, det, err) {
  const b = det.detection.box, s = Math.max(b.width, b.height) * 1.6, a = eyes(det.landmarks), chip = canvas(300, 300), x = chip.getContext('2d');
  x.fillStyle = '#777'; x.fillRect(0, 0, 300, 300); x.translate(150, 150); x.rotate(-a); x.scale(300 / s, 300 / s); x.drawImage(src, -(b.x + b.width / 2), -(b.y + b.height / 2));
  const inner = 300 / 1.6, o = (300 - inner) / 2, face = canvas(inner, inner); face.getContext('2d').drawImage(chip, -o, -o);
  const lm = await f.detectFaceLandmarks(face), box = lm.align(), w = Math.max(40, box.width, box.height), cx = box.x + box.width / 2 + o, cy = box.y + box.height / 2 + o;
  const D = []; for (const flip of [1, -1]) { const c = canvas(150, 150), y = c.getContext('2d'); y.translate(75, 75); y.scale(flip * 150 / w, 150 / w); y.drawImage(chip, -cx, -cy); D.push(await f.computeFaceDescriptor(c)); }
  const j = lm.positions, side = Math.abs((j[30].x - j[0].x) / Math.max(1, j[16].x - j[0].x) - .5); // 0: na wprost, .5: profil
  return { d: Array.from(D[0], (v, i) => Math.round((v + D[1][i]) * 5e3) / 1e4), chip, q: Math.max(.2, 1 - err * 14) * Math.min(1, Math.min(b.width, b.height) / 110) * (1 - Math.min(.7, side * 1.4)) };
}
const gap = (A, B) => { const m = A.map(a => Math.min(...B.map(b => dist(a.d || a, b.d || b)))).sort((x, y) => x - y); return m[m.length >> 1]; };

// Czy twarz naprawdę stoi prosto: przy dobrym obrocie punkty idą za przechyleniem i za odbiciem, przy złym zostają w miejscu
async function upright(f, src, det) {
  const b = det.detection.box, s = Math.max(b.width, b.height) * 1.1, P = [];
  for (const [a, flip] of [[-.3, 1], [.3, 1], [0, 1], [0, -1]]) { const c = canvas(112, 112), x = c.getContext('2d'); x.translate(56, 56); x.scale(flip * 112 / s, 112 / s); x.rotate(a); x.drawImage(src, -(b.x + b.width / 2), -(b.y + b.height / 2)); P.push((await f.detectFaceLandmarks(c)).positions.map(p => ({ x: p.x - 56, y: p.y - 56 }))); }
  // Oczy, nos i usta w parach odbicia lustrzanego
  const pick = [[36, 45], [39, 42], [30, 30], [48, 54], [8, 8]]; let e = 0;
  for (const [i, j] of pick) { const m = P[2][i], n = P[3][j]; e += Math.hypot(m.x + n.x, m.y - n.y); for (const [k, a] of [[0, -.3], [1, .3]]) { const q = P[k][i]; e += Math.hypot(q.x - (m.x * Math.cos(a) - m.y * Math.sin(a)), q.y - (m.x * Math.sin(a) + m.y * Math.cos(a))); } }
  return e / 15 / 112;
}
// loose: także twarze rozmyte, zasłonięte i mocno przechylone. Są oznaczone jako słabe (weak), bo same nie wystarczą, żeby kogoś rozpoznać
async function faces(f, src, deep, st, loose) {
  const opt = new f.SsdMobilenetv1Options({ minConfidence: loose ? .2 : .35 }), img = light(src), found = [];
  let faint = 0; const look = async (deg, margin) => {
    const c = turn(img, deg, margin), t = -deg * Math.PI / 180;
    for (const x of await f.detectAllFaces(c, opt).withFaceLandmarks()) {
      const b = x.detection.box, s = Math.max(b.width, b.height); if (Math.min(b.width, b.height) < 36) continue;
      // Niepewnych miejsc bywa dużo, a każde kosztuje, więc na klatkę wystarczą trzy
      if (x.detection.score < .35 && ++faint > 3) continue;
      const err = await upright(f, c, x); if (err > (loose ? .12 : .055)) continue;
      const dx = b.x + b.width / 2 - c.width / 2, dy = b.y + b.height / 2 - c.height / 2, hit = { x, c, s, err, deg, weak: err > .055 || x.detection.score < .35, cx: dx * Math.cos(t) - dy * Math.sin(t), cy: dx * Math.sin(t) + dy * Math.cos(t) };
      // Ta sama twarz widziana w kilku obrotach: zostaje ten, w którym stoi prosto
      const i = found.findIndex(h => Math.hypot(h.cx - hit.cx, h.cy - hit.cy) < .6 * Math.max(h.s, s)); if (i < 0) found.push(hit); else if (found[i].err > hit.err) found[i] = hit;
    }
  };
  // Każdy obrót osobno, bo w jednym kadrze jedna osoba może leżeć, a druga nie
  // W filmie pełny komplet obrotów co trzecią klatkę; pomiędzy nimi te, w których już kogoś widać
  const full = !st || st.i++ % 3 === 0 || !st.seen.size; for (const deg of full ? [0, 90, 270] : st.seen) await look(deg, 0);
  if (!full && !found.length) for (const deg of [0, 90, 270]) if (!st.seen.has(deg)) await look(deg, 0);
  const none = () => !found.some(h => !h.weak);
  if (none() && (!loose || full)) await look(180, 0);
  // Głowa przechylona na bok gubi się między pełnymi obrotami
  if (loose && none()) for (const deg of [-40, 40]) await look(deg, 0);
  if (none() && deep) for (const deg of [0, 90, 270]) await look(deg, .8);
  if (st) for (const h of found) if (h.deg % 90 === 0 && !h.weak) st.seen.add(h.deg);
  const R = []; for (const h of found) if (!h.weak || !loose || found.filter(k => k.weak).indexOf(h) < 2) R.push({ ...await describe(f, h.c, h.x, h.err), weak: h.weak, x: h.cx, y: h.cy, s: h.s }); return R;
}
function add(G, L, t) {
  // Dwie twarze z tej samej klatki to na pewno dwie osoby
  const used = [];
  for (const x of L.sort((a, b) => b.q - a.q)) {
    let g = null, best = SAME; for (const k of G) if (!used.includes(k)) { const m = Math.min(...k.f.map(e => dist(e.d, x.d))); if (m < best) { best = m; g = k; } }
    if (!g) G.push(g = { f: [], n: 0, apart: new Set() });
    for (const u of used) { u.apart.add(g); g.apart.add(u); } used.push(g);
    if (t != null) (g.t ||= []).push(t);
    g.n++; g.f.push({ d: x.d, q: x.q }); g.f.sort((a, b) => b.q - a.q).splice(8); if (!(g.q > x.q)) { g.q = x.q; g.canvas = x.chip; }
  }
}
function join(G, i, j) {
  const [a, b] = [G[i], G[j]]; a.n += b.n; if (b.t) a.t = [...a.t, ...b.t]; a.f = [...a.f, ...b.f].sort((x, y) => y.q - x.q).slice(0, 8); if (b.q > a.q) { a.q = b.q; a.canvas = b.canvas; }
  for (const k of b.apart) { k.apart.delete(b); k.apart.add(a); a.apart.add(k); } G.splice(j, 1);
}
function merge(G) {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < G.length && !again; i++) for (let j = i + 1; j < G.length; j++) if (!G[i].apart.has(G[j]) && gap(G[j].f, G[i].f) < SAME) {
      join(G, i, j); again = true; break;
    }
  }
  return G;
}
export async function scan(file, dur, onProgress, signal, photo) {
  const f = await load(), G = [], st = { i: 0, seen: new Set() }; let i = 0;
  if (photo) add(G, await faces(f, await drawn(file, 1200), true));
  else {
    const n = Math.round(Math.min(48, Math.max(14, dur / 8))), pass = async (T, deep) => { for await (const fr of frames(file, T, 960, signal)) { add(G, await faces(f, fr.canvas, deep, st)); onProgress?.(Math.min(.99, ++i / (n * 1.5))); await new Promise(r => setTimeout(r)); } };
    await pass(Array.from({ length: n }, (_, k) => dur * (k + .5) / n));
    // Twarz mignęła rzadko albo wcale: druga, dokładniejsza tura w innych miejscach nagrania
    if (!G.some(g => g.n > 2 && g.q > .4)) await pass(Array.from({ length: n - 1 }, (_, k) => dur * (k + 1) / n), true);
  }
  merge(G);
  // Pojedyncze, słabe trafienia to zwykle pomyłki, więc ich nie pokazujemy, gdy jest coś lepszego
  const top = G.sort((a, b) => b.n * b.q - a.n * a.q).filter((g, k) => photo ? g.q > .15 : g.q > .25 && (g.n > 1 || k === 0)).slice(0, 6);
  return top.map(g => ({ d: g.f.map(x => x.d), n: g.n, canvas: g.canvas, apart: [...g.apart].map(x => top.indexOf(x)).filter(x => x >= 0) }));
}
// Kandydaci do grupy twarzy, od najbardziej podobnej osoby
// Wyniki pamiętamy, dopóki wzorce osoby się nie zmienią: przy tysiącach plików to różnica między chwilą a zawieszeniem
const memo = new WeakMap();
function near(face, p) {
  let M = memo.get(face); if (!M) memo.set(face, M = new Map()); const c = M.get(p.id); if (c && c.of === p.faces) return c.m;
  const m = gap(face.d, p.faces); M.set(p.id, { of: p.faces, m }); return m;
}
export const rank = (face, people) => people.filter(p => p.faces?.length).map(p => ({ p, m: near(face, p) })).sort((a, b) => a.m - b.m);
// Osoba pewna: wyraźnie podobna i wyraźnie bliższa niż następna w kolejności
export const sure = R => R[0] && R[0].m < SAME && !(R[1] && R[1].m - R[0].m < .05) ? R[0] : null;

// Czy po obu stronach cięcia są różne osoby? Chroni przed sklejeniem dwóch nagrań z tego samego pokoju.
export async function peopleAt(file, a, b, signal) {
  const f = await load(), G = []; for await (const fr of frames(file, [.2, .5, .8].map(k => a + (b - a) * k), 800, signal)) add(G, await faces(f, fr.canvas)); return G.filter(g => g.q > .3);
}
export const differ = (A, B) => A.length > 0 && B.length > 0 && !A.some(a => B.some(b => gap(a.f, b.f) < MAYBE));

/* ---------- osoby na nagraniu z wideoczatu ---------- */
// Ta sama osoba w ruchu: twarz się rozmywa, odwraca i zmienia, więc oprócz podobieństwa liczy się ciągłość położenia i to samo ujęcie
const close = (g, d) => Math.min(...g.f.map(e => dist(e.d, d)));
class Track {
  constructor(step) { this.step = step; this.G = []; this.O = []; this.weak = []; }
  // Chwile zmiany ujęcia: skok obrazu dużo większy niż zwykły ruch w okolicy
  cuts() {
    const O = this.O.sort((a, b) => a.t - b.t), D = O.map((o, i) => i ? diff(O[i - 1].l, o.l) : 0); let n = 0;
    O.forEach((o, i) => { const N = D.slice(Math.max(1, i - 6), i + 7).sort((a, b) => a - b); if (i && D[i] > Math.max(.12, 2.5 * (N[N.length >> 1] || 0))) n++; o.sc = n; }); return n;
  }
  add(t, l, F) {
    const prev = this.O.at(-1), jump = !prev || diff(prev.l, l) > .2, o = { t, l, n: 0 }; this.O.push(o); const used = [], S = F.filter(x => !x.weak).sort((a, b) => b.q - a.q); o.n = S.length;
    for (const x of S) {
      let g = null, best = 9; for (const k of this.G) {
        if (used.includes(k)) continue; const m = close(k, x.d), h = k.h.at(-1), dt = t - h.t;
        const near = Math.hypot(h.x - x.x, h.y - x.y) < 1.3 * Math.max(h.s, x.s) && Math.max(h.s / x.s, x.s / h.s) < 2.2, alone = S.length === 1 && h.n === 1;
        if ((m < SAME || !jump && dt > 0 && dt <= 2.5 * this.step && (near || alone) && m < .66) && m < best) { best = m; g = k; }
      }
      if (!g) this.G.push(g = { f: [], n: 0, h: [], apart: new Set() }); for (const u of used) { u.apart.add(g); g.apart.add(u); } used.push(g);
      g.n++; g.h.push({ t, x: x.x, y: x.y, s: x.s, n: S.length }); g.f.push({ d: x.d, q: x.q }); g.f.sort((a, b) => b.q - a.q).splice(8); if (!(g.q > x.q)) { g.q = x.q; g.canvas = x.chip; }
    }
    for (const x of F) if (x.weak) this.weak.push({ t, d: x.d });
  }
  scene(t) { let r = 0; for (const o of this.O) { if (o.t > t + .01) break; r = o.sc; } return r; }
  join(a, b) {
    const { G } = this; a.n += b.n; a.h = [...a.h, ...b.h].sort((x, y) => x.t - y.t); a.f = [...a.f, ...b.f].sort((x, y) => y.q - x.q).slice(0, 8); if (b.q > a.q) { a.q = b.q; a.canvas = b.canvas; }
    for (const k of b.apart) { k.apart.delete(b); k.apart.add(a); a.apart.add(k); } G.splice(G.indexOf(b), 1);
  }
  settle(known) {
    this.cuts(); const { G } = this, sc = g => new Set(g.h.map(h => this.scene(h.t)));
    for (let again = true; again;) {
      again = false; let best = null;
      for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) if (!G[i].apart.has(G[j])) { const m = gap(G[j].f, G[i].f), A = m < .64 && m >= SAME ? sc(G[i]) : null; if ((m < SAME || A && [...sc(G[j])].some(x => A.has(x))) && !(best && best.m <= m)) best = { m, i, j }; }
      if (best) { this.join(G[best.i], G[best.j]); again = true; }
    }
    for (const g of G) g.p = known(g.f.map(x => x.d));
    for (let a = 0; a < G.length; a++) for (let b = G.length - 1; b > a; b--) if (G[a].p && G[a].p === G[b].p && !G[a].apart.has(G[b])) this.join(G[a], G[b]);
    // Słabe twarze tylko potwierdzają obecność kogoś, kogo w tym ujęciu już rozpoznano
    for (const g of G) g.T = new Set(g.h.map(h => h.t));
    for (const w of this.weak) { const s = this.scene(w.t), [b] = G.filter(g => !g.T.has(w.t)).map(g => ({ g, m: close(g, w.d) })).filter(x => x.m < SAME + .04 || x.m < .72 && x.g.h.some(h => Math.abs(h.t - w.t) < 13 && this.scene(h.t) === s)).sort((x, y) => x.m - y.m); if (b) b.g.T.add(w.t); }
  }
  // Fragmenty jednej osoby. Dopóki trwa to samo ujęcie i nie pojawia się nikt nowy, odwrócenie się lub wyjście z kadru na chwilę ich nie przerywa
  runs(g) {
    const R = [], T = [...g.T].sort((a, b) => a - b);
    for (const t of T) {
      const r = R.at(-1), d = r && t - r.e, one = r && this.scene(r.e) === this.scene(t);
      const other = r && d > this.step * 1.5 && this.G.some(k => k !== g && k.n > 1 && !k.T.has(r.e) && !k.T.has(t) && [...k.T].some(x => x > r.e && x < t));
      if (r && !other && d <= (one ? 40 : 12.1)) { r.e = t; r.n++; } else R.push({ s: t, e: t, n: 1 });
    }
    return R;
  }
}
// Dla każdej osoby fragmenty, w których widać ją bez przerwy dłużej niż min sekund. known podaje osobę z katalogu dla wzorców twarzy
export async function chatPeople(file, dur, min, known, onProgress, signal) {
  const f = await load(), step = dur > 2700 ? 4 : dur > 1200 ? 3 : 2, K = new Track(step), st = { i: 0, seen: new Set() }, T = []; for (let t = Math.min(step, dur) / 2; t < dur - .05; t += step) T.push(t);
  const pass = async (T, deep, from, to) => { let i = 0; for await (const fr of frames(file, T, 960, signal)) { K.add(fr.t, glance(fr.canvas), await faces(f, fr.canvas, deep, st, true)); onProgress?.(from + (to - from) * ++i / T.length); await new Promise(r => setTimeout(r)); } };
  await pass(T, false, 0, .7); K.settle(known);
  const good = g => g.q > .25 || g.n > 3 && g.q > .1, all = () => K.G.filter(good).map(g => ({ g, R: K.runs(g).filter(r => r.n > 1) }));
  // Długie ujęcia, w których nikogo pewnego nie ma, sprawdzamy drugi raz w innych chwilach i dokładniej
  const O = K.O, L0 = all().flatMap(x => x.R).filter(r => r.e - r.s + step > min), miss = []; for (let a = 0; a < O.length;) { let b = a; while (O[b + 1]?.sc === O[a].sc) b++; if (O[b].t - O[a].t + step > min) for (let i = a; i < b; i++) { const t = (O[i].t + O[i + 1].t) / 2; if (!L0.some(r => t > r.s && t < r.e)) miss.push(t); } a = b + 1; }
  if (miss.length) { const k = Math.ceil(miss.length / 150); await pass(miss.filter((_, i) => i % k === 0), true, .7, .88); K.settle(known); }
  const L = all().map(({ g, R }) => ({ g, R: R.filter(r => r.e - r.s + 2 * step > 5) })), count = L.reduce((a, x) => a + x.R.length, 0); let done = 0;
  const at = async t => { await new Promise(r => setTimeout(r)); for await (const fr of frames(file, [t], 960, signal)) return fr.canvas; };
  // Dokładna chwila pojawienia się i zniknięcia, z dokładnością do ćwierci sekundy. Przy zmianie ujęcia rozstrzyga sam obraz, bo twarz w ruchu bywa nieczytelna
  const edge = async (g, out, here) => {
    if (Math.abs(out - here) < .3) return here; const near = t => K.O.reduce((a, o) => Math.abs(o.t - t) < Math.abs(a.t - t) ? o : a), A = near(out), B = near(here), cut = A.sc !== B.sc;
    for (let k = 0; k < 4; k++) { const m = (out + here) / 2, c = await at(m); if (!c) break; const l = cut && glance(c); if (cut ? diff(l, B.l) < diff(l, A.l) : (await faces(f, c, false, st, true)).some(x => close(g, x.d) < .58)) here = m; else out = m; } return here;
  };
  for (const { g, R } of L) for (const r of R) { r.s = await edge(g, Math.max(0, r.s - step), r.s); r.e = await edge(g, Math.min(dur, r.e + step), r.e); if (r.s < .3) r.s = 0; if (dur - r.e < .3) r.e = dur; onProgress?.(.88 + .12 * ++done / count); }
  // short: osoby, których żaden fragment nie sięga min; można je pokazać na życzenie
  const out = L.map(({ g, R }) => ({ p: g.p, canvas: g.canvas, n: g.T.size, segs: R.map(({ s, e }) => ({ s, e, on: true })) })).filter(x => x.segs.length).sort((a, b) => b.n - a.n), is = r => r.e - r.s > min;
  return { L: out.filter(x => x.segs.some(is)).map(x => ({ ...x, segs: x.segs.filter(is) })), short: out.filter(x => !x.segs.some(is)) };
}
