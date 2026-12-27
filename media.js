// Obraz i dźwięk: odczyt danych nagrania, klatki, wykrywanie granic, cięcie i zmiana formatu.
import { sink as fileSink, removeFile, readFile } from './store.js';
import { recrop } from './sps.js';
let lib; const mb = () => lib ||= import('./vendor/media.js').catch(e => { lib = null; throw e; });
const open = async f => { const m = await mb(); return new m.Input({ source: new m.BlobSource(f), formats: m.ALL_FORMATS }); };
const stop = s => { if (s?.aborted) throw new DOMException('stop', 'AbortError'); };

function element(file, tag = 'video') {
  const v = document.createElement(tag); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
  const until = (ev, ms = 8000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); no(new Error('media')); }, { once: true }); });
  return { v, until, free: () => { const u = v.src; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); } };
}

export const isPhoto = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name);
async function image(file) { const i = new Image(), u = URL.createObjectURL(file); try { i.src = u; await i.decode(); return i; } catch { throw new Error('media'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1e4); } }
export async function drawn(file, max) { const i = await image(file), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; }
// Data zrobienia zdjęcia z danych EXIF
async function taken(file) {
  const b = new Uint8Array(await file.slice(0, 1 << 19).arrayBuffer()); let o = -1;
  for (let i = 0; i < b.length - 14; i++) if (b[i] === 69 && b[i + 1] === 120 && b[i + 2] === 105 && b[i + 3] === 102 && !b[i + 4] && !b[i + 5]) { o = i + 6; break; }
  if (o < 0) return null; const v = new DataView(b.buffer, o), le = v.getUint16(0) === 0x4949;
  const find = (at, tag) => { const n = v.getUint16(at, le); for (let i = 0; i < n; i++) { const e = at + 2 + i * 12; if (v.getUint16(e, le) === tag) return v.getUint32(e + 8, le); } };
  try { const x = find(v.getUint32(4, le), 0x8769), t = x && find(x, 0x9003); if (!t) return null; const m = String.fromCharCode(...b.slice(o + t, o + t + 19)).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/); return m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) || null : null; } catch { return null; }
}
export const PHOTO = { jpg: ['JPG', 'image/jpeg'], png: ['PNG', 'image/png'], webp: ['WebP', 'image/webp'] };
export async function convertPhoto(file, fmt, max) {
  const c = await drawn(file, max || 8192), b = await new Promise(k => c.toBlob(k, PHOTO[fmt][1], .92));
  // Safari zamiast nieobsługiwanego formatu po cichu oddaje PNG
  if (!b || b.type !== PHOTO[fmt][1]) { const e = new Error('ten telefon nie umie zapisać w tym formacie'); e.plain = true; throw e; } return b;
}
export async function probe(file) {
  if (isPhoto(file)) { const i = await image(file); return { kind: 'photo', dur: 0, w: i.naturalWidth, h: i.naturalHeight, date: await taken(file) }; }
  const inp = await open(file);
  try {
    if (await inp.canRead()) {
      const v = await inp.getPrimaryVideoTrack(), a = await inp.getPrimaryAudioTrack();
      if (v || a) {
        const tags = await inp.getMetadataTags().catch(() => ({})), date = tags.creationTime || tags.date;
        return { kind: v ? 'video' : 'audio', dur: await inp.computeDuration(), w: v ? await v.getDisplayWidth() : 0, h: v ? await v.getDisplayHeight() : 0, vc: v ? await v.getCodec() : null, ac: a ? await a.getCodec() : null, date: date && +date > 0 && +date < Date.now() + 864e5 ? +date : null };
      }
    }
  } catch (e) { console.warn(e); } finally { inp.dispose(); }
  const { v, until, free } = element(file);
  try { await until('loadedmetadata'); if (!isFinite(v.duration)) throw new Error('media'); return { kind: v.videoWidth ? 'video' : 'audio', dur: v.duration, w: v.videoWidth, h: v.videoHeight, date: null }; }
  finally { free(); }
}

