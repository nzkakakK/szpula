// Obraz i dźwięk: odczyt danych nagrania, klatki, wykrywanie granic, cięcie i zmiana formatu.
import { sink as fileSink } from './store.js';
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
function look(canvas) {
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

/* ---------- cięcie i formaty ---------- */
export const FORMATS = { mp4: ['MP4', 'video'], mov: ['MOV', 'video'], mkv: ['MKV', 'video'], webm: ['WebM', 'video'], m4a: ['M4A', 'audio'], mp3: ['MP3', 'audio'], wav: ['WAV', 'audio'] };
const MAKE = { mp4: 'Mp4OutputFormat', mov: 'MovOutputFormat', mkv: 'MkvOutputFormat', webm: 'WebMOutputFormat', m4a: 'Mp4OutputFormat', mp3: 'Mp3OutputFormat', wav: 'WavOutputFormat' };
const WHY = { undecodable_source_codec: 'ten telefon nie umie odczytać tej ścieżki', unknown_source_codec: 'nieznany sposób zapisu w pliku', no_encodable_target_codec: 'ten telefon nie umie zapisać w tym formacie' };
export async function convert(file, name, { fmt, codec, height, start, end, exact, date }, onProgress, signal) {
  const m = await mb(), audio = FORMATS[fmt][1] === 'audio', inp = await open(file);
  try {
    if (fmt === 'mp3' && !await m.canEncodeAudio('mp3')) m.registerMp3Encoder();
    const src = await inp.getPrimaryVideoTrack(), out = new m.Output({ format: new m[MAKE[fmt]](), target: new m.StreamTarget(await fileSink(name), { chunked: true, chunkSize: 4 << 20 }) });
    const o = { input: inp, output: out, tracks: 'primary', showWarnings: false, copy: { shiftTolerance: Infinity, boundaryPolicy: 'shrink' }, tags: () => audio ? {} : { creationTime: date ? new Date(date) : null } };
    if (start != null) o.trim = { start, end };
    o.video = audio ? { discard: true } : { ...codec && { codec }, ...exact && { forceTranscode: true }, ...height && src && { ...(await src.getDisplayHeight() <= await src.getDisplayWidth() ? { height: Math.min(height, await src.getDisplayHeight()) } : { width: Math.min(height, await src.getDisplayWidth()) }) }, ...(codec || height || exact) && { ...!codec || codec !== await src?.getCodec() || height || exact ? { quality: new m.Quality('high') } : {} } };
    if (['mp4', 'mov', 'm4a'].includes(fmt) && await m.canEncodeAudio('aac')) o.audio = { codec: 'aac' };
    const c = await m.Conversion.init(o), lost = c.discardedTracks.find(d => d.reason !== 'discarded_by_user');
    if (!c.isValid || lost) { await c.cancel().catch(() => {}); const e = new Error(WHY[lost?.reason] || 'w pliku nie ma potrzebnej ścieżki'); e.plain = true; throw e; }
    c.onProgress = p => onProgress?.(p);
    const kill = () => c.cancel().catch(() => {}); if (signal?.aborted) await kill(); signal?.addEventListener('abort', kill);
    try { await c.execute(); } catch (e) { stop(signal); throw e; } finally { signal?.removeEventListener('abort', kill); }
  } finally { inp.dispose(); }
}