// Klatki w podanych chwilach (rosnąco). Najpierw szybki dekoder, w razie braku zwykły odtwarzacz.
export async function* frames(file, times, width, signal) {
  const inp = await open(file); let done = 0;
  try {
    const t = await inp.getPrimaryVideoTrack().catch(() => null);
    if (t && await t.canDecode().catch(() => false)) {
      const m = await mb(), W = await t.getDisplayWidth(), H = await t.getDisplayHeight(), k = Math.min(1, width / Math.max(W, H)), s = new m.CanvasSink(t, { width: Math.max(2, Math.round(W * k)), height: Math.max(2, Math.round(H * k)), fit: 'fill', poolSize: 2 });
      try { for await (const c of s.canvasesAtTimestamps(times)) { stop(signal); const at = times[done++]; if (c) yield { t: at, canvas: c.canvas }; } return; }
      catch (e) { if (e.name === 'AbortError') throw e; console.warn(e); }
    }
  } finally { inp.dispose(); }
  const { v, until, free } = element(file);
  try {
    await until('loadeddata'); const c = document.createElement('canvas'), k = Math.min(1, width / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k;
    for (; done < times.length; done++) { stop(signal); const p = until('seeked'); v.currentTime = Math.max(.01, times[done]); await p; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); yield { t: times[done], canvas: c }; }
  } finally { free(); }
}
export const jpeg = (src, w = src.width, h = src.height, q = .8) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('jpeg')), 'image/jpeg', q)); };
export async function thumbs(file, times, size = 480) { const r = []; for await (const f of frames(file, times, size)) r.push(await jpeg(f.canvas)); return r; }

/* ---------- granice nagrań ---------- */
const small = document.createElement('canvas'); small.width = small.height = 32; const sctx = small.getContext('2d', { willReadFrequently: true });
export function look(canvas) {
  sctx.drawImage(canvas, 0, 0, 32, 32); const p = sctx.getImageData(0, 0, 32, 32).data, hist = new Float32Array(64), grid = new Float32Array(64);
  for (let i = 0; i < 1024; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2]; hist[(r >> 6) << 4 | (g >> 6) << 2 | b >> 6] += 1 / 1024; grid[(i >> 7) << 3 | (i & 31) >> 2] += (.3 * r + .59 * g + .11 * b) / 16; }
  return { hist, grid };
}
const hd = (a, b) => { let s = 0; for (let i = 0; i < 64; i++) s += Math.abs(a.hist[i] - b.hist[i]); return s / 2; };
const gd = (a, b) => { let s = 0; for (let i = 0; i < 64; i++) s += Math.abs(a.grid[i] - b.grid[i]); return Math.min(1, s / 64 / 70); };
export const diff = (a, b) => .55 * hd(a, b) + .45 * gd(a, b);
const mean = L => { const r = { hist: new Float32Array(64), grid: new Float32Array(64) }; for (const l of L) for (let i = 0; i < 64; i++) { r.hist[i] += l.hist[i] / L.length; r.grid[i] += l.grid[i] / L.length; } return r; };
const isBlack = l => Math.max(...l.grid) < 20;

async function sampleTimes(file, dur) {
  const inp = await open(file), T = [];
  try {
    const m = await mb(), t = await inp.getPrimaryVideoTrack(), s = new m.EncodedPacketSink(t); let p = await s.getFirstKeyPacket({ metadataOnly: true });
    while (p) { if (!T.length || p.timestamp - T.at(-1) > .8) T.push(p.timestamp); p = await s.getNextKeyPacket(p, { metadataOnly: true }); }
  } catch (e) { console.warn(e); } finally { inp.dispose(); }
  if (!T.length) T.push(0);
  // Same klatki kluczowe czyta się najszybciej; dziury dłuższe niż 2,5 s uzupełniamy
  const R = []; T.forEach((t, i) => { R.push(t); const n = i + 1 < T.length ? T[i + 1] : dur; const k = Math.floor((n - t) / 2.5); for (let j = 1; j <= k; j++) { const x = t + (n - t) * j / (k + 1); if (x < dur - .1) R.push(x); } });
  return R;
}
export const LEVELS = [.42, .3, .2];
export async function findParts(file, dur, { level = 1, min = 10, who, differ } = {}, onProgress, signal) {
  const T = LEVELS[level], times = await sampleTimes(file, dur), F = [];
  for await (const f of frames(file, times, 160, signal)) { F.push({ t: f.t, l: look(f.canvas) }); onProgress?.(.8 * F.length / times.length); }
  const black = F.filter(f => isBlack(f.l)).length < F.length / 2, cuts = [], steps = F.map((f, i) => i ? diff(F[i - 1].l, f.l) : 0);
  // Skok słabszy od progu, ale wielokrotnie większy niż zwykły ruch w tym miejscu: cięcie możliwe, rozstrzygną twarze
  const usual = i => { const N = steps.slice(Math.max(1, i - 5), i + 6).sort((a, b) => a - b); return N[N.length >> 1]; }, jump = (d, i) => who && d > .06 && d > 2.2 * usual(i);
  for (let i = 1; i < F.length; i++) {
    stop(signal);
    let a = F[i - 1], b = F[i]; const dark = black && isBlack(a.l) !== isBlack(b.l);
    if (steps[i] < T * .85 && !dark && !jump(steps[i], i)) continue;
    for (let k = 0; k < 8 && b.t - a.t > .06; k++) {
      let m; for await (const f of frames(file, [(a.t + b.t) / 2], 160, signal)) m = { t: f.t, l: look(f.canvas) };
      if (!m) break; if (diff(a.l, m.l) >= diff(m.l, b.l)) b = m; else a = m;
    }
    // Prawdziwe cięcie jest nagłe. Szybki ruch kamery rozkłada się na wiele klatek i tu odpada,
    // chyba że obraz po obu stronach trwale się różni (przenikanie).
    const side = diff(mean(F.slice(Math.max(0, i - 3), i).map(f => f.l)), mean(F.slice(i, i + 3).map(f => f.l)));
    const d = diff(a.l, b.l);
    if (dark || d > T * .85 || side > T * 1.4) cuts.push({ t: b.t }); else if (jump(d, i)) cuts.push({ t: b.t, soft: true });
    onProgress?.(.8 + .2 * i / F.length);
  }
  const E = [0, ...cuts.map(c => c.t), dur], S = [];
  for (let i = 1; i < E.length; i++) { if (E[i] - E[i - 1] < .05) continue; const L = F.filter(f => f.t >= E[i - 1] - .01 && f.t < E[i] - .01).map(f => f.l); S.push({ s: E[i - 1], e: E[i], soft: cuts[i - 2]?.soft, l: L.length ? mean(L) : null }); }
  // Podobne ujęcia obok siebie sklejamy, chyba że widać na nich różne osoby
  if (who) { let n = 0; for (let i = 1; i < S.length && n < 40; i++) { const a = S[i - 1], b = S[i]; stop(signal); if (!a.l || !b.l || !b.soft && diff(a.l, b.l) >= T * .45 || b.e - b.s < min || a.e - a.s < min) continue; n++; a.who ||= await who(file, a.s, a.e, signal).catch(() => []); b.who ||= await who(file, b.s, b.e, signal).catch(() => []); if (differ(a.who, b.who)) b.hard = true; } }
  return tidy(S, T, min, black);
}
export function tidy(S, T, min, black) {
  const len = x => x.e - x.s, near = (a, b) => a.l && b.l ? diff(a.l, b.l) : .5;
  const join = (i, j) => { const [a, b] = [S[i], S[j]], w = len(a) + len(b), l = !a.l ? b.l : !b.l ? a.l : { hist: a.l.hist.map((x, k) => (x * len(a) + b.l.hist[k] * len(b)) / w), grid: a.l.grid.map((x, k) => (x * len(a) + b.l.grid[k] * len(b)) / w) }; S.splice(i, 2, { s: a.s, e: b.e, l, hard: a.hard, soft: a.soft }); };
  for (const x of S) x.off = !!(black && x.l && isBlack(x.l));
  const dead = S.filter(x => x.off); let out = [];
  // Czarne przerwy dzielą nagranie na pewno; w każdym kawałku między nimi scalamy ujęcia krótkie i podobne
  const groups = []; let g = []; for (const x of S) if (x.off) { if (g.length) groups.push(g); g = []; } else g.push(x); if (g.length) groups.push(g);
  for (const grp of groups) {
    S = grp;
    for (let i = 0; i + 1 < S.length;) if (!S[i + 1].hard && (S[i + 1].soft || near(S[i], S[i + 1]) < T * .45)) join(i, i + 1); else i++;
    while (S.length > 1) { let i = S.reduce((b, x, k) => len(x) < len(S[b]) ? k : b, 0); if (len(S[i]) >= min) break; const L = i ? near(S[i - 1], S[i]) : 9, R = i + 1 < S.length ? near(S[i], S[i + 1]) : 9; join(L <= R ? i - 1 : i, L <= R ? i : i + 1); }
    out.push(...S);
  }
  return [...out, ...dead].sort((a, b) => a.s - b.s).map(({ s, e, off }) => ({ s, e, on: !off }));
}

/* ---------- zdjęcia z nagrania ekranu ---------- */
const N = 64, tiny = document.createElement('canvas'); tiny.width = tiny.height = N; const tctx = tiny.getContext('2d', { willReadFrequently: true });
function gray(src, b = [0, 0, 1, 1]) {
  tctx.drawImage(src, b[0] * src.width, b[1] * src.height, b[2] * src.width, b[3] * src.height, 0, 0, N, N); const p = tctx.getImageData(0, 0, N, N).data, g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = .3 * p[i * 4] + .59 * p[i * 4 + 1] + .11 * p[i * 4 + 2]; return g;
}
const apart = (a, b) => { let s = 0, n = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); s += d; if (d > 14) n++; } return { mean: s / a.length, part: n / a.length }; };
const still = (a, b) => { const d = apart(a, b); return d.mean < 2 && d.part < .03; };
const pixels = c => ({ w: c.width, h: c.height, p: c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data });
const copy = (src, w) => { const k = Math.min(1, w / Math.max(src.width, src.height)), c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c; };
// Miejsca takie same na wszystkich zdjęciach to paski i przyciski, a nie zdjęcie
function fixed(P) {
  if (P.length < 3) return null; const { w, h } = P[0], f = new Uint8Array(w * h);
  for (let i = 0; i < f.length; i++) { const v = P.map(x => x.p[i * 4] + x.p[i * 4 + 1] + x.p[i * 4 + 2]).sort((a, b) => a - b), mid = v[v.length >> 1]; f[i] = v.filter(x => Math.abs(x - mid) < 36).length >= v.length * .85 ? 1 : 0; }
  return f;
}
// Prostokąt samego zdjęcia (ułamki kadru): największy blok wierszy, które nie są jednolitym tłem ani stałym elementem ekranu
function photoBox({ w, h, p }, fix) {
  const key = i => (p[i * 4] >> 4) << 8 | (p[i * 4 + 1] >> 4) << 4 | p[i * 4 + 2] >> 4, votes = new Map();
  for (let y = 0; y < h; y++) { const c = new Map(); for (let x = 0; x < w; x++) { const k = key(y * w + x); c.set(k, (c.get(k) || 0) + 1); } const [k, n] = [...c].reduce((a, b) => b[1] > a[1] ? b : a); if (n > w * .75) { const e = votes.get(k) || { n: 0, y }; e.n++; votes.set(k, e); } }
  const top = [...votes].sort((a, b) => b[1].n - a[1].n)[0], at = top && top[1].n > h * .04 ? Array.from({ length: w }, (_, x) => top[1].y * w + x).find(i => key(i) === top[0]) * 4 : -1, bg = at >= 0 ? [p[at], p[at + 1], p[at + 2]] : null;
  if (!bg && !fix) return null;
  // Progi są ostre, bo ciemne ubranie albo cień na zdjęciu łatwo pomylić z czarnym tłem
  const dead = i => bg && Math.abs(p[i * 4] - bg[0]) < 9 && Math.abs(p[i * 4 + 1] - bg[1]) < 9 && Math.abs(p[i * 4 + 2] - bg[2]) < 9 || fix && fix[i];
  const block = (len, live, gap) => { let best = [0, 0], a = -1, last = -1; for (let i = 0; i <= len; i++) { if (i < len && live(i)) { if (a < 0) a = i; last = i; } else if (a >= 0 && (i === len || i - last > gap)) { if (last + 1 - a > best[1] - best[0]) best = [a, last + 1]; a = -1; } } return best; };
  const [y0, y1] = block(h, y => { let n = 0; for (let x = 0; x < w; x++) if (dead(y * w + x)) n++; return n < w * .97; }, h * .012);
  if (y1 - y0 < h * .15) return null;
  const [x0, x1] = block(w, x => { let n = 0; for (let y = y0; y < y1; y++) if (dead(y * w + x)) n++; return n < (y1 - y0) * .97; }, w * .05);
  if (x1 - x0 < w * .3) return null; if ((x1 - x0) * (y1 - y0) > w * h * .97) return null;
  return [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h];
}
const cropped = (src, b) => { const c = document.createElement('canvas'), x = Math.round(b[0] * src.width), y = Math.round(b[1] * src.height); c.width = Math.max(1, Math.min(src.width - x, Math.round(b[2] * src.width))); c.height = Math.max(1, Math.min(src.height - y, Math.round(b[3] * src.height))); c.getContext('2d').drawImage(src, x, y, c.width, c.height, 0, 0, c.width, c.height); return c; };
const shot = async (t, c, box) => ({ t, box, full: await jpeg(c), cut: box ? await jpeg(cropped(c, box)) : null });
export async function photoAt(file, t) { for await (const f of frames(file, [t], 640)) { const c = copy(f.canvas, 640); return shot(t, c, photoBox(pixels(c))); } }
// Zdjęcie to chwila, w której ekran stoi. Przesuwanie palcem i animacje odpadają, powtórki tego samego zdjęcia też
export async function findPhotos(file, dur, onProgress, signal) {
  const step = Math.max(.2, dur / 3000), times = []; for (let t = 0; t < dur - .02; t += step) times.push(t);
  const runs = []; let run = null, n = 0;
  for await (const f of frames(file, times, 160, signal)) {
    const g = gray(f.canvas);
    if (run && still(run.last, g) && still(run.first, g)) { run.last = g; run.e = f.t; run.n++; } else { if (run?.n > 2) runs.push(run); run = { first: g, last: g, s: f.t, e: f.t, n: 1 }; }
    onProgress?.(.75 * ++n / times.length);
  }
  if (run?.n > 2) runs.push(run);
  const K = []; for (const r of runs) if (!K.length || !still(K.at(-1).last, r.first)) K.push(r); else if (r.n > K.at(-1).n) K[K.length - 1] = r;
  if (!K.length) return [];
  // Stałe elementy ekranu liczymy na najwyżej 24 kadrach rozłożonych po całym nagraniu
  const every = Math.max(1, Math.ceil(K.length / 24)), P = []; let i = 0;
  if (K.length > 2) for await (const f of frames(file, K.filter((_, i) => i % every === 0).map(r => r.e), 320, signal)) P.push(pixels(copy(f.canvas, 320)));
  const fix = fixed(P), F = P[0], out = []; let grown = null;
  for await (const f of frames(file, K.map(r => r.e), 640, signal)) {
    const c = copy(f.canvas, 640), q = pixels(c);
    if (fix && !grown) { grown = new Uint8Array(q.w * q.h); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) grown[y * q.w + x] = fix[Math.min(F.h - 1, y * F.h / q.h | 0) * F.w + Math.min(F.w - 1, x * F.w / q.w | 0)]; }
    const box = photoBox(q, grown), g = gray(c, box || undefined), ratio = box ? box[2] * c.width / (box[3] * c.height) : 0;
    onProgress?.(.75 + .25 * ++i / K.length);
    if (out.some(o => Math.abs(o.ratio - ratio) < .05 && still(o.g, g))) continue;
    out.push({ ...await shot(f.t, c, box), g, ratio });
  }
  return out.map(({ g, ratio, ...o }) => o);
}
// Wybrane kadry w pełnej rozdzielczości
export async function* photosFrom(file, L, signal) {
  let i = 0; for await (const f of frames(file, L.map(x => x.t), 1e5, signal)) { while (L[i].t !== f.t) i++; const x = L[i], c = cropped(f.canvas, x.box || [0, 0, 1, 1]); yield { x, blob: await jpeg(c, c.width, c.height, .95) }; }
}

/* ---------- cięcie i formaty ---------- */
export const FORMATS = { mp4: ['MP4', 'video'], mov: ['MOV', 'video'], mkv: ['MKV', 'video'], webm: ['WebM', 'video'], m4a: ['M4A', 'audio'], mp3: ['MP3', 'audio'], wav: ['WAV', 'audio'] };
const MAKE = { mp4: 'Mp4OutputFormat', mov: 'MovOutputFormat', mkv: 'MkvOutputFormat', webm: 'WebMOutputFormat', m4a: 'Mp4OutputFormat', mp3: 'Mp3OutputFormat', wav: 'WavOutputFormat' };
const WHY = { undecodable_source_codec: 'ten telefon nie umie odczytać tej ścieżki', unknown_source_codec: 'nieznany sposób zapisu w pliku', no_encodable_target_codec: 'ten telefon nie umie zapisać w tym formacie' };
// Ramka w pikselach obrazu po obrocie. Kodery wymagają parzystych wartości
async function cropPart(src, crop) {
  const W = await src.getDisplayWidth(), H = await src.getDisplayHeight(), even = x => Math.max(2, 2 * Math.round(x / 2 - .01)), width = Math.min(even(crop[2] * W), W & ~1), height = Math.min(even(crop[3] * H), H & ~1);
  return { left: Math.min(Math.round(crop[0] * W), W - width) & ~1, top: Math.min(Math.round(crop[1] * H), H - height) & ~1, width, height };
}
// Oddaje chwilę ekranowi, żeby w trakcie długiego kodowania apka reagowała na dotyk
let breath = 0; const breathe = () => performance.now() - breath < 40 ? null : new Promise(k => setTimeout(() => { breath = performance.now(); k(); }));
// Sposoby przycięcia od najszybszego. Wszystkie omijają płótno, które zajmuje większość czasu, a obrót zostaje w opisie pliku
//   header: obraz skopiowany bez zmian, mniejszy kadr wpisany w nagłówek; reszta obrazu zostaje ukryta w pliku
//   direct: do kodera idzie sam wycinek klatki; copy: to samo, ale z przepisaniem pikseli
export const WAYS = { header: 'bez kodowania', direct: 'szybkie kodowanie', copy: 'szybkie kodowanie 2', canvas: 'wolne kodowanie' };
async function cropWay(way, src, out, { left: l, top: t, width: w, height: h }) {
  const a = await src.getRotation(), W = await src.getCodedWidth(), H = await src.getCodedHeight();
  if (await src.getFlip() || await src.getSquarePixelWidth() !== W || await src.getSquarePixelHeight() !== H) throw new Error('piksele');
  const b = { 0: { x: l, y: t, width: w, height: h }, 90: { x: t, y: H - l - w, width: h, height: w }, 180: { x: W - l - w, y: H - t - h, width: w, height: h }, 270: { x: W - t - h, y: l, width: h, height: w } }[a];
  if (way === 'header') {
    const { displayAspectWidth, displayAspectHeight, ...c } = await src.getDecoderConfig(); if (!c.description) throw new Error('brak nagłówka');
    const config = { ...c, description: recrop(await src.getCodec(), c.description, b, { w: W, h: H }), codedWidth: b.width, codedHeight: b.height }; src.getDecoderConfig = async () => config; return {};
  }
  const add = out.addVideoTrack.bind(out); src.getRotation = async () => 0; out.addVideoTrack = (s, o) => add(s, { ...o, rotation: a });
  return { forceTranscode: true, process: async s => {
    await breathe(); const f = s.toVideoFrame(), v = f.visibleRect, rect = { ...b, x: v.x + b.x, y: v.y + b.y };
    try {
      if (way === 'direct') return new VideoFrame(f, { visibleRect: rect, displayWidth: b.width, displayHeight: b.height });
      if (!f.format) throw new Error('format klatki'); const data = new Uint8Array(f.allocationSize({ rect })), layout = await f.copyTo(data, { rect });
      return new VideoFrame(data, { format: f.format, codedWidth: b.width, codedHeight: b.height, timestamp: f.timestamp, duration: f.duration ?? undefined, layout, colorSpace: f.colorSpace });
    } finally { f.close(); }
  } };
}
// Podobieństwo układu obrazu (1: taki sam), niezależne od odcienia i jasności
function alike(a, b) {
  const n = a.length, m = x => x.reduce((s, v) => s + v, 0) / n, ma = m(a), mb = m(b); let ab = 0, aa = 0, bb = 0; for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return Math.abs(ma - mb) > 40 ? 0 : aa / n < 9 && bb / n < 9 ? 1 : ab / Math.sqrt(aa * bb);
}
const same = (a, b, where) => { const k = alike(a, b); if (!(k > .93)) throw new Error(`${where}: inny obraz (${k.toFixed(2)})`); };
// Czy ten telefon pokazuje wynik tak, jak wycinek oryginału. Przy samym nagłówku sprawdzamy też odtwarzacz, bo niektóre pomijają przesunięcie ramki
async function sameCrop(file, out, part, W, H, dur, player, signal) {
  const b = [part.left / W, part.top / H, part.width / W, part.height / H], times = [dur * .15, dur * .7], G = [];
  for await (const f of frames(file, times, 1280, signal)) G.push(gray(f.canvas, b));
  let i = 0; for await (const f of frames(out, times, 1280, signal)) { if (Math.abs(f.canvas.width / f.canvas.height / (part.width / part.height) - 1) > .02) throw new Error(`dekoder: rozmiar ${f.canvas.width}×${f.canvas.height}`); same(G[i++], gray(f.canvas), 'dekoder'); }
  if (!G.length || i !== G.length) throw new Error(`dekoder: klatki ${i} z ${G.length}`); if (!player) return;
  const { v, until, free } = element(out); v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v);
  try {
    const p = until('loadeddata'); v.play().catch(() => {}); await p; v.pause();
    for (const [k, t] of times.entries()) { stop(signal); const p = until('seeked'); v.currentTime = t; await p; if (v.videoWidth !== part.width || v.videoHeight !== part.height) throw new Error(`odtwarzacz: rozmiar ${v.videoWidth}×${v.videoHeight}`); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); same(G[k], gray(c), 'odtwarzacz'); }
  } finally { v.remove(); free(); }
}
// iPhone odbiera dekoder i koder apce schowanej w tle. Wtedy czekamy na powrót i robimy to samo jeszcze raz
let away = false; document.addEventListener('visibilitychange', () => { if (document.hidden) away = true; });
const visible = signal => new Promise((ok, no) => { const f = () => { if (!document.hidden || signal?.aborted) { document.removeEventListener('visibilitychange', f); signal?.removeEventListener('abort', f); try { stop(signal); ok(); } catch (e) { no(e); } } }; document.addEventListener('visibilitychange', f); signal?.addEventListener('abort', f); f(); });
// Przycina kadr najszybszym sposobem, który na tym telefonie daje dobry obraz; sprawdza to najpierw na dwóch sekundach.
// Każda próba ma własny plik, żeby spóźnione sprzątanie po poprzedniej nie ruszyło następnej. onWay dostaje sposób i opis nieudanych prób
export async function cropVideo(file, name, { hard, onWay, ...o }, onProgress, signal) {
  const inp = await open(file), log = []; let part, W, H, dur, a;
  try { const src = await inp.getPrimaryVideoTrack(); part = await cropPart(src, o.crop); W = await src.getDisplayWidth(); H = await src.getDisplayHeight(); a = await src.getRotation(); dur = await inp.computeDuration(); log.push(`${(await src.getDecoderConfig())?.codec}, ${W}×${H}, obrót ${a}, ${Math.round(dur)} s, ramka ${part.width}×${part.height} od ${part.left},${part.top}`); } finally { inp.dispose(); }
  let n = 0, last; const run = async (way, extra, d, onP) => {
    const to = name.replace(/(?=\.[^.]+$)/, '-' + n++);
    try { await convert(file, to, { ...o, way, ...extra }, onP, signal); if (way) await sameCrop(file, await readFile({ file: to, ext: o.fmt, date: o.date }, to), part, W, H, d, way === 'header', signal); return to; }
    catch (e) { await removeFile(to).catch(() => {}); throw e; }
  };
  for (const way of ['header', 'direct', 'copy', 'canvas']) {
    if (way === 'header' && hard || way !== 'canvas' && a && !['mp4', 'mov'].includes(o.fmt)) continue;
    for (let left = 5; left > 0; left--) {
      let step = 'całość'; await visible(signal); away = false; onWay?.(way, log.join('\n'));
      try {
        if (way === 'canvas') return { way, name: await run(undefined, {}, dur, onProgress) };
        if (dur > 6) { step = 'próbka'; await removeFile(await run(way, { start: 0, end: 2 }, 2, null)); step = 'całość'; }
        return { way, name: await run(way, {}, dur, onProgress) };
      } catch (e) {
        stop(signal); if (e.name === 'QuotaExceededError' || e.plain && way === 'canvas') throw e; console.warn(way, e); last = e; log.push(`${way}, ${step}${away ? ', apka w tle' : ''}: ${e.name} ${e.message}`); onWay?.(way, log.join('\n')); if (!away) break;
      }
    }
  }
  throw last;
}
export async function convert(file, name, { fmt, codec, height, start, end, exact, crop, way, date }, onProgress, signal) {
  const m = await mb(), audio = FORMATS[fmt][1] === 'audio', inp = await open(file);
  try {
    if (fmt === 'mp3' && !await m.canEncodeAudio('mp3')) m.registerMp3Encoder();
    const src = await inp.getPrimaryVideoTrack(), out = new m.Output({ format: new m[MAKE[fmt]](), target: new m.StreamTarget(await fileSink(name), { chunked: true, chunkSize: 4 << 20 }) });
    const o = { input: inp, output: out, tracks: 'primary', showWarnings: false, copy: { shiftTolerance: Infinity, boundaryPolicy: 'shrink' }, tags: () => audio ? {} : { creationTime: date ? new Date(date) : null } };
    if (start != null) o.trim = { start, end };
    // crop to ułamki kadru [x, y, w, h], jak w photoBox
    const again = exact || crop && way !== 'header', part = crop && src ? await cropPart(src, crop) : null;
    o.video = audio ? { discard: true } : { ...codec && { codec }, ...again && { forceTranscode: true }, ...part && (way ? await cropWay(way, src, out, part) : { crop: part, process: async s => { await breathe(); return s; } }), ...height && src && { ...(await src.getDisplayHeight() <= await src.getDisplayWidth() ? { height: Math.min(height, await src.getDisplayHeight()) } : { width: Math.min(height, await src.getDisplayWidth()) }) }, ...(codec || height || again) && { ...!codec || codec !== await src?.getCodec() || height || again ? { quality: new m.Quality('high') } : {} } };
    if (['mp4', 'mov', 'm4a'].includes(fmt) && await m.canEncodeAudio('aac')) o.audio = { codec: 'aac' };
    const c = await m.Conversion.init(o), lost = c.discardedTracks.find(d => d.reason !== 'discarded_by_user');
    if (!c.isValid || lost) { await c.cancel().catch(() => {}); const e = new Error(WHY[lost?.reason] || 'w pliku nie ma potrzebnej ścieżki'); e.plain = true; throw e; }
    c.onProgress = p => onProgress?.(p);
    const kill = () => c.cancel().catch(() => {}); if (signal?.aborted) await kill(); signal?.addEventListener('abort', kill);
    try { await c.execute(); } catch (e) { await kill(); stop(signal); throw e; } finally { signal?.removeEventListener('abort', kill); }
  } finally { inp.dispose(); }
}
