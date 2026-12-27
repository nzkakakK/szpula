import { get, set, del, picUrl, putPic, delPic, copyFile, removeFile, listFiles, readFile, print, TYPES } from './store.js';
import { probe, thumbs, findParts, convert, cropVideo, WAYS, FORMATS, PHOTO, convertPhoto, drawn, jpeg, findPhotos, photoAt, photosFrom } from './media.js';
import { scan, rank, sure, SAME, MAYBE, peopleAt, differ, chatPeople } from './faces.js';
import { findNames, sameName, norm, look } from './names.js';

export const VERSION = 26;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view'), sheet = $('#sheet');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const low = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const pl = (n, a, b, c) => n + ' ' + (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
const nag = n => pl(n, 'nagranie', 'nagrania', 'nagrań');
const fot = n => pl(n, 'zdjęcie', 'zdjęcia', 'zdjęć');
// „12 nagrań, 5 zdjęć”
const many = L => { const f = L.filter(r => r.kind === 'photo').length, n = L.length - f; return f ? n ? `${nag(n)}, ${fot(f)}` : fot(f) : nag(n); };
const avg = L => { const F = L.filter(r => r.kind !== 'photo'); return F.length ? sum(F, r => r.dur) / F.length : 0; };
const clock = s => { s = Math.max(0, Math.round(s)); const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return H ? `${H}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const long = s => { s = Math.round(s); if (s < 60) return s + ' s'; const m = Math.round(s / 60); return m < 60 ? m + ' min' : `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}`; };
const size = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(b ? 1 : 0, Math.round(b / 1e6)) + ' MB';
const day = t => new Date(t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });
const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const sum = (L, f) => L.reduce((a, x) => a + f(x), 0);
const COLORS = ['#ff6a4d', '#7cc7e8', '#ffd66b', '#94dba9', '#c9b3f5', '#ffa3c2', '#5fd0c5', '#f2a65a'];
const P = { zoom: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2', next: 'M9 5l7 7-7 7', who: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-4 2.500-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M17.500 14.500c2.500.6 3.500 2.500 3.500 5.500', plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', shelf: 'M4 5h16v5H4zM4 14h16v5H4z', film: 'M4 5h16v14H4zM10 9l5 3-5 3z', bars: 'M5 20v-7M12 20V4M19 20v-11', heart: 'M12 20C5 15 3 11.500 4.500 8 6 5 10 5 12 8.500 14 5 18 5 19.500 8 21 11.500 19 15 12 20z', crop: 'M7 3v14h14M3 7h14v14', cut: 'M7 7l12 11M7 17L19 6M8 6a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM8 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', swap: 'M5 8h13l-3-3M19 16H6l3 3', out: 'M12 15V4M8 7.500L12 4l4 3.500M5 13v7h14v-7', face: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10v1M15 10v1M9 15c2 1.500 4 1.500 6 0', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', x: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', down: 'M6 9l6 6 6-6' };
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

const EMPTY = { recs: [], people: [], acts: [], cats: [], set: { faces: true }, lock: null, backup: null };
let db = EMPTY, tab = 'shelf', route = null, trail = [], cut = null, media = null;
let filt = { q: '', p: '', a: [], kind: '', fav: false }, sort = 'date', group = '', more = 60, statBy = 'dur', markMode = false;
// Zapisy z jednej chwili łączą się w jeden: przy tysiącach plików katalog ma kilkanaście MB
let pending = null;
const save = () => pending ||= Promise.resolve().then(() => { pending = null; return set('db', db); }).catch(e => { console.error(e); toast('Nie udało się zapisać zmian. Sprawdź wolne miejsce.'); });
const rec = i => db.recs.find(r => r.id === i), person = i => db.people.find(p => p.id === i), act = i => db.acts.find(a => a.id === i);
const actsOf = r => [...new Set([...r.acts, ...r.marks.map(m => m.a)])];
const recsOf = p => db.recs.filter(r => r.people.includes(p));
const others = () => db.people.filter(p => !p.me);
const byName = (a, b) => a.name.localeCompare(b.name, 'pl', { numeric: true });
const names = r => r.people.map(person).filter(p => p && !p.me).map(p => p.name).join(', ');
const unknown = r => (r.faces || []).filter(f => !f.p);
const loose = r => !r.people.some(i => person(i) && !person(i).me);

let tt; function toast(s) { const t = $('#toast'); t.textContent = s; try { t.hidePopover(); t.showPopover(); } catch { } clearTimeout(tt); tt = setTimeout(() => { try { t.hidePopover(); } catch { } }, 4500); }
async function hydrate(root = document) { for (const i of $$('img[data-pic]', root)) { const u = await picUrl(i.dataset.pic).catch(() => null); if (u) i.src = u; i.removeAttribute('data-pic'); } }
const img = (k, alt = '') => `<img data-pic="${h(k)}" alt="${h(alt)}">`;

/* ---------- kolejka zadań ---------- */
const jobs = [], log = []; let busy = null, wake = null, paused = false;
// again: false, gdy wynik jest potrzebny tylko na ekranie, z którego zadanie ruszyło
// first: zadanie wchodzi na początek kolejki
// key: to samo zadanie zlecone ponownie zastępuje swój nieudany wpis w historii
const queued = key => [busy, ...jobs].some(j => j && j.key === key);
function job(name, run, o = {}) { return new Promise(ok => { if (o.key) for (const l of log.filter(l => l.key === o.key)) log.splice(log.indexOf(l), 1); jobs[o.first ? 'unshift' : 'push']({ id: uid(), name, run, ok, key: o.key, again: o.again !== false }); if (!busy) next(); else tasksSync(); }); }
async function next() {
  if (busy) return; const j = paused ? null : jobs.shift();
  if (!j) { $('#job').hidden = !jobs.length; if (jobs.length) progress(0); wake?.release().catch(() => {}); wake = null; tasksSync(); if (stale) refresh(); return; }
  busy = j; j.stop = new AbortController(); j.from = Date.now(); j.p = 0; progress(0); tasksSync(); let r = null, state = 'ok', msg = '';
  if (!wake) wake = await navigator.wakeLock?.request('screen').catch(() => null);
  try { j.stop.signal.throwIfAborted?.(); r = await j.run(progress, j.stop.signal); }
  catch (e) { state = e.name === 'AbortError' ? 'stop' : 'err'; if (state === 'err') { msg = why(e); j.detail = [j.detail, `${e.name}: ${e.message}`].filter(Boolean).join('\n'); console.error(e); toast(j.name + ': ' + msg); } }
  note(j, state, msg); busy = null; j.ok(r); next();
}
function note(j, state, msg = '') { log.unshift({ id: j.id, name: j.name, run: j.run, key: j.key, again: j.again, detail: j.detail, state, msg, t: Date.now(), took: j.from ? (Date.now() - j.from) / 1000 : 0 }); log.splice(60); }
function drop(L) { for (const j of L) { jobs.splice(jobs.indexOf(j), 1); note(j, 'stop'); j.ok(null); } if (!busy) next(); tasksSync(); }
const why = e => e.plain ? e.message + '.' : e.name === 'QuotaExceededError' ? 'za mało miejsca w telefonie.' : e.message === 'media' ? 'tego formatu telefon nie odczytuje.' : 'coś poszło nie tak. Spróbuj jeszcze raz.';
const eta = () => { const t = (Date.now() - busy.from) / 1000; return busy.p > .05 && t > 4 ? 'jeszcze około ' + long(Math.max(1, t / busy.p * (1 - busy.p))) : 'trwa ' + long(t); };
function progress(p) {
  const e = $('#job'); if (busy) busy.p = p; else if (!paused) return; e.hidden = false;
  if (!e.firstChild) e.innerHTML = `<button data-act="tab" data-v="tasks"><b></b><span></span>${ico('next')}</button><i></i>`;
  $('b', e).textContent = busy ? busy.name + (jobs.length ? `, w kolejce ${jobs.length}` : '') : `Wstrzymane, w kolejce ${jobs.length}`; $('span', e).textContent = busy ? Math.round(p * 100) + '%' : ''; $('i', e).style.width = p * 100 + '%';
  const n = $('#now'); if (n && busy) { $('i', n).style.width = p * 100 + '%'; $('strong', n).textContent = Math.round(p * 100) + '%'; $('span', n).textContent = eta(); }
}
// Zakładka i licznik odświeżają się raz na klatkę, nawet gdy zadania sypią się setkami
let due = false;
function tasksSync() { if (due) return; due = true; requestAnimationFrame(() => { due = false; const n = jobs.length + !!busy, b = $('#tabs [data-v=tasks] span'); if (b) b.dataset.n = n || ''; if (!route && tab === 'tasks') { const y = scrollY; tasks(); scrollTo(0, y); } }); }
function tasks() {
  top('Procesy'); const S = { ok: 'Gotowe', stop: 'Przerwane', err: 'Nie udało się' }, bad = log.filter(l => l.again && l.state !== 'ok').length;
  view.innerHTML = `${busy ? `<div class="now" id="now"><b>${h(busy.name)}</b><div class="bar2"><i style="width:${busy.p * 100}%"></i></div><p><strong>${Math.round(busy.p * 100)}%</strong><span>${eta()}</span></p><button class="btn" data-act="stop">Przerwij to zadanie</button></div>` : `<div class="now idle"><b>${jobs.length ? 'Kolejka wstrzymana' : 'Nic się teraz nie dzieje'}</b></div>`}
  ${busy || jobs.length ? `<div class="two"><button class="btn main" data-act="pause">${paused ? 'Wznów kolejkę' : 'Wstrzymaj kolejkę'}</button><button class="btn red" data-act="stop-all">Przerwij wszystko</button></div><p class="soft">${paused && busy ? 'Obecne zadanie dokończy się, a następne poczekają. ' : ''}Zostaw apkę otwartą. W tle lub po zablokowaniu ekranu iPhone zatrzymuje pracę.</p>` : ''}
  ${jobs.length ? `<h2>W kolejce: ${jobs.length}</h2><ul class="tasks">${jobs.slice(0, 50).map((j, i) => `<li><b>${h(j.name)}</b>${i ? `<button class="txt" data-act="task-first" data-id="${j.id}">Najpierw</button>` : ''}<button class="ib" data-act="task-drop" data-id="${j.id}" aria-label="Usuń z kolejki">${ico('x')}</button></li>`).join('')}</ul>${jobs.length > 50 ? `<p class="soft">I jeszcze ${jobs.length - 50}.</p>` : ''}` : ''}
  ${log.length ? `<h2>Ostatnie</h2>${bad > 1 ? `<button class="btn" data-act="retry-all">Ponów nieudane i przerwane (${bad})</button>` : ''}<ul class="tasks">${log.map(l => `<li class="${l.state}"><div><b>${h(l.name)}</b><small>${S[l.state]}${l.msg ? ': ' + h(l.msg.replace(/\.$/, '')) : l.state === 'ok' ? ` w ${long(Math.max(1, l.took))}` : ''}, ${new Date(l.t).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}</small>${l.detail ? `<details><summary>Szczegóły</summary><pre>${h(l.detail)}</pre></details>` : ''}</div>${l.again && l.state !== 'ok' ? `<button class="txt" data-act="retry" data-id="${l.id}">Ponów</button>` : ''}</li>`).join('')}</ul><button class="btn" data-act="log-clear">Wyczyść historię</button>` : ''}`;
}
const retry = L => { for (const l of L) { log.splice(log.indexOf(l), 1); if (!l.key || !queued(l.key)) job(l.name, l.run, { key: l.key }); } };

/* ---------- wgrywanie i sortowanie ---------- */
const words = s => ' ' + low(s).replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ') + ' ';
const named = (file, n) => { const w = words(n); return w.trim().length > 1 && words(file).includes(w); };
async function importFiles(files, to) {
  let same = 0, bad = 0, left = files.length; const got = []; navigator.storage.persist?.();
  const est = await navigator.storage.estimate?.().catch(() => null), need = sum(files, f => f.size);
  if (est?.quota && est.quota - est.usage < need) toast(`Pliki mają ${size(need)}, a apka może zająć jeszcze ${size(est.quota - est.usage)}. Część może się nie zmieścić.`);
  for (const f of files) job('Wgrywam ' + f.name, async (p, sig) => {
    const key = await print(f), twin = db.recs.find(r => r.key === key);
    if (twin && !twin.gone) { same++; return; }
    const r = await add(f, { key, twin, name: f.name.replace(/\.[^.]+$/, ''), people: to ? [to] : [], ask: to ? 2 : 1 }, p, sig); if (r === 'same') { same++; return; } got.push(r); return r;
  }).then(r => {
    if (r === null) bad++;
    if (--left) return; const done = got.length, s = [done && 'Wgrano: ' + done, same && 'już były: ' + same, bad && 'pominięto: ' + bad].filter(Boolean).join(', '); if (done || same) toast(s + '.');
    const L = got.filter(r => inbox().includes(r)); if (!L.length) return; toast(s + '. Nowe pliki czekają w folderze Nieskategoryzowane.'); if (db.set.names) namesFor(L.filter(scannable));
  });
}
// Czy można teraz otworzyć okno albo ekran, nie przerywając niczego
const free = () => !(sheet.open || !lock.hidden || ['cut', 'crop', 'shots', 'chat', 'scan', 'names'].includes(route?.v) || media && !media.paused || view.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName));
// Podsumowanie po rozpoznaniu: ile plików trafiło do której osoby
const waits = new Map();
function report(L) {
  L = L.filter(r => db.recs.includes(r)); if (!L.length) return;
  const R = others().map(p => [p, L.filter(r => r.people.includes(p.id))]).filter(x => x[1].length).sort((a, b) => b[1].length - a[1].length), U = L.filter(r => unknown(r).length), N = L.filter(r => loose(r) && !unknown(r).length);
  if (sheet.open || !lock.hidden || !route && tab === 'tasks' || ['cut', 'crop', 'shots', 'chat', 'scan', 'names'].includes(route?.v) || media && !media.paused) return toast(`Posortowano. Przypisane: ${L.filter(r => !loose(r)).length}, do podpisania: ${U.length}.`);
  if (U.length) { if (route?.v !== 'sort') go({ v: 'sort' }); return toast(`Przypisane: ${L.filter(r => !loose(r)).length}, do podpisania: ${U.length}${N.length ? `, bez twarzy: ${N.length}` : ''}.`); }
  openSheet('Posortowane', `${R.map(([p, Q]) => row(p, Q)).join('')}${N.length ? `<p>Bez rozpoznanej twarzy: ${many(N)}.</p><button class="btn" data-act="loose">Pokaż folder Nieskategoryzowane</button>` : ''}<button class="btn main" data-act="close">Gotowe</button>`);
}
async function add(file, o, p, sig, move) {
  const info = await probe(file), id = o.twin?.id || uid(), ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] || ({ video: 'mp4', photo: 'jpg' })[info.kind] || 'm4a').toLowerCase(), name = `${id}-${uid()}.${ext}`;
  // iPhone potrafi zapisać ten sam film odrobinę inaczej, więc porównujemy też chwilę nagrania, długość i rozmiar kadru
  if (!move && !o.twin && info.kind === 'video' && info.date) { const t = db.recs.find(r => r.kind === 'video' && r.shot === info.date && Math.abs(r.dur - info.dur) < .1 && r.w === info.w && r.h === info.h); if (t && !t.gone) return 'same'; if (t) o.twin = t; }
  if (move) return register(file, move, info, ext, id, o);
  await copyFile(name, file, { onProgress: x => p(x * .9), signal: sig });
  return register(file, name, info, ext, id, o);
}
const move0 = o => o.hint || o.nofaces; // części i konwersje nie są osobnym nagraniem z aparatu
async function register(file, stored, info, ext, id, o) {
  const r = o.twin || { id, name: o.name, date: o.date || info.date || file.lastModified || Date.now(), added: Date.now(), people: [], acts: [], marks: [], faces: [], no: [], fav: false, note: '' };
  if (o.hint?.length) r.hint = [...o.hint];
  Object.assign(r, { hid: !!o.hid, file: stored, ext, size: file.size, dur: info.dur || 0, kind: info.kind, w: info.w, h: info.h, vc: info.vc, ac: info.ac, key: o.key || await print(file), gone: false });
  if (!move0(o)) r.shot = info.date || null;
  // skip 1: nowy, jeszcze nieskanowany; 2: bez skanowania
  if (o.ask && r.kind !== 'audio' && !r.seen) r.skip = o.twin ? 2 : o.ask;
  if (!o.twin) {
    r.people = [...(o.people || [])]; r.acts = [...(o.acts || [])]; r.marks = o.marks || [];
    // Nowe pliki czekają w folderze Nieskategoryzowane, a nazwę z pliku bierze pod uwagę dopiero skanowanie
    if (!r.people.length && !o.hint && o.ask !== 1) r.people = db.people.filter(q => [q.name, ...q.alias || []].some(n => named(file.name, n))).map(q => q.id);
    for (const a of db.acts) if (named(file.name, a.name) && !r.acts.includes(a.id)) r.acts.push(a.id);
    db.recs.push(r);
  }
  if (r.kind === 'video') try { const [b] = await thumbs(file, [Math.min(r.dur * .2, 20)]); if (b) await putPic(r.id, b); } catch (e) { console.warn(e); }
  if (r.kind === 'photo') await putPic(r.id, await jpeg(await drawn(file, 480)));
  if (r.kind === 'audio') settle();
  await save(); soft();
  if (r.kind !== 'audio' && db.set.faces && !o.nofaces && !o.ask && !r.faces.length && !r.seen) waits.set(r.id, faceJob(r).then(() => waits.delete(r.id)));
  return r;
}
// Pliki bez osoby, których rozpoznawanie przerwano. Rusza tylko na życzenie, nigdy samo przy starcie
const undone = () => db.set.faces ? db.recs.filter(r => loose(r) && !r.free && !r.seen && !r.skip && !r.gone && r.kind !== 'audio' && !r.faces.length && !waits.has(r.id) && !queued('face' + r.id)) : [];
function resume() {
  const L = undone(); if (!L.length) return;
  for (const r of L) waits.set(r.id, faceJob(r).then(() => waits.delete(r.id))); Promise.all(L.map(r => waits.get(r.id))).then(() => { soft(); if (L.length > 1) report(L); });
}
function faceJob(r, loud) {
  delete r.skip;
  return job('Szukam twarzy: ' + r.name, async (p, sig) => {
    let G; try { G = await scan(await readFile(r), r.dur, p, sig, r.kind === 'photo'); }
    // Plik, którego nie da się przeanalizować, oznaczamy jako sprawdzony, żeby nie wracał bez końca
    catch (e) { if (e.name !== 'AbortError' && navigator.onLine && rec(r.id)) { r.seen = true; settle(); soft(); } throw e; } if (!rec(r.id)) return; r.seen = true;
    if (!G.length && loose(r) && r.hint) r.people = [...new Set([...r.people, ...r.hint.filter(person)])];
    for (const f of r.faces) await delPic(f.pic);
    r.faces = []; r.auto = [];
    for (const g of G) { const pic = 'f' + uid(); await putPic(pic, await new Promise(k => g.canvas.toBlob(k, 'image/jpeg', .85))); r.faces.push({ d: g.d, n: g.n, pic, p: null, apart: g.apart }); }
    // Osoba znana z nazwy profilu: jedyna twarz na nagraniu należy do niej, chyba że wygląda zupełnie inaczej
    const q = person(r.prof), F = r.faces; if (q && F.length === 1 && !(rank(F[0], [q])[0]?.m > MAYBE)) teach(r, F[0], q);
    settle(); await save(); soft(true);
    if (loud) toast(G.length ? 'Znalezione twarze: ' + G.length + '.' : 'Nie widać tu wyraźnie żadnej twarzy. Przypisz osobę ręcznie.');
  }, { key: 'face' + r.id });
}
/* ---------- nazwy profili ---------- */
// Folder Nieskategoryzowane: wszystko, co nie ma jeszcze żadnej osoby
const inbox = () => { const T = new Set(db.people.map(p => p.id)); return db.recs.filter(r => !r.people.some(i => T.has(i))); };
function toInbox(L) { for (const r of L) { r.people = []; r.auto = []; r.skip = 2; delete r.prof; delete r.names; delete r.hint; for (const f of r.faces) f.p = '-'; } prune(); save(); }
const scannable = r => r && !r.gone && r.kind !== 'audio';
// Nazwy i inne nazwy osób, bez założonych automatycznie „Osoba N”
const known = () => db.people.filter(p => !p.me).flatMap(p => [...p.tmp ? [] : [p.name], ...p.alias || []].map(n => [n, p]));
const byProfile = n => known().find(([k]) => sameName(k, n))?.[1];
// Słowa, które nigdy nie są szukaną nazwą: własne nazwy i te odrzucone przez użytkownika
const notName = () => [...db.set.not || [], ...db.people.filter(p => p.me).flatMap(p => [p.name, ...p.alias || []])];
const guessed = () => db.recs.filter(r => r.names?.length && !r.gone);
// Pozycja „Osoba N”, w której leży plik, o ile to jedyna osoba na nim
const soloOf = r => { const L = r.people.map(person).filter(q => q && !q.me); return L.length === 1 && L[0].tmp ? L[0] : null; };
// Osoba dopisana tylko dlatego, że nagranie powstało w podobnym czasie: nie potwierdza jej ani twarz, ani nazwa profilu
const weak = (r, i) => !!r.auto?.includes(i) && r.prof !== i && !r.faces.some(f => f.p === i);
// Takie osoby ustępują nazwie z ekranu, zamiast przejąć ją razem ze wszystkimi swoimi plikami
const strays = r => r.people.filter(i => { const q = person(i); return q && !q.me && weak(r, i) && (!q.tmp || q.faces?.length > 0); });
// Czy scalenie połączyłoby dwie osoby o wyraźnie różnych twarzach
// Nazwa dopisana do osoby przez użytkownika jest pewna, nawet gdy twarz wygląda inaczej
const clash = (r, p, name) => odd(r, p) && !(name && p.alias?.some(a => sameName(a, name)));
const odd = (r, p) => { const q = soloOf(r); if (q) return q !== p && !strays(r).includes(q.id) && q.faces?.length > 0 && rank({ d: q.faces }, [p])[0]?.m > MAYBE; return r.faces.length === 1 && !r.faces[0].p && rank(r.faces[0], [p])[0]?.m > MAYBE; };
function nameJob(r) {
  if (r.skip === 1) r.skip = 2;
  return job('Szukam nazwy: ' + r.name, async (p, sig) => {
    if (!rec(r.id)) return;
    let R; try { R = await findNames(await readFile(r), r.dur, r.kind === 'photo', known().map(k => k[0]), p, sig, notName()); }
    catch (e) { if (e.name !== 'AbortError' && navigator.onLine && rec(r.id)) { r.named = 2; save(); } throw e; } if (!rec(r.id)) return; r.named = 2;
    r.ns = R.stats; if (!R.found) R.found = known().find(([n]) => named(r.name, n))?.[0] || null;
    const q = R.found && byProfile(R.found);
    if (q && !r.no.includes(q.id) && !clash(r, q, R.found)) { bind(r, R.found, q); r.auto = [...new Set([...r.auto || [], q.id])]; }
    // Znana nazwa przy zupełnie innej twarzy: decyzja należy do użytkownika
    else r.names = q && !r.no.includes(q.id) ? [R.found, ...R.names.filter(n => !sameName(n, R.found))] : R.names;
    prune(); await save(); soft(true); return R;
  }, { key: 'name' + r.id });
}
async function namesFor(L) {
  const R = await Promise.all(L.map(r => nameJob(r))); if (!R.some(Boolean)) return; autoNames(); soft(true); L = L.filter(r => rec(r.id));
  const own = r => person(r.prof) || null, A = L.filter(own), B = L.filter(r => !own(r) && r.names?.length), C = L.length - A.length - B.length;
  const text = [A.length && `Przypisane: ${A.length}`, B.length && `do wyboru: ${B.length}`, C && `bez nazwy: ${C}`].filter(Boolean).join(', ') + '.'; if (!rec(L[0]?.id)) return;
  if (!free()) return toast('Nazwy profili. ' + text + (B.length ? ' Wybór czeka w zakładce Osoby.' : ''));
  openSheet('Nazwy profili', `<p>${text}</p>${[...new Set(A.map(own))].map(p => row(p, A.filter(r => own(r) === p))).join('')}${B.length ? '<button class="btn main" data-act="names">Wybierz nazwy</button>' : ''}<button class="btn${B.length ? '' : ' main'}" data-act="close">${B.length ? 'Później' : 'Gotowe'}</button>`);
}
// Łączy nagranie z osobą i zapamiętuje nazwę profilu. Osoba założona automatycznie zlewa się z właściwą
function bind(r, name, p) {
  const other = p && odd(r, p) && naming?.r !== r; // twarz niepodobna do osoby nie staje się jej wzorcem
  const out = strays(r).filter(i => i !== p?.id); if (out.length) { r.people = r.people.filter(i => !out.includes(i)); r.auto = r.auto.filter(i => !out.includes(i)); }
  const solo = soloOf(r);
  if (!p) { if (solo) { p = solo; p.name = name; p.tmp = false; } else p = addPerson(name); } else if (solo && solo !== p) mergePeople(solo, p);
  if (p.tmp) { p.name = name; p.tmp = false; }
  keepName(p, name);
  if (!r.people.includes(p.id)) r.people.push(p.id); r.no = r.no.filter(x => x !== p.id); r.prof = p.id; delete r.names; if (r.skip === 1) r.skip = 2;
  const U = unknown(r); if (U.length === 1 && r.faces.length === 1 && !other) teach(r, U[0], p); return p;
}
const keepName = (p, n) => { if (n && !sameName(p.name, n) && low(p.name) !== low(n) && !(p.alias || []).some(a => sameName(a, n))) p.alias = [...p.alias || [], n]; };
// Przy zmianie imienia nazwa profilu zostaje zapamiętana, żeby następne skany nadal trafiały do tej osoby
function rename(p, n) { const old = p.name, keep = !p.tmp && (look(old) >= .7 || db.recs.some(r => r.prof === p.id)); p.name = n; p.tmp = false; if (keep) keepName(p, old); }
// Pliki bez osoby, na których skan widział jedno z tych słów, także gdy nie było go wśród podpowiedzi
const withWord = (W, p) => db.recs.filter(q => !(p && q.no.includes(p.id)) && !(p && q.people.includes(p.id) && !q.names) && [...q.names || [], ...loose(q) ? Object.keys(q.ns || {}) : []].some(t => W.some(w => sameName(w, t))));
function spread(W, p) {
  const L = withWord(W, p); for (const q of L) { bind(q, W.find(w => [...q.names || [], ...Object.keys(q.ns || {})].some(t => sameName(w, t))), p); q.auto = [...new Set([...q.auto || [], p.id])]; }
  // Reszta plików tej samej osoby nie potrzebuje już osobnego wyboru
  for (const q of guessed()) if (q.people.includes(p.id) && !weak(q, p.id)) delete q.names;
  return L;
}
// Wybór przy jednym pliku powtarza się wszędzie, gdzie widać to samo słowo. W: słowo z ekranu i ewentualnie wpisana nazwa
let naming = null;
function choose(r, W, p) {
  W = [...new Set([W].flat().filter(Boolean))]; naming = { r }; const main = W.at(-1);
  p = bind(r, main, p); for (const w of W) keepName(p, w); naming = null; const L = spread(W, p);
  settle(); tidy(); closeSheet(); toast(`Przypisano do: ${p.name}.${L.length ? ` Tak samo jeszcze: ${many(L)}.` : ''}`); render();
}
function profileSheet(r, name = '') {
  naming = { r, word: name }; const n = name ? withWord([name]).filter(q => q !== r).length : 0, q = soloOf(r), solo = q && !strays(r).includes(q.id) ? q : null, P = db.people.filter(p => !p.me);
  openSheet('Czyj to profil?', `${name ? `<p class="soft">Zapamiętam słowo <b>${h(name)}</b> przy wybranej osobie${n ? ` i tak samo przypiszę inne pliki, na których je widać: ${n}` : ''}.</p>` : ''}<form id="f-name"><label>Nazwa profilu<input name="n" value="${h(name)}" autocomplete="off" autocapitalize="off" required maxlength="40"></label><button class="btn main">${solo ? `Nazwij tak pozycję ${h(solo.name)}` : 'Zapisz jako nową osobę'}</button></form>${P.length ? `<h3>Albo dopisz do istniejącej</h3>${peopleChips(p => !p.me, 'name-put')}` : ''}${name ? `<button class="btn" data-act="name-not" data-n="${h(name)}">To nie jest nazwa tej osoby</button><p class="soft">Na przykład Twój własny nick albo napis serwisu. Apka przestanie go brać pod uwagę.</p>` : ''}`);
}
// Pliki jednej pozycji „Osoba N” to jeden wybór; najpierw nazwy widoczne na największej liczbie plików
function nameGroups() {
  const G = new Map(); for (const r of guessed()) { const q = soloOf(r), p = q && !strays(r).includes(q.id) ? q : null, k = p?.id || r.id; if (!G.has(k)) G.set(k, { p, L: [] }); G.get(k).L.push(r); }
  return [...G.values()].map(({ p, L }) => {
    const N = []; for (const r of L) r.names.forEach((t, i) => { const o = N.find(x => sameName(x.t, t)); if (!o) N.push({ t, r, n: 1, i }); else if (o.last !== r) { o.n++; o.i += i; } (o || N.at(-1)).last = r; });
    return { p, L, N: N.sort((a, b) => b.n - a.n || a.i / a.n - b.i / b.n).slice(0, 8) };
  }).sort((a, b) => b.L.length - a.L.length);
}
// Wybór nazwy bez pytania, na podstawie wszystkich czekających plików naraz. Wątpliwe zostają na liście
function decide(G) {
  const C = new Map(), of = t => { const k = norm(t); let c = C.get(k); if (!c) { for (const x of C.values()) if (k.length > 6 && sameName(x.t, t)) { c = x; break; } C.set(k, c ||= { t, units: new Set(), files: new Set(), spell: new Map() }); } return c; };
  for (const g of G) for (const r of g.L) for (const t of r.names) { const c = of(t); c.units.add(g); c.files.add(r); c.spell.set(t, (c.spell.get(t) || 0) + 1); }
  // Nazwa widoczna przy różnych twarzach albo prawie wszędzie obok innej nazwy to własny nick lub napis serwisu
  const acct = t => look(t) >= .7;
  const usual = c => {
    if (c.usual !== undefined) return c.usual; if (db.set.often?.some(t => sameName(t, c.t))) return c.usual = true; const U = [...c.units], F = U.map(g => g.p?.faces || (g.L[0].faces.length === 1 ? g.L[0].faces[0].d : null)).filter(f => f?.length).slice(0, 8);
    const alien = U.length > 2 && F.some((a, i) => F.some((b, j) => j > i && rank({ d: a }, [{ id: '', faces: b }])[0].m > MAYBE));
    c.usual = alien || G.length > 4 && U.length > .6 * G.length && U.filter(g => g.L.some(r => r.names.some(t => acct(t) && of(t) !== c))).length > U.length / 2;
    // Pamiętamy to, bo po rozdzieleniu plików nie byłoby już z czym porównać. Do ręcznego wyboru nazwa nadal zostaje
    if (c.usual) db.set.often = [...db.set.often || [], c.t]; return c.usual;
  };
  const out = [];
  for (const g of G) {
    const K = new Map();
    for (const r of g.L) r.names.forEach((t, i) => {
      const c = of(t); if (usual(c)) return; const st = r.ns?.[t], many = c.files.size > 1, still = st && (r.kind === 'photo' || st.p >= .5), a = Math.max(look(t), st?.l || 0) >= .7;
      const ok = a ? t.length > 3 && (many || (st ? st.c >= 65 && (r.kind === 'photo' || st.p >= .3) : i === 0))
        // Zwykłe słowo, np. samo imię, musi stać u góry ekranu i wyróżniać kilka plików spośród reszty
        : many && still && st.y < .25 && /^\p{Lu}/u.test(t) && G.length > 3 && c.units.size <= G.length / 3;
      if (!ok) return; const v = Math.max(look(t), st?.l || 0) + (many ? .8 : 0) + (st && r.kind !== 'photo' && st.p >= .5 ? 1 : 0) + (st?.y < .2 ? .5 : 0), o = K.get(c); if (!o || o.v < v) K.set(c, { c, v, r, k: norm(t) });
    });
    // „star92” obok „kasia_star92” to ucięty odczyt tej samej nazwy
    const L = [...K.values()].filter(x => ![...K.values()].some(y => y !== x && y.k.length > x.k.length && y.k.includes(x.k))).sort((a, b) => b.v - a.v);
    if (L[0] && !(L[1] && L[0].v - L[1].v < .4)) out.push({ g, c: L[0].c, v: L[0].v });
  }
  return out.sort((a, b) => b.v - a.v);
}
function autoNames() {
  let all = 0;
  for (let k = 0; k < 3; k++) {
    let n = 0;
    for (const { g, c } of decide(nameGroups())) {
      const name = [...c.spell].sort((a, b) => b[1] - a[1])[0][0];
      for (const r of g.L) {
        if (!r.names?.some(t => sameName(t, name))) continue; const p = byProfile(name); if (p && (r.no.includes(p.id) || clash(r, p, name))) continue;
        const q = bind(r, name, p); r.auto = [...new Set([...r.auto || [], q.id])]; n++;
      }
    }
    if (!n) break; all += n; tidy();
  }
  if (all) { settle(); tidy(); } return all;
}
// Reszta plików tej samej osoby nie potrzebuje już osobnego wyboru
const tidy = () => { for (const q of guessed()) if (q.people.some(i => { const p = person(i); return p && !p.me && !p.tmp && !weak(q, i) && db.recs.some(r => r.prof === i); })) delete q.names; };
function namesView() {
  top('Nazwy profili'); const G = nameGroups().slice(0, 40);
  view.innerHTML = G.length ? '<p class="soft">Tu apka nie ma pewności, która nazwa jest właściwa. Dotknij jej, a pozostałe pliki z tą nazwą przypiszą się same.</p>' + G.map(({ p, L, N }) => `<div class="face prof">${img(L[0].id)}<div><b>${h(p ? p.name : L[0].name)}</b>${p ? `<small>${many(recsOf(p.id))}</small>` : ''}<div class="chips">${N.map(n => `<button data-act="name-pick" data-id="${n.r.id}" data-n="${h(n.t)}">${h(n.t)}${n.n > 1 ? ` <small>${n.n}×</small>` : ''}</button>`).join('')}</div><div class="two"><button class="btn" data-act="name-pick" data-id="${L[0].id}">Wpisz inną</button><button class="btn" data-act="name-none" data-id="${L[0].id}">Pomiń</button></div></div></div>`).join('') : `<div class="empty">${ico('who')}<h2>Wszystko wybrane</h2></div>`;
}
/* ---------- co przeskanować ---------- */
function scanView() {
  const L = route.ids.map(rec).filter(scannable), on = route.on = new Set([...route.on].filter(i => L.some(r => r.id === i))), all = L.length > 0 && on.size === L.length, off = on.size ? '' : ' disabled'; if (!L.length) return back();
  top('Co przeskanować?', `<button class="txt" data-act="scan-all">${all ? 'Odznacz' : 'Wszystkie'}</button>`);
  view.innerHTML = `<p class="soft">Zaznacz pliki. <b>Nazwa</b> szuka nazwy profilu widocznej na ekranie i jest szybsza. <b>Twarze</b> rozpoznają osoby po wyglądzie.</p><div class="gal">${L.map(r => `<button class="card" data-act="scan-tap" data-id="${r.id}" aria-label="${h(r.name)}" aria-pressed="${on.has(r.id)}">${mini(r)}</button>`).join('')}</div><button class="btn" data-act="scan-no">Nie skanuj żadnych</button>
  <div class="selbar"><b>${on.size}</b><button class="btn main" data-act="scan-names"${off}>Szukaj nazwy</button><button class="btn line" data-act="scan-faces"${off}>Twarze</button></div>`;
}
function inScan(names) {
  const all = [...sel].map(rec).filter(Boolean), L = all.filter(scannable); if (!L.length) return toast('Nagrań dźwięku ani samych wpisów nie da się przeskanować.');
  for (const r of L) if (r.skip === 1) r.skip = 2; sel = null; save(); render(); toast(`${names ? 'Szukam nazw' : 'Szukam twarzy'}: ${many(L)}. Nie zamykaj apki.`); names ? namesFor(L) : facesFor(L);
}
function scanGo(names) {
  const L = [...route.on].map(rec).filter(scannable); for (const i of route.ids) { const r = rec(i); if (r?.skip === 1) r.skip = 2; } save(); back(); toast(`${names ? 'Szukam nazw' : 'Szukam twarzy'}: ${many(L)}. Nie zamykaj apki.`);
  if (names) return namesFor(L); facesFor(L);
}
function facesFor(L) {
  for (const r of L) if (!waits.has(r.id)) waits.set(r.id, faceJob(r).then(() => waits.delete(r.id))); Promise.all(L.map(r => waits.get(r.id))).then(() => { soft(); report(L); });
}
function assign(r) {
  let n = 0; const can = f => db.people.filter(q => !r.no.includes(q.id) && !f.not?.includes(q.id) && !(f.apart || []).some(i => r.faces[i]?.p === q.id));
  // Od najpewniejszego dopasowania; jedna osoba nie może być dwiema twarzami z tej samej klatki
  for (;;) { const [b] = unknown(r).map(f => ({ f, s: sure(rank(f, can(f))) })).filter(x => x.s).sort((x, y) => x.s.m - y.s.m); if (!b) break; const f = b.f, p = b.s.p; { f.p = p.id; if (!r.people.includes(p.id)) { r.people.push(p.id); r.auto = [...new Set([...r.auto || [], p.id])]; n++; } } }
  return n;
}
// Twarze ręcznie odłączone od siebie: gdy jedna dostaje osobę, druga nie może trafić do niej sama
function keepApart(F, p) { const K = new Set(F.map(f => f.pic)); for (const r of db.recs) for (const y of r.faces) if (!y.p && y.alien?.some(k => K.has(k)) && !y.not?.includes(p.id)) y.not = [...y.not || [], p.id]; }
function teach(r, f, p) {
  keepApart([f], p); if (f.not) f.not = f.not.filter(i => i !== p.id);
  const old = person(f.p); if (old && old !== p) { const D = new Set(f.d.map(String)); old.faces = (old.faces || []).filter(d => !D.has(String(d))); }
  f.p = p.id; p.faces = [...p.faces || [], ...f.d].slice(-48); p.pic ||= f.pic; r.no = r.no.filter(x => x !== p.id); if (!r.people.includes(p.id)) r.people.push(p.id);
}
// Znane twarze dostają osobę. Nowe i niepewne czekają na podpis, a pliki zostają w folderze Nieskategoryzowane
function settle() {
  for (const r of db.recs) assign(r);
  prune(); save();
}
// Wcześniejsze wersje zakładały osoby bez imienia („Osoba 7”). Usuwamy je, a ich pliki wracają do folderu Nieskategoryzowane
function dissolve() {
  const w = low(db.set.prefix || 'Osoba') + ' ', D = new Set(db.people.filter(p => !p.me && (p.tmp || low(p.name).startsWith(w) && /^\d+$/.test(p.name.slice(w.length)))).map(p => p.id)); if (!D.size) return;
  for (const r of db.recs) {
    if (r.people.some(i => D.has(i))) { r.people = r.people.filter(i => !D.has(i)); r.skip ||= 2; }
    if (r.auto) r.auto = r.auto.filter(i => !D.has(i)); if (D.has(r.prof)) delete r.prof; for (const f of r.faces) if (D.has(f.p)) f.p = null;
  }
  db.people = db.people.filter(p => !D.has(p.id));
}
// Nowe i niepewne twarze ułożone w grupy tej samej osoby, żeby wystarczył jeden podpis
function faceGroups() {
  const G = []; for (const { r, f } of db.recs.flatMap(r => unknown(r).map(f => ({ r, f }))).sort((a, b) => b.f.n - a.f.n).slice(0, 400)) {
    const [k] = rank(f, G.filter(x => !x.L.some(y => y.r === r || y.f.alien?.includes(f.pic)))); if (k && k.m < SAME) k.p.L.push({ r, f }); else G.push({ id: f.pic, faces: f.d, L: [{ r, f }] });
  }
  return G.sort((a, b) => b.L.length - a.L.length);
}
// Podpis jednej twarzy obejmuje całą jej grupę, a zapamiętany wzorzec także następne skany
function nameFace(r, f, p) {
  const had = new Set(recsOf(p.id)), L = f.p ? [] : faceGroups().find(g => g.L.some(x => x.f === f))?.L || []; keepApart(L.map(x => x.f), p); teach(r, f, p); delete r.names;
  L.filter(x => x.f !== f && !x.r.no.includes(p.id) && !x.r.faces.some(y => y.p === p.id)).forEach((x, i) => { if (i < 5) teach(x.r, x.f, p); else { x.f.p = p.id; if (!x.r.people.includes(p.id)) x.r.people.push(p.id); } delete x.r.names; });
  settle(); const N = recsOf(p.id).filter(x => !had.has(x)); toast(`${p.name}: ${N.length ? 'dodano ' + many(N) : 'twarz zapamiętana'}. Następne skany dopiszą tę osobę same.`);
}
// Osoby założone automatycznie znikają, gdy nic już do nich nie należy
const prune = () => { db.people = db.people.filter(p => !p.tmp || db.recs.some(r => r.people.includes(p.id))); };
function mergePeople(from, to) {
  const W = from.tmp || from.me || to.me ? [] : [...from.alias || [], ...look(from.name) >= .7 || db.recs.some(r => r.prof === from.id) ? [from.name] : []];
  to.cats = [...new Set([...to.cats || [], ...from.cats || []])];
  for (const r of db.recs) { if (r.prof === from.id) r.prof = to.id; if (r.people.includes(from.id)) r.people = [...new Set(r.people.map(x => x === from.id ? to.id : x))]; if (r.auto) r.auto = [...new Set(r.auto.map(x => x === from.id ? to.id : x))]; for (const f of r.faces) if (f.p === from.id) f.p = to.id; r.no = r.no.filter(x => x !== from.id && !(x === to.id && r.people.includes(x))); }
  to.faces = [...to.faces || [], ...from.faces || []].slice(-48); to.pic ||= from.pic; db.people = db.people.filter(p => p !== from); for (const w of W) keepName(to, w); if (W.length) spread(W, to); settle();
}
const addPerson = (name, o = {}) => { const p = { id: uid(), name: name.trim(), alias: [], faces: [], color: COLORS[db.people.length % COLORS.length], ...o }; db.people.push(p); for (const r of db.recs) if (!r.people.length && named(r.name, p.name)) r.people.push(p.id); save(); return p; };
const addAct = name => { name = name.trim().replace(/\s+/g, ' '); if (!name) return; const old = db.acts.find(a => low(a.name) === low(name)); if (old) return old; const a = { id: uid(), name, color: COLORS[db.acts.length % COLORS.length] }; db.acts.push(a); return a; };
async function removeRec(r) { forget(r.id); db.recs = db.recs.filter(x => x !== r); await save(); if (!r.gone) await removeFile(r.file).catch(console.warn); await delPic(r.id); for (const f of r.faces) if (!db.people.some(p => p.pic === f.pic)) await delPic(f.pic); }

/* ---------- ekrany ---------- */
const TABS = [['shelf', 'Osoby', 'who'], ['list', 'Zbiór', 'film'], ['stats', 'Statystyki', 'bars'], ['tasks', 'Procesy', 'clock']];
function go(r) { trail.push({ route, y: scrollY }); route = r; render(); scrollTo(0, 0); }
function back() { sel = null; const t = trail.pop() || { route: null, y: 0 }; route = t.route; cut = null; render(); scrollTo(0, t.y); }
function top(title, extra = '') { $('#top').innerHTML = (route ? `<button class="ib" data-act="back" aria-label="Wróć">${ico('back')}</button>` : '') + `<h1>${h(title)}</h1>${extra}`; }
function render() {
  if (media) { media.pause(); URL.revokeObjectURL(media.src); media = null; }
  $('#tabs').innerHTML = TABS.map(([k, n, i]) => `<button data-act="tab" data-v="${k}" aria-current="${!route && tab === k}">${ico(i)}<span>${n}</span></button>`).join('') + `<button class="add" data-act="add">${ico('plus')}<span>Dodaj</span></button>`;
  tasksSync(); const v = route?.v || tab; view.className = v;
  ({ shelf, list, stats, tasks, rec: recView, person: personView, cut: cutView, crop: cropView, shots: shotsView, chat: chatView, scan: scanView, names: namesView, inbox: inboxView, sort: sortView })[v](); hydrate(view);
}
// Odświeżenie po zadaniu w tle: nie przerywa odtwarzania ani pisania
function soft(faces) { if (route?.v === 'rec') { if (faces) recParts(); return; } if (['cut', 'crop', 'shots', 'chat'].includes(route?.v) || view.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; const y = scrollY; render(); scrollTo(0, y); }

const REEL = `<svg class="reel" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19"/><path d="M20 4v7M20 29v7M6.200 12l6 3.500M27.800 24.500l6 3.500M6.200 28l6-3.500M27.800 15.500l6-3.500"/><circle class="hub" cx="20" cy="20" r="6"/></svg>`;
const total = L => { const d = sum(L, r => r.dur); return many(L) + (d ? ', ' + long(d) : ''); };
const byDate = L => [...L].sort((a, b) => b.date - a.date);
const face = (p, L = p ? recsOf(p.id) : []) => p?.pic ? img(p.pic) : L.some(r => r.kind !== 'audio') ? img(byDate(L).find(r => r.kind !== 'audio').id) : `<span class="mono">${h((p?.name || '?')[0].toUpperCase())}</span>`;
const mini = r => `<span class="th">${r.kind === 'audio' ? REEL : img(r.id)}${r.kind === 'photo' ? '' : `<em>${clock(r.dur)}</em>`}</span>`;
const row = (p, L) => `<button class="prow" data-act="${p ? 'person' : 'loose'}" data-id="${p?.id || ''}"${sel && p && !route && tab === 'shelf' ? ` aria-pressed="${sel.has(p.id)}"` : ''} style="--c:${p?.color || '#6d7196'}"><span class="av">${p ? face(p, L) : ico('shelf')}</span><span class="nm"><b>${h(p ? p.name : 'Nieskategoryzowane')}</b><small>${p?.me ? 'To ja, ' : ''}${total(L)}</small>${p && catsOf(p).length ? `<small class="cat">${catsOf(p).map(c => `<i style="--c:${c.color}"></i>${h(c.name)}`).join(' ')}</small>` : ''}</span><svg class="i go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>${L.length > 1 ? `<span class="strip4">${byDate(L).slice(0, 4).map((r, i) => i === 3 && L.length > 4 ? mini(r).replace('</span>', `<strong>+${L.length - 3}</strong></span>`) : mini(r)).join('')}</span>` : ''}</button>`;
const mergeBar = () => sel ? `<div class="selbar"><b>Zaznaczone: ${sel.size}</b><button class="btn main" data-act="sel-cat"${sel.size ? '' : ' disabled'}>Do kategorii</button><button class="btn line" data-act="sel-merge"${sel.size > 1 ? '' : ' disabled'}>Scal</button></div>` : '';
function mergeSel(to) { const L = [...sel].map(person).filter(p => p && p !== to); sel = null; closeSheet(); for (const p of L) mergePeople(p, to); render(); toast(`Scalono: ${to.name}.`); }
/* ---------- kategorie osób ---------- */
let catF = '', catFor = [];
const cat = id => db.cats.find(c => c.id === id), catsOf = p => db.cats.filter(c => p?.cats?.includes(c.id)), inCat = p => !catF || (catF === '-' ? !catsOf(p).length : !!p.cats?.includes(catF));
const catBar = () => { if (catF && catF !== '-' && !cat(catF)) catF = ''; const chip = (v, n, k, c = '#f4f1ea') => `<button data-act="cat-f" data-v="${v}" aria-pressed="${catF === v}" style="--c:${c}">${h(n)} <small>${k}</small></button>`;
  return db.people.length ? `<div class="chips scroll" id="cats">${db.cats.length ? chip('', 'Wszyscy', db.people.length) + db.cats.map(c => chip(c.id, c.name, db.people.filter(p => p.cats?.includes(c.id)).length, c.color)).join('') + chip('-', 'Bez kategorii', db.people.filter(p => !catsOf(p).length).length) : ''}<button data-act="cats">${db.cats.length ? 'Edytuj' : ico('plus') + ' Kategorie'}</button></div>` : ''; };
const catChips = (L, a) => db.cats.map(c => `<button data-act="${a}" data-id="${c.id}" aria-pressed="${L.length > 0 && L.every(p => p.cats?.includes(c.id))}" style="--c:${c.color}">${h(c.name)}</button>`).join('');
const catForm = many => `<form id="f-cats"><label>${many ? 'Nowe kategorie, po przecinku lub w osobnych liniach<textarea name="t" rows="3" required></textarea>' : 'Nowa kategoria<input name="t" autocomplete="off" required maxlength="40">'}</label><button class="btn${db.cats.length ? '' : ' main'}">Dodaj</button></form>`;
// Bez osób: edycja listy kategorii. Z osobami: przypisywanie ich do kategorii
function catSheet(L = []) {
  catFor = L.map(p => p.id);
  openSheet(L.length ? 'Do jakiej kategorii?' : 'Kategorie', L.length ? `${db.cats.length ? `<p class="soft">Osoba może być w kilku naraz.</p><div class="chips">${catChips(L, 'cat-put')}</div>` : ''}${catForm()}${db.cats.length ? '<button class="btn main" data-act="cat-done">Gotowe</button>' : ''}`
    : `${catForm(true)}${db.cats.length ? `<ul class="edit">${db.cats.map(c => `<li><input data-recat="${c.id}" value="${h(c.name)}" maxlength="40" aria-label="Nazwa kategorii"><button class="ib" data-act="cat-del" data-id="${c.id}" aria-label="Usuń ${h(c.name)}">${ico('bin')}</button></li>`).join('')}</ul>` : ''}`);
}
const flip = (L, id) => { const all = L.every(p => p.cats?.includes(id)); for (const p of L) p.cats = all ? p.cats.filter(x => x !== id) : [...new Set([...p.cats || [], id])]; save(); };
function shelf() {
  top('Osoby', `${db.people.length > 1 ? selBtn() : ''}<button class="ib" data-act="new-person" aria-label="Dodaj osobę">${ico('plus')}</button><button class="ib" data-act="settings" aria-label="Ustawienia">${ico('gear')}</button>`);
  if (!db.recs.length && !db.people.length) { view.innerHTML = `<div class="empty"><div class="tape big" style="--c:#ff6a4d"><span class="lab"><b>Pierwsza taśma</b></span><span class="win">${REEL}${REEL}</span></div><h2>Nie ma tu jeszcze nikogo</h2><p>Dodaj filmy, zdjęcia lub nagrania dźwięku. Trafią do folderu Nieskategoryzowane, a stamtąd ułożysz je według osób: po twarzy albo po nazwie profilu. Wszystko zostaje w tym telefonie.</p><button class="btn main" data-act="add">Dodaj pliki</button></div>`; return; }
  const O = others().filter(inCat).map(p => ({ p, L: recsOf(p.id) })).sort((a, b) => !!a.p.tmp - !!b.p.tmp || b.L.length - a.L.length || byName(a.p, b.p)), mine = db.people.filter(p => p.me && inCat(p)), none = inbox(), ask = db.recs.flatMap(unknown).length, left = undone(), named1 = guessed(), faces1 = ask ? faceGroups() : [];
  view.innerHTML = (named1.length ? `<button class="ask" data-act="names">${ico('who')}<span><b>Wybierz nazwy profili</b>Czekają: ${many(named1)}</span></button>` : '') + (ask ? `<button class="ask" data-act="sort">${ico('face')}<span><b>Podpisz twarze</b>Czekają: ${pl(faces1.length, 'osoba', 'osoby', 'osób')}</span></button>` : '') + (left.length ? `<div class="left"><b>Przerwane rozpoznawanie: ${many(left)}</b><div class="two"><button class="btn main" data-act="resume">Dokończ</button><button class="btn" data-act="resume-no">Pomiń</button></div></div>` : '') + catBar() + (catF && !O.length && !mine.length ? '<p class="soft">Nikogo tu jeszcze nie ma. Dotknij Wszyscy, potem Zaznacz, wybierz osoby i dodaj je do kategorii.</p>' : '') + (catF ? '' : row(null, none)) + O.map(o => row(o.p, o.L)).join('') + mine.map(p => row(p, recsOf(p.id))).join('') + (db.lock ? '' : '<button class="btn" data-act="pin-new">Zabezpiecz apkę PIN-em</button>') + mergeBar();
}
const SORTS = { date: ['Najnowsze', (a, b) => b.date - a.date], old: ['Najstarsze', (a, b) => a.date - b.date], long: ['Najdłuższe', (a, b) => b.dur - a.dur], short: ['Najkrótsze', (a, b) => a.dur - b.dur], big: ['Największe pliki', (a, b) => b.size - a.size], added: ['Ostatnio dodane', (a, b) => b.added - a.added], name: ['Nazwa', (a, b) => a.name.localeCompare(b.name, 'pl', { numeric: true })] };
const marked = (r, a) => sum(r.marks.filter(m => m.a === a), m => (m.e ?? m.s) - m.s);
const card = r => `<button class="card" data-act="rec" data-id="${r.id}"${sel ? ` aria-pressed="${sel.has(r.id)}"` : ''}><span class="pic">${r.kind === 'audio' ? REEL : img(r.id)}${r.kind === 'photo' ? '' : `<em>${clock(r.dur)}</em>`}${r.fav ? `<u>${ico('heart')}</u>` : ''}${r.gone ? '<s>sam wpis</s>' : ''}</span><b>${h(names(r) || 'Bez osoby')}</b><small>${h(actsOf(r).map(a => act(a)?.name).filter(Boolean).join(', ') || r.name)}</small></button>`;
function found() {
  const q = low(filt.q).trim();
  let L = db.recs.filter(r => (!filt.p || (filt.p === '-' ? loose(r) : r.people.includes(filt.p))) && filt.a.every(a => actsOf(r).includes(a)) && (!filt.kind || r.kind === filt.kind) && (!filt.fav || r.fav) && (!q || low([r.name, r.note, names(r), ...actsOf(r).map(a => act(a)?.name)].join(' ')).includes(q))).sort(SORTS[sort][1]);
  // Przy jednej wybranej czynności najpierw nagrania, na których trwa najdłużej
  if (filt.a.length === 1 && sort === 'long') L.sort((a, b) => marked(b, filt.a[0]) - marked(a, filt.a[0]) || b.dur - a.dur);
  return L;
}
function groups(L) {
  if (group === 'p') return [...others().sort(byName).map(p => [p.name, L.filter(r => r.people.includes(p.id))]), ['Bez osoby', L.filter(loose)]];
  if (group === 'a') return [...[...db.acts].sort(byName).map(a => [a.name, L.filter(r => actsOf(r).includes(a.id))]), ['Bez czynności', L.filter(r => !actsOf(r).length)]];
  if (group === 'm') { const M = new Map(); for (const r of L) { const k = new Date(r.date).toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' }); M.set(k, [...M.get(k) || [], r]); } return [...M]; }
  return [['', L]];
}
const opts = (O, v) => O.map(([k, n]) => `<option value="${h(k)}"${k === v ? ' selected' : ''}>${h(n)}</option>`).join('');
function list() {
  top('Zbiór', `${selBtn()}<button class="ib${filt.fav ? ' on' : ''}" data-act="fav-only" aria-pressed="${filt.fav}" aria-label="Tylko ulubione">${ico('heart')}</button>`);
  view.innerHTML = `<input id="q" type="search" placeholder="Szukaj" aria-label="Szukaj" value="${h(filt.q)}"><div class="sel"><label>Osoba<select id="f-p">${opts([['', 'Wszystkie'], ...others().sort(byName).map(p => [p.id, p.name]), ['-', 'Bez osoby']], filt.p)}</select></label><label>Kolejność<select id="f-s">${opts(Object.entries(SORTS).map(([k, v]) => [k, v[0]]), sort)}</select></label><label>Podział<select id="f-g">${opts([['', 'Brak'], ['a', 'Czynności'], ['p', 'Osoby'], ['m', 'Miesiące']], group)}</select></label></div>
  <div class="seg kinds">${[['', 'Wszystko'], ['video', 'Filmy'], ['photo', 'Zdjęcia'], ['audio', 'Dźwięk']].map(([k, n]) => `<button data-act="kind" data-v="${k}" aria-pressed="${filt.kind === k}">${n}</button>`).join('')}</div>
  ${db.acts.length ? `<div class="chips scroll">${[...db.acts].sort(byName).map(a => `<button data-act="f-a" data-id="${a.id}" aria-pressed="${filt.a.includes(a.id)}" style="--c:${a.color}">${h(a.name)}</button>`).join('')}</div>` : ''}<div id="found"></div>`;
  listBody();
}
function listBody() {
  const L = found(), G = groups(L).filter(g => g[1].length); let left = more;
  $('#found').innerHTML = `<p class="soft">${many(L)}${sum(L, r => r.dur) ? ', razem ' + long(sum(L, r => r.dur)) : ''}</p>` + G.map(([n, R]) => { const S = R.slice(0, Math.max(0, left)); left -= S.length; return S.length ? `${n ? `<h2>${h(n)} <small>${many(R)}</small></h2>` : ''}<div class="grid">${S.map(card).join('')}</div>` : ''; }).join('') + (left < 0 || sum(G, g => g[1].length) > more ? `<button class="btn" data-act="more">Pokaż więcej</button>` : '') + selBar() + (db.recs.length ? L.length ? '' : `<button class="btn" data-act="clear">Wyczyść filtry</button>` : `<button class="btn main" data-act="add">Dodaj pliki</button>`);
  hydrate($('#found'));
}
function bars(R, f) { const m = Math.max(1, ...R.map(r => r.v)); return `<div class="bars">${R.map(r => `<${r.id ? `button data-act="${r.act}" data-id="${r.id}"` : 'div'} class="bar"><span><b>${h(r.n)}</b><em>${f(r.v)}</em></span><i style="width:${Math.max(r.v ? 1 : 0, 100 * r.v / m)}%;background:${r.c}"></i><small>${r.t}</small></${r.id ? 'button' : 'div'}>`).join('')}</div>`; }
const actRows = L => db.acts.map(a => { const R = L.filter(r => actsOf(r).includes(a.id)), t = sum(R, r => marked(r, a.id)); return { n: a.name, v: R.length, c: a.color, id: a.id, act: 'act', t: t ? 'zaznaczone ' + long(t) : 'bez zaznaczonych momentów' }; }).filter(r => r.v).sort((a, b) => b.v - a.v);
function months(L) {
  const now = new Date(), M = Array.from({ length: 12 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1), e = +new Date(d.getFullYear(), d.getMonth() + 1, 1); return { n: d.toLocaleDateString('pl-PL', { month: 'short' }), c: L.filter(r => r.date >= +d && r.date < e).length }; }), m = Math.max(1, ...M.map(x => x.c));
  return `<div class="months">${M.map(x => `<div><em>${x.c || ''}</em><i style="height:${x.c ? Math.max(4, 90 * x.c / m) : 2}px"></i><small>${x.n}</small></div>`).join('')}</div>`;
}
function stats() {
  top('Statystyki'); const L = db.recs, d = sum(L, r => r.dur);
  if (!L.length) { view.innerHTML = `<div class="empty">${REEL}<h2>Jeszcze nie ma czego liczyć</h2><button class="btn main" data-act="add">Dodaj pliki</button></div>`; return; }
  const row = p => { const R = recsOf(p.id), t = sum(R, r => r.dur); return { n: p.name, id: p.id, act: 'person', c: p.color, count: R.length, dur: t, v: statBy === 'dur' ? t : statBy === 'avg' ? avg(R) : R.length, t: `${many(R)}, ${t ? `średnio ${long(avg(R))}, najdłuższe ${long(Math.max(0, ...R.map(r => r.dur)))}` : 'bez filmów'}` }; };
  view.innerHTML = `<div class="total"><strong>${long(d)}</strong><span>${many(L)}, ${pl(others().length, 'osoba', 'osoby', 'osób')}, ${size(sum(L, r => r.gone ? 0 : r.size))} w telefonie</span></div>
  <h2>Osoby</h2><div class="seg">${[['dur', 'Łączny czas'], ['count', 'Liczba'], ['avg', 'Średnia']].map(([k, n]) => `<button data-act="stat" data-v="${k}" aria-pressed="${statBy === k}">${n}</button>`).join('')}</div>${others().length ? bars(others().map(row).sort((a, b) => b.v - a.v), statBy === 'count' ? x => x : long) : '<p class="soft">Przypisz nagrania do osób, a pojawią się tu ich wyniki.</p>'}
  <h2>Czynności</h2>${actRows(L).length ? bars(actRows(L), x => x) : '<p class="soft">Oznacz czynności na nagraniach, żeby zobaczyć, czego jest najwięcej.</p>'}
  <h2>Ostatnie 12 miesięcy</h2>${months(L)}`;
}
const KINDS = [['', 'Wszystko'], ['video', 'Filmy'], ['photo', 'Zdjęcia'], ['audio', 'Dźwięk']];
let pk = '', sel = null;
const selBtn = () => `<button class="txt" data-act="select" aria-pressed="${!!sel}">${sel ? 'Anuluj' : 'Zaznacz'}</button>`;
const selBar = () => sel && route?.v === 'inbox' ? `<div class="selbar in"><b>Zaznaczone: ${sel.size}</b>${[['main', 'in-names', 'Po nazwie'], ['main', 'in-faces', 'Po twarzy'], ['', 'sel-person', 'Ręcznie']].map(([c, a, n]) => `<button class="btn ${c}" data-act="${a}"${sel.size ? '' : ' disabled'}>${n}</button>`).join('')}<button class="btn red" data-act="sel-del"${sel.size ? '' : ' disabled'} aria-label="Usuń zaznaczone">${ico('bin')}</button></div>` : sel ? `<div class="selbar"><b>${sel.size}</b><button class="btn main" data-act="sel-person"${sel.size ? '' : ' disabled'}>Do osoby</button><button class="btn line" data-act="sel-scan"${sel.size ? '' : ' disabled'}>Skanuj</button><button class="btn red" data-act="sel-del"${sel.size ? '' : ' disabled'} aria-label="Usuń zaznaczone">${ico('bin')}</button></div>` : '';
function personView() {
  const p = person(route.id); if (!p) return back(); const all = byDate(recsOf(p.id)), has = KINDS.filter(([k]) => !k || all.some(r => r.kind === k)); if (!has.some(k => k[0] === pk)) pk = ''; const L = all.filter(r => !pk || r.kind === pk), vid = all.filter(r => r.dur);
  top(p.name, `${all.length ? selBtn() : ''}<button class="ib" data-act="edit-person" aria-label="Zmień dane osoby">${ico('gear')}</button>`);
  view.innerHTML = `<div class="head" style="--c:${p.color}"><span class="av">${face(p)}</span><div><b>${total(all)}</b></div></div>
  <div class="two acts2">${db.people.length > 1 ? '<button class="btn main" data-act="join-person">Dodaj do osoby</button>' : ''}<button class="btn" data-act="name-person">${p.tmp ? 'Nadaj imię' : 'Zmień imię'}</button></div>
  <div class="chips">${catChips([p], 'cat-one')}<button data-act="cat-new">${ico('plus')} Kategoria</button></div>
  ${has.length > 2 ? `<div class="seg">${has.map(([k, n]) => `<button data-act="pkind" data-v="${k}" aria-pressed="${pk === k}">${n}</button>`).join('')}</div>` : ''}
  ${L.length ? `<div class="gal">${L.slice(0, more).map(r => `<button class="card" data-act="rec" data-id="${r.id}" aria-label="${h(r.name)}"${sel ? ` aria-pressed="${sel.has(r.id)}"` : ''}>${mini(r)}</button>`).join('')}</div>` : '<p class="soft">Nie ma jeszcze plików z tą osobą.</p>'}${L.length > more ? '<button class="btn" data-act="more">Pokaż więcej</button>' : ''}
  ${vid.length ? `<details class="st"><summary>Statystyki</summary><dl class="facts"><div><dt>Średnio</dt><dd>${long(avg(all))}</dd></div><div><dt>Najdłuższe</dt><dd>${long(Math.max(...all.map(r => r.dur)))}</dd></div><div><dt>Miejsce</dt><dd>${size(sum(all, r => r.gone ? 0 : r.size))}</dd></div></dl>${actRows(all).length ? bars(actRows(all), x => x) : ''}</details>` : ''}
  <button class="btn" data-act="add" data-to="${p.id}">Dodaj pliki tej osoby</button>${selBar()}`;
}
function inboxView() {
  const L = inbox().sort((a, b) => b.added - a.added), W = guessed().filter(r => L.includes(r)), all = sel && L.length > 0 && L.every(r => sel.has(r.id)); if (sel) sel = new Set([...sel].filter(i => L.some(r => r.id === i)));
  top('Nieskategoryzowane', sel ? selBtn() : '');
  view.innerHTML = L.length ? `${W.length ? `<button class="ask" data-act="names">${ico('who')}<span><b>Wybierz nazwy profili</b>Niepewne: ${many(W)}</span></button>` : ''}
  ${sel ? `<p class="soft">Zaznacz pliki i wybierz sposób. <b>Po nazwie</b> łączy pliki z tą samą nazwą profilu na ekranie, <b>Po twarzy</b> pliki z tą samą osobą. <b>Ręcznie</b> przypiszesz je do profilu albo założysz nowy ze zdjęciem.</p><button class="btn" data-act="sel-all">${all ? 'Odznacz wszystkie' : `Zaznacz wszystkie (${L.length})`}</button>` : `<p class="soft">${total(L)}. Zaznacz pliki, a potem zeskanuj je albo przypisz ręcznie do profilu.</p><button class="btn main" data-act="select">Zaznacz i przypisz</button>`}
  <div class="gal">${L.slice(0, more).map(r => `<button class="card" data-act="rec" data-id="${r.id}" aria-label="${h(r.name)}"${sel ? ` aria-pressed="${sel.has(r.id)}"` : ''}>${mini(r)}</button>`).join('')}</div>${L.length > more ? '<button class="btn" data-act="more">Pokaż więcej</button>' : ''}${selBar()}`
    : `<div class="empty">${ico('shelf')}<h2>Folder jest pusty</h2><p>Nowe pliki pojawią się tutaj po wgraniu.</p><button class="btn main" data-act="add">Dodaj pliki</button></div>`;
}
function sortView() {
  top('Kto to jest?'); const G = faceGroups(), many1 = db.people.length > 6;
  // Najpierw najbardziej podobne osoby, potem te z największą liczbą plików
  const near = ({ r, f }) => { const no = p => f.not?.includes(p.id) || r.no.includes(p.id) || r.faces.some(x => x.p === p.id), S = rank(f, db.people).map(x => x.p); return [...S, ...db.people.filter(p => !S.includes(p)).sort((a, b) => recsOf(b.id).length - recsOf(a.id).length)].filter(p => !no(p)).slice(0, many1 ? 5 : 6); };
  view.innerHTML = G.length ? `<p class="soft">Jedna karta to jedna osoba ze wszystkich plików. Dotknij twarzy, żeby zobaczyć te pliki. Wybierz profil albo wpisz, kto to jest. Następne skany dopiszą tę osobę same.</p>` + G.slice(0, 40).map(({ L }) => { const { r, f } = L[0], id = `data-id="${r.id}" data-f="${f.pic}"`; return `<div class="face pickwho"><button class="peek" data-act="face-all" ${id} aria-label="Pokaż pliki z tą twarzą: ${L.length}">${img(f.pic)}${L.length > 1 ? `<em>${L.length}</em>` : ''}</button><div><b>${many(L.map(x => x.r))}</b><small>${L.length > 1 ? 'ta sama twarz' : h(r.name)}</small><button class="txt" data-act="skip-face" ${id}>Pomiń</button></div>
    ${db.people.length ? `<div class="chips">${near(L[0]).map(p => `<button data-act="face-is" ${id} data-p="${p.id}" style="--c:${p.color}">${p.pic ? img(p.pic) : ''}${h(p.name)}</button>`).join('')}${many1 ? `<button data-act="name-face" ${id}>Wszystkie profile</button>` : ''}</div>` : ''}
    <form data-face="${f.pic}" data-id="${r.id}"><input name="n" placeholder="Nowy profil: imię lub nazwa" aria-label="Nowy profil: imię lub nazwa" autocomplete="off" required maxlength="40"><button class="btn main">Dodaj</button></form></div>`; }).join('') + (G.length > 40 ? `<p class="soft">Jeszcze ${G.length - 40}. Pokażą się po podpisaniu tych.</p>` : '') : `<div class="empty">${ico('face')}<h2>Wszystko podpisane</h2></div>`;
}

/* ---------- jedno nagranie ---------- */
async function player(r, box) {
  if (r.gone) { box.innerHTML = `<div class="gone">${r.kind === 'audio' ? REEL : img(r.id)}<p>Został sam wpis. Dodaj ten sam plik jeszcze raz, a apka go podepnie do wpisu.</p></div>`; hydrate(box); return; }
  if (r.kind === 'photo') try {
    const u = URL.createObjectURL(await readFile(r)), i = route.ids?.indexOf(r.id) ?? -1; if (!box.isConnected) return URL.revokeObjectURL(u);
    box.innerHTML = `<div class="photo"><img src="${u}" alt="">${i > 0 ? `<button class="ib" data-act="step" data-v="-1" aria-label="Poprzednie">${ico('back')}</button>` : ''}${i >= 0 && i < route.ids.length - 1 ? `<button class="ib nx" data-act="step" data-v="1" aria-label="Następne">${ico('back')}</button>` : ''}</div>`; $('img', box).onload = () => URL.revokeObjectURL(u); return;
  } catch { box.innerHTML = '<p class="soft">Nie ma już tego pliku w pamięci apki. Dodaj go ponownie, a wpis wróci do życia.</p>'; r.gone = true; save(); return; }
  const v = document.createElement(r.kind); v.controls = true; v.playsInline = true; v.preload = 'metadata'; box.replaceChildren(v); media = v;
  try { const f = await readFile(r); if (media !== v) return; v.src = URL.createObjectURL(f); v.onerror = () => { if (media === v) box.insertAdjacentHTML('beforeend', '<p class="soft">Telefon nie odtworzy tego pliku. Spróbuj zmienić format na MP4.</p>'); }; }
  catch (e) { console.warn(e); box.innerHTML = '<p class="soft">Nie ma już tego pliku w pamięci apki. Dodaj go ponownie, a wpis wróci do życia.</p>'; r.gone = true; save(); }
}
function recView() {
  const r = rec(route.id); if (!r) return back();
  top(names(r) || 'Bez osoby', `<button class="ib${r.fav ? ' on' : ''}" data-act="fav" aria-pressed="${r.fav}" aria-label="Ulubione">${ico('heart')}</button>`);
  view.innerHTML = `<div id="play"></div><div id="line"></div><div id="parts"></div>`; player(r, $('#play')).then(() => { if (route?.at && media) { const t = route.at; media.addEventListener('loadedmetadata', () => { media.currentTime = t; }, { once: true }); } });
  recParts();
}
function recParts() {
  const r = rec(route?.id); if (!r || !$('#parts')) return; const still = r.gone || r.kind === 'photo', moment = markMode && !still;
  $('#top h1').textContent = names(r) || 'Bez osoby';
  const M = [...r.marks].sort((a, b) => a.s - b.s), open = r.marks.filter(m => m.e == null).map(m => m.a), U = unknown(r), a0 = actsOf(r);
  $('#line').innerHTML = M.length ? `<div class="line">${M.map(m => `<button data-act="jump" data-t="${m.s}" aria-label="${h(act(m.a)?.name)} ${clock(m.s)}" style="left:${100 * m.s / r.dur}%;width:${Math.max(1.5, 100 * ((m.e ?? m.s) - m.s) / r.dur)}%;background:${act(m.a)?.color}"></button>`).join('')}</div>` : '';
  $('#parts').innerHTML = `<section><h2>Osoby</h2><div class="chips">${r.people.map(person).filter(Boolean).map(p => `<button data-act="off-person" data-id="${p.id}" aria-pressed="true" style="--c:${p.color}">${h(p.name)}${r.auto?.includes(p.id) ? ' <small>auto</small>' : ''} ${ico('x')}</button>`).join('')}<button data-act="who">${ico('plus')} Osoba</button></div>
  ${U.length ? `<div class="faces">${U.map(f => `<button data-act="name-face" data-id="${r.id}" data-f="${f.pic}">${img(f.pic)}<span>Kto to?</span></button>`).join('')}</div>` : ''}</section>
  <section><h2>Czynności</h2>${still ? '' : `<div class="seg"><button data-act="mode" data-v="" aria-pressed="${!markMode}">Całe nagranie</button><button data-act="mode" data-v="1" aria-pressed="${markMode}">Moment</button></div>${markMode ? '<p class="soft">Dotknij czynności, gdy się zaczyna, i drugi raz, gdy się kończy.</p>' : ''}`}
  <div class="chips">${[...db.acts].sort(byName).map(a => `<button data-act="act-tap" data-id="${a.id}" aria-pressed="${moment ? open.includes(a.id) : a0.includes(a.id)}" class="${moment && open.includes(a.id) ? 'live' : ''}" style="--c:${a.color}">${h(a.name)}${moment && open.includes(a.id) ? ` <small>od ${clock(r.marks.find(m => m.a === a.id && m.e == null).s)}</small>` : ''}</button>`).join('')}<button data-act="acts">${ico('plus')} Lista</button></div>
  ${M.length ? `<ul class="marks">${M.map(m => `<li style="--c:${act(m.a)?.color}"><button data-act="jump" data-t="${m.s}">${ico('play')}<b>${h(act(m.a)?.name)}</b><span>${clock(m.s)}${m.e != null ? '–' + clock(m.e) : ', trwa'}</span></button><button class="ib" data-act="del-mark" data-id="${m.id}" aria-label="Usuń zaznaczenie">${ico('x')}</button></li>`).join('')}</ul>` : ''}</section>
  ${r.gone ? '' : `<section class="tools">${r.kind === 'photo' ? '' : `<button class="btn" data-act="cut">${ico('cut')}Potnij</button>`}${r.kind === 'video' ? `<button class="btn" data-act="crop">${ico('crop')}Przytnij kadr</button><button class="btn" data-act="chat">${ico('who')}Przytnij z czatu</button><button class="btn" data-act="shots">${ico('grid')}Wyciągnij zdjęcia</button>` : ''}<button class="btn" data-act="format">${ico('swap')}Zmień format</button><button class="btn" data-act="share">${ico('out')}Udostępnij</button>${r.kind !== 'audio' ? `<button class="btn" data-act="faces">${ico('face')}Szukaj twarzy</button><button class="btn" data-act="find-name">${ico('zoom')}Szukaj nazwy</button>` : ''}</section>`}
  <section><h2>Opis</h2><label>Nazwa<input id="r-name" value="${h(r.name)}"></label><label>Data<input id="r-date" type="date" value="${iso(r.date)}"></label><label>Notatka<textarea id="r-note" rows="2">${h(r.note)}</textarea></label><p class="soft">${r.kind === 'photo' ? 'Zdjęcie' : clock(r.dur)}, ${size(r.size)}, ${r.ext.toUpperCase()}${r.h ? `, ${r.w}×${r.h}` : ''}${r.vc ? `, ${({ avc: 'H.264', hevc: 'HEVC' })[r.vc] || r.vc.toUpperCase()}` : ''}</p></section>
  ${r.gone ? '' : '<button class="btn" data-act="release">Usuń plik, zostaw wpis</button>'}<button class="btn red" data-act="del-rec">${ico('bin')}${r.kind === 'photo' ? 'Usuń zdjęcie' : 'Usuń nagranie'}</button>`;
  hydrate($('#parts'));
}

/* ---------- cięcie ---------- */
function cutView() {
  const r = rec(route.id); if (!r) return back(); top('Potnij'); cut ||= { segs: [{ s: 0, e: r.dur, on: true }], level: 1, min: 10, exact: false, drop: false };
  view.innerHTML = `<div id="play"></div><div id="strip"></div><div id="segs"></div>`; player(r, $('#play')).then(() => media?.addEventListener('timeupdate', head)); cutParts();
}
function head() { const e = $('#strip u'), r = rec(route?.id); if (e && r && media) e.style.left = 100 * media.currentTime / r.dur + '%'; }
function cutParts() {
  const r = rec(route.id), S = cut.segs, n = S.filter(s => s.on).length;
  $('#strip').innerHTML = `<div class="strip" data-act="seek">${S.map((s, i) => `<i class="${s.on ? '' : 'off'}" style="left:${100 * s.s / r.dur}%;width:${100 * (s.e - s.s) / r.dur}%;--c:${COLORS[i % COLORS.length]}">${S.length < 16 ? i + 1 : ''}</i>`).join('')}<u></u></div><div class="two"><button class="btn" data-act="split-here">${ico('cut')}Utnij tutaj</button>${r.kind === 'video' ? `<button class="btn main" data-act="find-parts">Znajdź nagrania</button>` : ''}</div>${r.marks.length ? '<button class="btn" data-act="by-marks">Potnij według zaznaczonych czynności</button>' : ''}`;
  $('#segs').innerHTML = `${r.kind === 'video' ? `<details${cut.more ? ' open' : ''}><summary>Jak dzielić</summary><label>Czułość<select id="c-level">${opts([['0', 'Tylko wyraźne zmiany'], ['1', 'Zwykła'], ['2', 'Wysoka, więcej części']], String(cut.level))}</select></label><label>Najkrótsza część<select id="c-min">${opts([['3', '3 sekundy'], ['10', '10 sekund'], ['30', '30 sekund'], ['60', 'minuta'], ['180', '3 minuty']], String(cut.min))}</select></label></details>` : ''}
  <ol class="segs">${S.map((s, i) => `<li class="${s.on ? '' : 'off'}" style="--c:${COLORS[i % COLORS.length]}"><button class="go" data-act="play-seg" data-i="${i}"><i>${i + 1}</i><b>${clock(s.s)}–${clock(s.e)}</b><span>${long(s.e - s.s)}</span></button>${i + 1 < S.length ? `<button class="txt" data-act="join" data-i="${i}">Połącz z ${i + 2}</button>` : ''}<button class="txt" data-act="seg-on" data-i="${i}" aria-pressed="${s.on}">${s.on ? 'Pomiń' : 'Weź'}</button></li>`).join('')}</ol>
  <label class="check"><input type="checkbox" id="c-exact"${cut.exact ? ' checked' : ''}><span>Tnij co do klatki<small>Trwa dłużej, bo obraz jest zapisywany od nowa. Bez tego jakość zostaje, a początek może przesunąć się o sekundę lub dwie.</small></span></label>
  <label class="check"><input type="checkbox" id="c-drop"${cut.drop ? ' checked' : ''}><span>Po cięciu usuń długie nagranie</span></label>
  <button class="btn main" data-act="do-cut"${n && !(S.length === 1 && S[0].s < .1 && r.dur - S[0].e < .1) ? '' : ' disabled'}>Zapisz części (${n})</button>`;
  head();
}
/* ---------- fragmenty z osobą z wideoczatu ---------- */
// Wyniki czekają w pamięci, więc w trakcie szukania można wyjść z ekranu. cut wskazuje na nie, żeby zapis był wspólny z cięciem
const chats = new Map(), CHAT = 15;
function chatView() {
  const r = rec(route.id); if (!r) return back(); top('Przytnij z czatu'); cut = chats.get(r.id) || null;
  view.innerHTML = '<div id="play"></div><div id="chat"></div>'; player(r, $('#play')); chatList();
}
const chatSegs = S => S.L.flatMap(x => x.on ? x.segs.filter(s => s.on).map(s => ({ ...s, p: person(x.p) ? x.p : null })) : []);
function chatList() {
  const e = $('#chat'), S = chats.get(route?.id); if (!e || !S) return; const n = chatSegs(S).length;
  e.innerHTML = S.busy ? '<p class="soft">Szukam osób na nagraniu. Przy długim filmie to potrwa. Możesz stąd wyjść, wyniki poczekają, ale zostaw apkę otwartą.</p>' : `${S.L.length ? `<h2>Kogo wyciąć?</h2><p class="soft">${S.all ? 'Także osoby widoczne krócej.' : `Osoby widoczne dłużej niż ${CHAT} sekund.`} Dotknij tej, którą chcesz mieć w osobnych nagraniach.</p>
  ${S.L.map((x, i) => `<button class="prow" data-act="chat-who" data-i="${i}" aria-pressed="${!!x.on}" style="--c:${person(x.p)?.color || '#6d7196'}"><span class="av"><img src="${x.pic}" alt=""></span><span class="nm"><b>${h(person(x.p)?.name || 'Nieznana osoba ' + (i + 1))}</b><small>${person(x.p)?.me ? 'To ja, ' : ''}${pl(x.segs.length, 'fragment', 'fragmenty', 'fragmentów')}, ${long(sum(x.segs, s => s.e - s.s))}</small></span></button>${x.on ? `<ol class="segs chat">${x.segs.map((s, j) => `<li class="${s.on ? '' : 'off'}" style="--c:${COLORS[i % COLORS.length]}"><button class="go" data-act="jump" data-t="${s.s}">${ico('play')}<b>${clock(s.s)}–${clock(s.e)}</b><span>${long(s.e - s.s)}</span></button><button class="txt" data-act="chat-seg" data-i="${i}" data-j="${j}" aria-pressed="${s.on}">${s.on ? 'Pomiń' : 'Weź'}</button></li>`).join('')}</ol>` : ''}`).join('')}
  <label class="check"><input type="checkbox" id="c-exact"${S.exact ? ' checked' : ''}><span>Tnij co do klatki<small>Trwa dłużej, ale na początku nie zostanie kawałek z kimś innym.</small></span></label>
  <label class="check"><input type="checkbox" id="c-drop"${S.drop ? ' checked' : ''}><span>Po zapisaniu usuń długie nagranie</span></label>` : S.done ? `<p class="soft">Nikogo nie widać tu dłużej niż ${CHAT} sekund.</p>` : ''}
  ${S.short?.length ? `<button class="btn${S.L.length ? '' : ' main'}" data-act="chat-short">Pokaż widocznych krócej (${S.short.length})</button>` : ''}<button class="btn" data-act="chat-find">Szukaj jeszcze raz</button>${S.L.length ? `<div class="selbar"><button class="btn main" data-act="chat-save"${n ? '' : ' disabled'}>${n ? `Wytnij ${pl(n, 'fragment', 'fragmenty', 'fragmentów')}` : 'Wybierz osobę'}</button></div>` : ''}`;
}
async function chatFind(r) {
  const S = { L: [], busy: true, exact: true, drop: false }; if (chats.get(r.id)?.busy) return; chats.set(r.id, S); if (route?.v === 'chat' && route.id === r.id) cut = S; chatList();
  const R = await job('Szukam osób z czatu: ' + r.name, async (p, sig) => chatPeople(await readFile(r), r.dur, CHAT, d => sure(rank({ d }, db.people))?.p.id, p, sig), { again: false });
  S.busy = false; if (chats.get(r.id) !== S) return;
  if (R) { S.done = true; const ready = L => L.map(({ canvas, ...x }) => ({ ...x, pic: canvas.toDataURL('image/jpeg', .85) })); S.short = ready(R.short); S.L = ready(R.L); const one = S.L.find(x => !person(x.p)?.me); if (one) one.on = true; }
  chatList(); if (!R || !rec(r.id)) return; if (route?.v === 'chat' && route.id === r.id) return $('#chat').scrollIntoView();
  const text = S.L.length ? `Znalezione osoby: ${S.L.length}.` : `Nikogo nie widać dłużej niż ${CHAT} sekund.${S.short?.length ? ` Krócej: ${S.short.length}, do pokazania pod przyciskiem Przytnij z czatu.` : ''}`; if (!S.L.length || sheet.open || !lock.hidden || ['cut', 'crop', 'shots', 'chat'].includes(route?.v)) return toast(text + (S.L.length ? ' Wybór czeka w nagraniu, pod przyciskiem Przytnij z czatu.' : ''));
  openSheet('Szukanie skończone', `<p>${text} ${h(r.name)}</p><button class="btn main" data-act="chat-open" data-id="${r.id}">Wybierz, kogo wyciąć</button><button class="btn" data-act="close">Później</button>`);
}
/* ---------- przycinanie kadru ---------- */
// Ramka w pikselach nagrania: x, y, w, h. W i H to cały kadr, ratio to zablokowane proporcje
let frame = null;
const RATIOS = [['', 'Dowolny'], ['1', '1:1'], [String(9 / 16), '9:16'], [String(16 / 9), '16:9'], [String(4 / 5), '4:5'], [String(4 / 3), '4:3']];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function cropView() {
  const r = rec(route.id); if (!r || !frame) return back(); top('Przytnij kadr');
  view.innerHTML = `<div id="play" class="cropping"></div><div id="strip"><div class="strip" data-act="seek"><i style="left:0;width:100%;--c:var(--box2)"></i><u></u></div></div><button class="btn" data-act="crop-play">${ico('play')}<span>Odtwórz</span></button>
  <h2>Proporcje</h2><div class="chips" id="ratios">${RATIOS.map(([k, n]) => `<button data-act="crop-ratio" data-v="${k}" aria-pressed="${frame.ratio === +k}" style="--c:#f4f1ea">${n}</button>`).join('')}</div>
  <p class="soft" id="crop-size"></p>
  <label class="check"><input type="checkbox" id="k-rep"${frame.rep ? ' checked' : ''}><span>Zastąp obecny plik<small>W apce nie da się tego cofnąć. Bez tego powstanie drugi wpis, a całe nagranie zostanie.</small></span></label>
  <label class="check"><input type="checkbox" id="k-hard"${frame.hard ? ' checked' : ''}><span>Usuń na stałe obraz spoza ramki<small>Trwa dłużej. Zaznacz, jeśli chcesz komuś wysłać film. Bez tego reszta obrazu może zostać ukryta w pliku i pokazać się w innym odtwarzaczu.</small></span></label>
  <div class="selbar"><button class="btn main" data-act="do-crop">${ico('crop')}Przytnij cały film</button></div>`;
  player(r, $('#play')); const v = media; if (!v) return;
  const s = document.createElement('div'), t = frame.t; s.id = 'crop'; s.style.setProperty('--ar', frame.W / frame.H);
  v.controls = false; v.loop = true; v.preload = 'auto'; v.replaceWith(s); s.append(v);
  s.insertAdjacentHTML('beforeend', `<div class="shade"><i></i></div><div class="frame" data-k="m" tabindex="0" role="group" aria-label="Ramka kadru. Strzałki przesuwają">${[['nw', 'Lewy górny róg'], ['n', 'Górna krawędź'], ['ne', 'Prawy górny róg'], ['e', 'Prawa krawędź'], ['se', 'Prawy dolny róg'], ['s', 'Dolna krawędź'], ['sw', 'Lewy dolny róg'], ['w', 'Lewa krawędź']].map(([k, n]) => `<button data-k="${k}" aria-label="${n}"></button>`).join('')}</div>`);
  // Bez przewinięcia iPhone pokazuje czarny obraz zamiast klatki
  v.addEventListener('loadedmetadata', () => { v.currentTime = Math.max(.01, t); }, { once: true }); picUrl(r.id).then(u => { if (u) v.poster = u; }).catch(() => {});
  v.addEventListener('timeupdate', head); for (const e of ['play', 'pause']) v.addEventListener(e, () => { const b = $('[data-act=crop-play]'); if (b && media === v) b.innerHTML = `${ico(v.paused ? 'play' : 'pause')}<span>${v.paused ? 'Odtwórz' : 'Zatrzymaj'}</span>`; });
  cropDraw();
}
function cropDraw() {
  const s = $('#crop'), f = frame; if (!s) return;
  for (const [k, v] of [['x', f.x / f.W], ['y', f.y / f.H], ['w', f.w / f.W], ['h', f.h / f.H]]) s.style.setProperty('--' + k, 100 * v + '%');
  s.classList.toggle('locked', !!f.ratio); const all = f.w > f.W - 2 && f.h > f.H - 2;
  $('#crop-size').textContent = all ? 'Ramka obejmuje cały kadr. Przesuń jej róg albo krawędź.' : `Zostanie ${2 * Math.round(f.w / 2 - .01)}×${2 * Math.round(f.h / 2 - .01)} z ${f.W}×${f.H}. Przeciągnij róg, żeby zmienić rozmiar, albo środek, żeby przesunąć.`; $('[data-act=do-crop]').disabled = all;
}
// Nowa ramka po przesunięciu uchwytu k o dx, dy. Przeciwny róg stoi w miejscu
function cropMove(b, k, dx, dy, min) {
  const { W, H, ratio } = frame; if (k === 'm') return { ...b, x: clamp(b.x + dx, 0, W - b.w), y: clamp(b.y + dy, 0, H - b.h) };
  let l = b.x, t = b.y, r = b.x + b.w, q = b.y + b.h; const west = k.includes('w'), north = k.includes('n'); min = Math.min(min, b.w, b.h);
  if (west) l = clamp(l + dx, 0, r - min); if (k.includes('e')) r = clamp(r + dx, l + min, W); if (north) t = clamp(t + dy, 0, q - min); if (k.includes('s')) q = clamp(q + dy, t + min, H);
  if (ratio) { const w = Math.min(Math.max(r - l, (q - t) * ratio), west ? r : W - l, (north ? q : H - t) * ratio), g = w / ratio; if (west) l = r - w; else r = l + w; if (north) t = q - g; else q = t + g; }
  return { x: l, y: t, w: r - l, h: q - t };
}
// Najmniejsza ramka, którą da się jeszcze złapać palcem i którą przyjmie koder
const cropMin = s => Math.max(128, 48 * frame.W / s.clientWidth);
document.addEventListener('pointerdown', e => {
  const g = e.target.closest?.('#crop [data-k]'); if (!g || e.button || frame.drag) return; e.preventDefault(); g.focus({ preventScroll: true });
  const s = $('#crop'), f = frame, k = f.W / s.clientWidth, b = { x: f.x, y: f.y, w: f.w, h: f.h }, min = cropMin(s); f.drag = true; g.setPointerCapture(e.pointerId);
  const move = m => { if (m.pointerId !== e.pointerId || frame !== f) return; Object.assign(f, cropMove(b, g.dataset.k, (m.clientX - e.clientX) * k, (m.clientY - e.clientY) * k, min)); cropDraw(); };
  const end = m => { if (m.pointerId !== e.pointerId) return; f.drag = false; g.removeEventListener('pointermove', move); g.removeEventListener('lostpointercapture', end); };
  g.addEventListener('pointermove', move); g.addEventListener('lostpointercapture', end);
});
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('#crop [data-k]'), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!g || !d) return; e.preventDefault();
  const n = e.shiftKey ? 1 : Math.max(2, frame.W / 100); Object.assign(frame, cropMove(frame, g.dataset.k, d[0] * n, d[1] * n, cropMin($('#crop')))); cropDraw();
});
async function doCrop() {
  const r = rec(route.id), f = frame, rep = f.rep, o = { hard: f.hard, crop: [f.x / f.W, f.y / f.H, f.w / f.W, f.h / f.H] }; back(); toast('Przycinam kadr. Nie zamykaj apki.');
  const title = 'Przycinam kadr: ' + r.name, n = await job(title, async (p, sig) => {
    o.onWay = (w, log) => { if (busy) { busy.name = `${title} (${WAYS[w]})`; busy.detail = log; } };
    if (!rep) return make(r, o, { name: r.name + ', kadr', date: r.date, people: r.people, acts: r.acts, marks: r.marks.map(m => ({ ...m, id: uid() })), nofaces: true }, p, sig);
    const old = r.file; await make(r, o, { twin: r, name: r.name, nofaces: true }, p, sig); forget(r.id); await removeFile(old).catch(console.warn); return r;
  }, { first: true });
  if (n) { toast(rep ? 'Kadr przycięty.' : 'Gotowe. Przycięte nagranie jest w Zbiorze.'); if (rep && route?.v === 'rec' && route.id === r.id) render(); }
}
/* ---------- zdjęcia z nagrania ---------- */
// Wyniki czekają w pamięci do zapisania, więc w trakcie szukania można wyjść z ekranu
const stills = new Map();
const pic = s => URL.createObjectURL(s), ready = x => ({ ...x, on: true, whole: !x.box, fullUrl: pic(x.full), cutUrl: x.cut ? pic(x.cut) : null });
const forget = id => { chats.delete(id); for (const x of stills.get(id)?.L || []) { URL.revokeObjectURL(x.fullUrl); if (x.cutUrl) URL.revokeObjectURL(x.cutUrl); } stills.delete(id); };
const shown = x => x.whole ? x.fullUrl : x.cutUrl;
function shotsView() {
  const r = rec(route.id); if (!r) return back(); top('Wyciągnij zdjęcia');
  view.innerHTML = `<div id="play"></div><button class="btn" data-act="shot-here">${ico('plus')}Dodaj klatkę z tej chwili</button><div id="shots"></div>`; player(r, $('#play')); shotsList();
}
function shotsList() {
  const e = $('#shots'), r = rec(route?.id), S = stills.get(r?.id); if (!e || !r) return; const L = S?.L || [], n = L.filter(x => x.on).length, can = L.some(x => x.box);
  e.innerHTML = `${S?.busy ? '<p class="soft">Szukam chwil, w których ekran stoi na jednym zdjęciu. Możesz stąd wyjść, wyniki poczekają.</p>' : L.length ? '' : `<p class="soft">${S?.done ? 'Nie widzę tu zatrzymanych zdjęć. Ustaw film na zdjęciu i dodaj klatkę ręcznie.' : ''}</p>`}
  ${L.length ? `<h2>Zdjęcia: ${L.length}</h2><p class="soft">Dotknij, żeby pominąć. Lupa pokazuje całość.</p>
  ${can ? `<label class="check"><input type="checkbox" id="s-crop"${L.some(x => x.box && !x.whole) ? ' checked' : ''}><span>Przytnij do samego zdjęcia<small>Bez czarnych pasów, przycisków i paska przeglądarki.</small></span></label>` : ''}
  <div class="two"><button class="btn" data-act="shots-all" data-v="1">Zaznacz wszystkie</button><button class="btn" data-act="shots-all" data-v="">Odznacz wszystkie</button></div>
  <div class="gal pics">${L.map((x, i) => `<div><button class="th card" data-act="shot-on" data-i="${i}" aria-pressed="${x.on}" aria-label="Zdjęcie ${i + 1}, ${clock(x.t)}"><img src="${shown(x)}" alt=""><em>${clock(x.t)}</em></button><button class="ib" data-act="shot-see" data-i="${i}" aria-label="Powiększ zdjęcie ${i + 1}">${ico('zoom')}</button></div>`).join('')}</div>
  <label class="check"><input type="checkbox" id="s-drop"${S.drop ? ' checked' : ''}><span>Po zapisaniu usuń nagranie</span></label>` : ''}
  ${S?.busy ? '' : '<button class="btn" data-act="shots-find">Szukaj jeszcze raz</button>'}${L.length ? `<div class="selbar"><b>Wybrane: ${n}</b><button class="btn main" data-act="shots-save"${n ? '' : ' disabled'}>Zapisz zdjęcia</button></div>` : ''}`;
}
async function shotsFind(r) {
  const old = stills.get(r.id); if (old?.busy) return; const S = { L: (old?.L || []).filter(x => x.own), busy: true, drop: old?.drop }; for (const x of old?.L || []) if (!x.own) { URL.revokeObjectURL(x.fullUrl); if (x.cutUrl) URL.revokeObjectURL(x.cutUrl); } stills.set(r.id, S); shotsList();
  const L = await job('Szukam zdjęć: ' + r.name, async (p, sig) => findPhotos(await readFile(r), r.dur, p, sig), { again: false });
  S.busy = false; if (stills.get(r.id) !== S) return; if (L) { S.done = true; S.L = [...S.L, ...L.map(ready)].sort((a, b) => a.t - b.t); }
  if (route?.v === 'shots' && route.id === r.id) shotsList(); if (L) toast(L.length ? `Znalezione zdjęcia: ${L.length}.` : 'Nie znalazłem zatrzymanych zdjęć.');
}
async function shotsSave() {
  const r = rec(route.id), S = stills.get(r.id), L = S.L.filter(x => x.on).map(x => ({ t: x.t, box: x.whole ? null : x.box })), drop = S.drop, saved = new Map(); back(); toast(`Zapisuję ${pl(L.length, 'zdjęcie', 'zdjęcia', 'zdjęć')}. Nie zamykaj apki.`);
  const one = r.people.filter(person).length === 1 ? r.people : [];
  // Ponowienie po przerwaniu pomija to, co już jest zapisane
  const all = await job('Wyciągam zdjęcia: ' + r.name, async (p, sig) => {
    const left = L.filter(x => !saved.has(x)); if (left.length) for await (const { x, blob } of photosFrom(await readFile(r), left, sig)) {
      const n = L.indexOf(x) + 1, name = `${r.name}, zdjęcie ${n}`;
      saved.set(x, await add(new File([blob], name + '.jpg', { type: 'image/jpeg' }), { name, date: r.date + Math.round(x.t * 1000), hint: one, people: db.set.faces ? [] : one, acts: r.acts }, () => {}, sig)); p(saved.size / L.length);
    }
    if (saved.size < L.length) throw Object.assign(new Error(`zapisano ${saved.size} z ${L.length}`), { plain: true }); forget(r.id); return true;
  });
  const R = [...saved.values()]; if (all && drop && rec(r.id)) { await removeRec(r); if (route?.id === r.id) back(); }
  if (!all) { if (R.length) toast(`Zapisano ${R.length} z ${L.length}. Nagranie zostało.`); soft(); return; }
  if (R.some(x => waits.has(x.id))) { toast('Zdjęcia zapisane. Teraz rozpoznaję osoby.'); await Promise.all(R.map(x => waits.get(x.id))); soft(); return report(R); }
  toast(`Zapisano: ${pl(R.length, 'zdjęcie', 'zdjęcia', 'zdjęć')}.`); soft();
}
const okFmt = r => { const f = { m4v: 'mp4', aac: 'm4a', flac: 'm4a', ogg: 'm4a', opus: 'm4a', ts: 'mp4' }[r.ext] || r.ext; return FORMATS[f] ? f : r.kind === 'video' ? 'mp4' : 'm4a'; };
async function make(r, o, extra, p, sig) {
  let name = `${uid()}.${o.fmt || okFmt(r)}`; const fmt = o.fmt || okFmt(r), src = await readFile(r);
  let hid = r.hid && !o.exact && !o.codec && !o.height; // plik ma w sobie ukryty obraz spoza ramki
  try { if (r.kind === 'photo') await copyFile(name, await convertPhoto(src, fmt, o.height)); else { const w = await (o.crop ? cropVideo : convert)(src, name, { ...o, fmt, date: r.date }, x => p(x * .95), sig); if (o.crop) { hid = w.way === 'header'; name = w.name; } } const f = await readFile({ file: name, ext: fmt, date: r.date }, (extra.name || r.name) + '.' + fmt); return await add(f, { ...extra, hid }, p, sig, name); }
  catch (e) { await removeFile(name).catch(() => {}); throw e; }
}
async function doCut() {
  const r = rec(route.id), S = cut.segs.filter(s => s.on), { exact, drop } = cut; let ok = 0; back();
  toast(`Tnę na ${pl(S.length, 'część', 'części', 'części')}. Nie zamykaj apki.`);
  const R = await Promise.all(S.map((s, i) => job(`Wycinam ${i + 1} z ${S.length}: ${r.name}`, (p, sig) => {
    const marks = r.marks.filter(m => m.s < s.e && (m.e ?? m.s) > s.s).map(m => ({ id: uid(), a: m.a, s: Math.max(0, m.s - s.s), e: Math.min(s.e, m.e ?? m.s) - s.s }));
    // Każdą część rozpoznajemy osobno. Osoba z długiego nagrania to tylko podpowiedź na wypadek braku twarzy.
    const one = 'p' in s ? s.p ? [s.p] : [] : r.people.filter(x => !person(x)?.me).length === 1 ? r.people : [], see = r.kind === 'video' && db.set.faces;
    return make(r, { start: s.s, end: s.e, exact }, { name: `${r.name} ${i + 1}`, date: r.date + s.s * 1000, people: see && !s.p ? [] : one, hint: one, acts: r.acts, marks }, p, sig);
  })));
  ok = R.filter(Boolean).length;
  if (drop && ok === S.length) { await removeRec(r); if (route?.id === r.id) back(); }
  if (ok && R.some(x => x && waits.has(x.id))) { toast('Pocięte. Teraz rozpoznaję osoby na każdej części.'); await Promise.all(R.map(x => x && waits.get(x.id))); soft(); if (ok === S.length) return report(R); }
  toast(ok === S.length ? `Gotowe: ${pl(ok, 'nowe nagranie', 'nowe nagrania', 'nowych nagrań')}.` : `Zapisano ${ok} z ${S.length} części. Długie nagranie zostało.`); soft();
}

/* ---------- okna ---------- */
function openSheet(title, body, kind = '') { sheet.dataset.kind = kind; delete sheet.dataset.from; sheet.innerHTML = `<header><h2>${h(title)}</h2><button class="ib" data-act="close" aria-label="Zamknij">${ico('x')}</button></header><div class="body">${body}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; hydrate(sheet); }
const closeSheet = () => sheet.open && sheet.close();
let askOk = null;
function confirmSheet(title, text, yes, f) { askOk = f; openSheet(title, `<p>${h(text)}</p><button class="btn red" data-act="yes">${h(yes)}</button><button class="btn" data-act="close">Anuluj</button>`); }
let picking = null, addTo = null;
const peopleChips = (ok, a = 'pick-person') => `<div class="chips">${[...db.people].sort(byName).filter(ok).map(p => `<button data-act="${a}" data-id="${p.id}" style="--c:${p.color}">${p.pic ? img(p.pic) : ''}${h(p.name)}</button>`).join('')}</div>`;
const newPersonForm = p => `<form id="f-person"${p ? ` data-rename="${p.id}"` : ''}><label>${p ? 'Imię lub pseudonim' : 'Nowa osoba'}<input name="n" autocomplete="off" required maxlength="40"></label><button class="btn main">Zapisz</button></form>`;
// Nowy profil ze zdjęciem wybranym spośród zaznaczonych plików i znalezionych na nich twarzy
function profileForm(L) {
  const O = L.flatMap(r => r.kind === 'audio' ? [] : [...unknown(r).map(f => f.pic), r.id].map(k => ({ k, r }))).slice(0, 24);
  return `<form id="f-person"><label>Imię lub nazwa profilu<input name="n" autocomplete="off" required maxlength="40"></label>${O.length ? `<fieldset><legend>Zdjęcie profilu</legend><div class="pics">${O.map(({ k, r }, i) => `<label><input type="radio" name="pic" value="${k}" data-r="${r.id}"${i ? '' : ' checked'} aria-label="${h(r.name)}">${img(k)}</label>`).join('')}</div></fieldset>` : ''}<button class="btn main">Utwórz i przypisz</button></form>`;
}
// Zdjęcie profilu jest kopią, więc zostaje także po usunięciu pliku, z którego powstało
async function portrait(p, key, r) {
  const b = await get(key, 'pics').catch(() => null); if (b) { const k = 'a' + uid(); await putPic(k, new Blob([b.bytes], { type: b.type })); p.pic = k; await save(); soft(true); }
  // Twarz z tego pliku staje się wzorcem, żeby apka rozpoznawała tę osobę na następnych
  if (r && scannable(r) && db.set.faces && !r.seen && !r.faces.length && !queued('face' + r.id) && !waits.has(r.id)) { r.prof = p.id; waits.set(r.id, faceJob(r).then(() => waits.delete(r.id))); }
}
function whoSheet(r, f) {
  picking = { r, f }; openSheet(f ? 'Kto to jest?' : 'Kto jest na nagraniu?', `${f ? `<div class="center">${img(f.pic)}</div>` : ''}${peopleChips(p => f || !r.people.includes(p.id))}${newPersonForm()}`);
}
function picked(p) {
  const { r, f, recs, from } = picking || {}; picking = null; closeSheet();
  if (recs) {
    const words = []; for (const x of recs) { for (const t of x.names || []) if (!words.some(w => sameName(w.t, t))) words.push({ t, r: x }); delete x.names; }
    for (const x of recs) {
      const F = from ? x.faces.filter(q => q.p === from) : unknown(x).length === 1 ? unknown(x) : [];
      if (from && from !== p.id) { x.people = x.people.filter(y => y !== from); x.no.push(from); }
      F.forEach(q => teach(x, q, p)); if (!x.people.includes(p.id)) x.people.push(p.id); x.no = x.no.filter(y => y !== p.id);
    }
    sel = null; settle(); render(); toast(`Przeniesiono do: ${p.name}.`);
    if (words.length && !p.me) openSheet('Która nazwa to ta osoba?', `<p>Dotknij nazwy widocznej na ekranie, a zapamiętam ją przy: <b>${h(p.name)}</b>. Inne pliki z tą nazwą przypiszą się tak samo.</p><div class="chips">${words.sort((a, b) => look(b.t) - look(a.t)).slice(0, 12).map(w => { const k = withWord([w.t], p).length; return `<button data-act="name-learn" data-id="${p.id}" data-r="${w.r.id}" data-n="${h(w.t)}">${h(w.t)}${k ? ` <small>+${k}</small>` : ''}</button>`; }).join('')}</div><button class="btn" data-act="close">Żadna z nich</button>`);
    return;
  }
  if (r) { if (f) nameFace(r, f, p); else { if (!r.people.includes(p.id)) r.people.push(p.id); r.no = r.no.filter(x => x !== p.id); save(); } } if (route?.v === 'rec') recParts(); else render(); }
const actsSheet = () => openSheet('Czynności', `<form id="f-acts"><label>Dodaj, każdą w osobnej linii<textarea name="t" rows="5" required></textarea></label><button class="btn main">Dodaj do listy</button></form>${db.acts.length ? `<ul class="edit">${[...db.acts].sort(byName).map(a => `<li><input data-rename="${a.id}" value="${h(a.name)}" aria-label="Nazwa czynności"><button class="ib" data-act="del-act" data-id="${a.id}" aria-label="Usuń ${h(a.name)}">${ico('bin')}</button></li>`).join('')}</ul>` : ''}`);
function hiddenSheet() {
  openSheet('Nie widać Ukrytych?', `<p>W Ustawieniach iPhone’a otwórz Aplikacje, Zdjęcia i włącz <b>Pokaż album Ukryte</b>. Jeśli to nie pomoże, wklej pliki:</p><ol class="steps"><li>Otwórz Zdjęcia, album <b>Ukryte</b>, i odblokuj go Face ID.</li><li>Dotknij <b>Wybierz</b> i zaznacz filmy oraz zdjęcia.</li><li>Dotknij <b>Udostępnij</b>, potem <b>Kopiuj</b>.</li><li>Wróć tutaj i wklej.</li></ol><button class="btn main" data-act="paste">Wklej z Ukrytych</button><div id="paste" contenteditable="true" role="textbox" aria-label="Miejsce do wklejenia"></div><p class="soft">Nic się nie dzieje? Przytrzymaj palec w ramce wyżej i wybierz Wklej. Nic nie trafia do Plików ani do zwykłej galerii, a oryginały zostają w Ukrytych.</p><details><summary>Nie da się wkleić</summary><p>Wklejaj po kilka sztuk. Możesz też przytrzymać zaznaczone pliki w Zdjęciach, przeciągnąć je drugą ręką do Szpuli i upuścić.</p><p>Ostatnia możliwość: w Ukrytych wybierz <b>Udostępnij</b>, <b>Zachowaj w Plikach</b>, <b>Na moim iPhonie</b>. Dodaj je stamtąd i skasuj tę kopię, także z Ostatnio usuniętych.</p><button class="btn" data-act="add">Wybierz z Plików</button></details>`);
  sheet.dataset.from = 'hidden';
}
// Wklejone i upuszczone pliki idą tą samą drogą co wybrane z galerii
function receive(data) {
  const L = [...data?.files || []]; if (!L.length) for (const i of data?.items || []) { const f = i.kind === 'file' && i.getAsFile(); if (f) L.push(f); }
  const ok = L.filter(f => f.size && (/^(video|image|audio)\//.test(f.type) || TYPES[f.name.split('.').pop().toLowerCase()]));
  if (!ok.length) return toast('W schowku nie ma filmów ani zdjęć. W Ukrytych zaznacz je i wybierz Udostępnij, potem Kopiuj.');
  const to = addTo || (route?.v === 'person' ? route.id : null); addTo = null; closeSheet(); importFiles(ok, to);
}
document.addEventListener('paste', e => { if (!lock.hidden) return; const inPaste = e.target.closest?.('#paste'); if (!inPaste && !e.clipboardData?.files.length) return; e.preventDefault(); receive(e.clipboardData); });
$('#toast').addEventListener('click', e => { try { e.currentTarget.hidePopover(); } catch { } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); if (lock.hidden && e.dataTransfer?.files.length) receive(e.dataTransfer); });
function formatSheet() {
  const r = rec(route.id), f = r.kind === 'video' ? 'mp4' : 'm4a', rep = '<label class="check"><input type="checkbox" name="rep"><span>Zastąp obecny plik<small>Bez tego powstanie drugi wpis z tym samym opisem.</small></span></label><button class="btn main">Zmień format</button>';
  if (r.kind === 'photo') return openSheet('Zmień format', `<form id="f-format"><label>Format<select name="fmt">${opts(Object.entries(PHOTO).map(([k, v]) => [k, v[0]]), 'jpg')}</select></label><label>Dłuższy bok<select name="height">${opts([['', 'Bez zmian'], ['4000', '4000 px'], ['2000', '2000 px'], ['1200', '1200 px']], '')}</select></label>${rep}</form>`);
  openSheet('Zmień format', `<form id="f-format"><label>Format<select name="fmt" id="fmt">${opts(Object.entries(FORMATS).filter(([, v]) => r.kind === 'video' || v[1] === 'audio').map(([k, v]) => [k, v[0] + (v[1] === 'audio' && r.kind === 'video' ? ' (sam dźwięk)' : '')]), f)}</select></label><div id="f-video"${r.kind === 'video' ? '' : ' hidden'}><label>Obraz<select name="codec" id="codec"><option value="">Bez zmian, jeśli się da</option><option value="avc">H.264, działa wszędzie</option><option value="hevc">HEVC, mniejszy plik</option></select></label><label>Rozmiar<select name="height">${opts([['', 'Bez zmian'], ['1080', '1080p'], ['720', '720p'], ['480', '480p']], '')}</select></label></div>${rep}</form>`);
}
async function doFormat(d) {
  const r = rec(route.id), fmt = d.get('fmt'), rep = d.get('rep'), vid = FORMATS[fmt]?.[1] === 'video'; closeSheet();
  const n = await job('Zmieniam format: ' + r.name, async (p, sig) => {
    const o = { fmt, codec: vid && d.get('codec') || null, height: (vid || r.kind === 'photo') && +d.get('height') || null };
    if (!rep) return make(r, o, { name: r.name + ' ' + (FORMATS[fmt] || PHOTO[fmt])[0], date: r.date, people: r.people, acts: r.acts, marks: r.marks.map(m => ({ ...m, id: uid() })), nofaces: true }, p, sig);
    const old = r.file; await make(r, o, { twin: r, name: r.name, nofaces: true }, p, sig); await removeFile(old).catch(console.warn); return r;
  });
  if (n) { toast(rep ? 'Format zmieniony.' : 'Gotowe. Nowy plik jest w Zbiorze.'); if (route?.v === 'rec' && route.id === r.id && rep) render(); }
}
async function share(files) {
  leaving = Date.now();
  if (navigator.canShare?.({ files })) try { await navigator.share({ files }); return; } catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') return toast('Dotknij jeszcze raz, plik jest już gotowy.'); }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
}
const safe = s => s.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
async function settings() {
  const e = await navigator.storage.estimate?.().catch(() => null);
  openSheet('Ustawienia', `<h3>Blokada</h3><p class="soft">${db.lock ? 'Apka pyta o PIN przy każdym otwarciu.' : 'Bez PIN-u każdy, kto ma odblokowany telefon, otworzy apkę.'}</p>${db.lock ? `<div class="two"><button class="btn" data-act="pin-new">Zmień PIN</button><button class="btn" data-act="pin-off">Wyłącz</button></div>${window.PublicKeyCredential ? `<button class="btn" data-act="faceid">${db.lock.cred ? 'Wyłącz Face ID' : 'Otwieraj też przez Face ID'}</button>` : ''}` : '<button class="btn main" data-act="pin-new">Ustaw PIN</button>'}
  <h3>Sortowanie</h3><label class="check"><input type="checkbox" id="s-faces"${db.set.faces ? ' checked' : ''}><span>Rozpoznawaj twarze po cięciu<small>Na nowych częściach i wyciągniętych zdjęciach. Wgrane pliki czekają w folderze Nieskategoryzowane.</small></span></label><label class="check"><input type="checkbox" id="s-names"${db.set.names ? ' checked' : ''}><span>Szukaj nazwy profilu od razu po wgraniu<small>Bez pytania, na wszystkich nowych plikach. Działa w telefonie, za pierwszym razem apka dociąga 7 MB.</small></span></label><button class="btn" data-act="acts">Lista czynności</button>
  <h3>Dodawanie</h3><button class="btn" data-act="hidden">Nie widać albumu Ukryte?</button>
  <h3>Kopia katalogu</h3><p class="soft">Kopia zawiera osoby, czynności i opisy, ale nie same nagrania. ${db.backup ? 'Ostatnia: ' + day(db.backup) + '.' : ''}</p><div class="two"><button class="btn" data-act="backup">Zapisz kopię</button><button class="btn" data-act="restore">Wczytaj</button></div>
  <p class="warn"><b>Usunięcie ikony apki kasuje wszystkie nagrania i zdjęcia.</b> Najważniejsze trzymaj też gdzie indziej.</p>
  <p class="soft">${e ? `Zajęte ${size(e.usage)}, dostępne ${size(e.quota - e.usage)}. ` : ''}Wersja ${VERSION}.</p><button class="btn" data-act="update">Sprawdź aktualizację</button><button class="btn red" data-act="wipe">Skasuj wszystko</button>`);
}
async function backup() {
  const pics = {}; for (const k of db.people.map(p => p.pic).filter(Boolean)) { const b = await get(k, 'pics'); if (b) pics[k] = { t: b.type, b: btoa(String.fromCharCode(...new Uint8Array(b.bytes))) }; }
  const o = { szpula: 1, recs: db.recs.map(r => ({ ...r, faces: [], gone: true })), people: db.people, acts: db.acts, cats: db.cats, pics };
  await share([new File([JSON.stringify(o)], `szpula-kopia-${iso(Date.now())}.json`, { type: 'application/json' })]); db.backup = Date.now(); save();
}
async function restore(f) {
  let o; try { o = JSON.parse(await f.text()); if (o.szpula !== 1 || ![o.recs, o.people, o.acts].every(Array.isArray)) throw 0; } catch { return toast('To nie jest kopia ze Szpuli.'); }
  const col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[0], sid = s => String(s).replace(/[^a-z0-9]/gi, ''), ids = L => (Array.isArray(L) ? L : []).map(sid), num = x => +x || 0;
  const miss = (L, x) => !L.some(y => y.id === x.id); let n = 0;
  for (const p of o.people) { const q = { id: sid(p.id), name: String(p.name), alias: (p.alias || []).map(String), faces: (p.faces || []).filter(d => Array.isArray(d) && d.length === 128).map(d => d.map(num)), color: col(p.color), me: !!p.me, tmp: !!p.tmp, cats: ids(p.cats), pic: p.pic ? sid(p.pic) : null }; if (miss(db.people, q)) db.people.push(q); }
  for (const c of Array.isArray(o.cats) ? o.cats : []) { const q = { id: sid(c.id), name: String(c.name), color: col(c.color) }; if (miss(db.cats, q)) db.cats.push(q); }
  for (const a of o.acts) { const q = { id: sid(a.id), name: String(a.name), color: col(a.color) }; if (miss(db.acts, q)) db.acts.push(q); }
  for (const r of o.recs) { const q = { id: sid(r.id), name: String(r.name), note: String(r.note || ''), date: num(r.date), added: num(r.added), dur: num(r.dur), size: num(r.size), w: num(r.w), h: num(r.h), kind: ['audio', 'photo'].includes(r.kind) ? r.kind : 'video', ext: sid(r.ext), vc: r.vc ? sid(r.vc) : null, ac: r.ac ? String(r.ac) : null, key: String(r.key), fav: !!r.fav, people: ids(r.people), acts: ids(r.acts), no: ids(r.no), auto: ids(r.auto), marks: (r.marks || []).map(m => ({ id: sid(m.id), a: sid(m.a), s: num(m.s), e: m.e == null ? null : num(m.e) })), faces: [], file: '', gone: true }; if (miss(db.recs, q) && !db.recs.some(x => x.key === q.key)) { db.recs.push(q); n++; } }
  for (const [k, p] of Object.entries(o.pics || {})) try { await putPic(sid(k), new Blob([Uint8Array.from(atob(p.b), c => c.charCodeAt(0))], { type: 'image/jpeg' })); } catch { }
  dissolve(); await save(); closeSheet(); render(); toast(`Wczytano ${pl(n, 'wpis', 'wpisy', 'wpisów')}. Dodaj pliki, a same się podepną.`);
}

/* ---------- blokada ---------- */
const lock = $('#lock'), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
let pin = '', pinMode = '', first = '', hidden = 0, leaving = 0, wrong = 0, until = 0;
async function hash(p, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveBits']); return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: 2e5 }, k, 256)); }
function pinPad(mode, msg) {
  pin = ''; pinMode = mode; lock.hidden = false; $('#app').inert = true; closeSheet(); media?.pause();
  lock.innerHTML = `${REEL}<p id="pin-msg" aria-live="polite">${h(msg || ({ open: 'Podaj PIN', new: 'Wymyśl PIN, 4 cyfry', again: 'Powtórz PIN' })[mode])}</p><div class="dots">${'<i></i>'.repeat(4)}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-pin="${n}">${n}</button>`).join('')}${mode === 'open' ? db.lock?.cred ? `<button data-pin="face" aria-label="Face ID">${ico('face')}</button>` : '<span></span>' : `<button data-pin="cancel" aria-label="Anuluj">${ico('x')}</button>`}<button data-pin="0">0</button><button data-pin="del" aria-label="Usuń cyfrę">${ico('back')}</button></div>${mode === 'open' ? '<button class="txt" data-pin="lost">Nie pamiętam PIN-u</button>' : '<p class="soft">Zapamiętaj go. Bez PIN-u można tylko skasować wszystko i zacząć od nowa. PIN zasłania apkę, ale nie szyfruje plików.</p>'}`;
}
const unlock = () => { lock.hidden = true; lock.innerHTML = ''; $('#app').inert = false; wrong = 0; };
async function key(k) {
  if (k === 'cancel') return unlock();
  if (k === 'face') return faceOpen();
  if (k === 'lost') { if (!confirm('Skasować wszystkie nagrania i cały katalog? Tego nie da się cofnąć.')) return; return wipe(); }
  if (k === 'del') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
  $$('.dots i', lock).forEach((d, i) => d.classList.toggle('on', i < pin.length));
  if (pin.length < 4) return; const p = pin;
  if (pinMode === 'new') { first = p; return pinPad('again'); }
  if (pinMode === 'again') { if (p !== first) return pinPad('new', 'PIN-y się różnią. Wymyśl jeszcze raz'); const salt = b64(crypto.getRandomValues(new Uint8Array(16))); db.lock = { ...db.lock, salt, hash: await hash(p, salt) }; await save(); unlock(); render(); return toast('PIN ustawiony.'); }
  if (Date.now() < until) return pinPad('open', `Odczekaj ${Math.ceil((until - Date.now()) / 1000)} s`);
  if (await hash(p, db.lock.salt) === db.lock.hash) return unlock();
  if (++wrong % 5 === 0) until = Date.now() + 3e4; pinPad('open', 'Zły PIN, spróbuj jeszcze raz');
}
async function faceOpen() { try { leaving = Date.now(); await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: un64(db.lock.cred), transports: ['internal'] }], userVerification: 'required', timeout: 6e4 } }); unlock(); } catch (e) { console.warn(e); const m = $('#pin-msg'); if (m) m.textContent = 'Face ID się nie udało. Podaj PIN'; } }
async function faceSet() {
  if (db.lock.cred) { delete db.lock.cred; await save(); return settings(); }
  try { leaving = Date.now(); const c = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Szpula' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Szpula', displayName: 'Szpula' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' } } }); db.lock.cred = b64(c.rawId); await save(); toast('Face ID włączone.'); settings(); } catch (e) { console.warn(e); toast('Nie udało się włączyć Face ID. PIN działa dalej.'); }
}
async function wipe() { for (const f of await listFiles().catch(() => [])) await removeFile(f).catch(() => {}); indexedDB.deleteDatabase('szpula'); location.reload(); }
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('cover', document.hidden);
  if (document.hidden) { hidden = Date.now(); if (db.lock) media?.pause(); return; }
  // Wybór plików i udostępnianie też chowają apkę; wtedy dajemy pięć minut zamiast pytać od razu
  if (db.lock && lock.hidden && Date.now() - hidden > (hidden - leaving < 3000 || sheet.open && sheet.dataset.from === 'hidden' ? 3e5 : 3000)) pinPad('open');
  if (busy) navigator.wakeLock?.request('screen').then(w => { wake = w; }).catch(() => {});
  swReg?.update().catch(() => {});
});
addEventListener('pagehide', () => document.body.classList.add('cover')); addEventListener('pageshow', () => document.body.classList.remove('cover'));

/* ---------- zdarzenia ---------- */
const at = () => media?.currentTime || 0;
const A = {
  tab: d => { sel = null; trail = []; route = null; tab = d.v; more = 60; render(); scrollTo(0, 0); }, back, close: closeSheet, yes: () => { closeSheet(); const f = askOk; askOk = null; f?.(); },
  stop: () => { if (busy) { busy.stop.abort(); toast('Przerywam to zadanie.'); } },
  'stop-all': () => confirmSheet('Przerwać wszystko?', `Zatrzyma się ${pl(jobs.length + !!busy, 'zadanie', 'zadania', 'zadań')}. Pliki, które już się wgrały, zostają.`, 'Przerwij', () => { const L = [...jobs]; paused = false; busy?.stop.abort(); drop(L); }),
  pause: () => { paused = !paused; if (!paused && !busy) next(); if (busy) progress(busy.p); tasksSync(); }, 'task-drop': d => drop(jobs.filter(j => j.id === d.id)), 'task-first': d => { const i = jobs.findIndex(j => j.id === d.id); if (i > 0) jobs.unshift(...jobs.splice(i, 1)); tasksSync(); },
  retry: d => retry(log.filter(l => l.id === d.id)), 'retry-all': () => retry(log.filter(l => l.again && l.state !== 'ok').reverse()), 'log-clear': () => { log.length = 0; tasksSync(); },
  // Plus od razu otwiera systemowy wybór z galerii, razem z albumem Ukryte
  add: d => { addTo = d.to || null; leaving = Date.now(); $('#pick').click(); }, hidden: hiddenSheet, paste: () => { const p = $('#paste'); p.focus(); let ok = false; try { ok = document.execCommand('paste'); } catch { } if (!ok && $('#paste')) toast('Przytrzymaj palec w ramce i wybierz Wklej.'); },
  names: () => { sel = null; closeSheet(); const n = autoNames(); if (n) toast(`Przypisane automatycznie: ${pl(n, 'plik', 'pliki', 'plików')}.`); if (guessed().length) go({ v: 'names' }); else render(); },
  'name-not': d => { db.set.not = [...new Set([...db.set.not || [], d.n])]; for (const r of guessed()) { r.names = r.names.filter(n => !sameName(n, d.n)); if (!r.names.length) delete r.names; } autoNames(); save(); closeSheet(); render(); }, 'name-pick': d => { const r = rec(d.id), n = d.n, p = n && byProfile(n); if (p) return choose(r, n, p); profileSheet(r, n); }, 'name-none': d => { for (const r of nameGroups().find(g => g.L.some(r => r.id === d.id))?.L || []) delete r.names; save(); render(); }, 'name-put': d => { const n = $('#f-name [name=n]').value.trim(), p = person(d.id); choose(naming.r, [n, naming.word || n || p.name], p); },
  'name-learn': d => choose(rec(d.r), d.n, person(d.id)),
  'find-name': async () => { const r = rec(route.id), R = await nameJob(r); if (!R || !rec(r.id)) return; if (autoNames()) soft(true); if (r.prof && !r.names) return toast(`To profil: ${person(r.prof)?.name}.`); if (!R.names.length) return toast('Nie widać tu nazwy profilu. Przypisz osobę ręcznie.'); if (free()) go({ v: 'names' }); else toast('Nazwy do wyboru czekają w zakładce Osoby.'); },
  'in-names': () => inScan(true), 'in-faces': () => inScan(false), 'sel-all': () => { const L = inbox(); sel = new Set(L.every(r => sel.has(r.id)) ? [] : L.map(r => r.id)); const y = scrollY; render(); scrollTo(0, y); },
  'to-inbox': () => { const L = picking.recs; picking = null; sel = null; closeSheet(); toInbox(L); render(); toast(`W folderze Nieskategoryzowane: ${many(L)}.`); },
  'sel-scan': () => { const L = [...sel].filter(i => scannable(rec(i))); if (!L.length) return toast('Nagrań dźwięku ani samych wpisów nie da się przeskanować.'); sel = null; go({ v: 'scan', ids: L, on: new Set(L) }); },
  'scan-tap': d => { route.on.has(d.id) ? route.on.delete(d.id) : route.on.add(d.id); const y = scrollY; render(); scrollTo(0, y); }, 'scan-all': () => { route.on = new Set(route.on.size === route.ids.filter(i => scannable(rec(i))).length ? [] : route.ids); const y = scrollY; render(); scrollTo(0, y); }, 'scan-no': () => { for (const i of route.ids) { const r = rec(i); if (r?.skip === 1) r.skip = 2; } save(); back(); }, 'scan-names': () => scanGo(true), 'scan-faces': () => scanGo(false),
  settings, sort: () => { sel = null; closeSheet(); go({ v: 'sort' }); }, person: (d, e) => { if (sel && !route && tab === 'shelf' && !sheet.open) { sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); e.setAttribute('aria-pressed', sel.has(d.id)); $('.selbar')?.remove(); view.insertAdjacentHTML('beforeend', mergeBar()); return; } closeSheet(); more = 60; go({ v: 'person', id: d.id }); }, select: () => { sel = sel ? null : new Set(); const y = scrollY; render(); scrollTo(0, y); }, pkind: d => { pk = d.v; more = 60; render(); },
  'sel-person': () => { const from = route?.v === 'person' ? route.id : null; picking = { recs: [...sel].map(rec).filter(Boolean), from }; openSheet(`Przypisz: ${many(picking.recs)}`, `${db.people.some(p => p.id !== from) ? `<h3>Istniejący profil</h3>${peopleChips(p => p.id !== from)}` : ''}<h3>Nowy profil</h3>${profileForm(picking.recs)}${route?.v === 'inbox' ? '' : '<button class="btn" data-act="to-inbox">Do folderu Nieskategoryzowane</button>'}`); },
  'sel-del': () => { const L = [...sel].map(rec).filter(Boolean); confirmSheet('Usunąć zaznaczone?', `${many(L)} zniknie z apki na zawsze. Oryginały w galerii zostają.`, 'Usuń', async () => { sel = null; for (const r of L) await removeRec(r); prune(); await save(); render(); }); },
  'name-person': () => { const p = person(route.id); openSheet('Kto to jest?', `<div class="center" style="--c:${p.color}">${face(p)}</div>${newPersonForm(p)}`); },
  cats: () => catSheet(), 'cat-f': d => { catF = d.v; if (sel) sel = new Set(); const x = $('#cats').scrollLeft; render(); $('#cats').scrollLeft = x; }, 'sel-cat': () => catSheet([...sel].map(person).filter(Boolean)), 'cat-new': () => catSheet([person(route.id)]),
  'cat-put': d => { const L = catFor.map(person).filter(Boolean); flip(L, d.id); catSheet(L); }, 'cat-one': d => { flip([person(route.id)], d.id); const y = scrollY; render(); scrollTo(0, y); },
  'cat-done': () => { sel = null; closeSheet(); render(); }, 'cat-del': d => { const c = cat(d.id), n = db.people.filter(p => p.cats?.includes(c.id)).length, f = () => { db.cats = db.cats.filter(x => x !== c); for (const p of db.people) if (p.cats) p.cats = p.cats.filter(x => x !== c.id); save(); render(); catSheet(); }; n ? confirmSheet('Usunąć kategorię?', `Osoby i ich pliki zostają, zniknie tylko kategoria „${c.name}”.`, 'Usuń', f) : f(); },
  'join-person': () => { const p = person(route.id); openSheet('Do kogo dodać?', `<p class="soft">Wszystko z pozycji ${h(p.name)} przejdzie do wybranej osoby.</p>${[...db.people].filter(q => q !== p).sort((a, b) => !!a.tmp - !!b.tmp || byName(a, b)).map(q => row(q, recsOf(q.id)).replace('data-act="person"', 'data-act="merge"')).join('')}`); },
  'sel-merge': () => { const L = [...sel].map(person).filter(Boolean); openSheet('Która nazwa zostaje?', `<p class="soft">Zaznaczone pozycje staną się jedną osobą.</p>${peopleChips(p => L.includes(p), 'merge-into')}<form id="f-merge"><label>Albo nowe imię<input name="n" autocomplete="off" required maxlength="40"></label><button class="btn main">Scal</button></form>`); }, 'merge-into': d => mergeSel(person(d.id)), merge: d => { const p = person(route.id), q = person(d.id); closeSheet(); mergePeople(p, q); back(); toast(`Dodano do: ${q.name}.`); },
  rec: (d, e) => { if (sel) { sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); e.setAttribute('aria-pressed', sel.has(d.id)); $('.selbar')?.remove(); view.insertAdjacentHTML('beforeend', selBar()); return; } go({ v: 'rec', id: d.id, ids: $$('.card', view).map(c => c.dataset.id) }); }, loose: () => { sel = null; closeSheet(); more = 60; if (route?.v !== 'inbox') go({ v: 'inbox' }); else render(); },
  kind: d => { filt.kind = d.v; more = 60; render(); }, step: d => { const i = route.ids.indexOf(route.id) + +d.v; if (route.ids[i]) { route = { ...route, id: route.ids[i] }; render(); } },
  act: d => { trail = []; route = null; filt = { q: '', p: '', a: [d.id], kind: '', fav: false }; tab = 'list'; render(); scrollTo(0, 0); }, stat: d => { statBy = d.v; const y = scrollY; render(); scrollTo(0, y); },
  'f-a': (d, e) => { filt.a = filt.a.includes(d.id) ? filt.a.filter(x => x !== d.id) : [...filt.a, d.id]; e.setAttribute('aria-pressed', filt.a.includes(d.id)); more = 60; listBody(); }, 'fav-only': () => { filt.fav = !filt.fav; render(); }, clear: () => { filt = { q: '', p: '', a: [], kind: '', fav: false }; render(); }, more: () => { more += 60; if (route) { const y = scrollY; render(); scrollTo(0, y); } else listBody(); },
  fav: (d, e) => { const r = rec(route.id); r.fav = !r.fav; save(); e.classList.toggle('on', r.fav); e.setAttribute('aria-pressed', r.fav); }, who: () => whoSheet(rec(route.id)),
  'off-person': d => { const r = rec(route.id); r.people = r.people.filter(x => x !== d.id); r.auto = (r.auto || []).filter(x => x !== d.id); r.no.push(d.id); for (const f of r.faces) if (f.p === d.id) f.p = null; save(); recParts(); },
  'name-face': d => { const r = rec(d.id); whoSheet(r, r.faces.find(f => f.pic === d.f)); }, 'skip-face': d => { for (const { f } of faceGroups().find(g => g.L[0].f.pic === d.f)?.L || []) f.p = '-'; save(); render(); }, 'pick-person': d => picked(person(d.id)),
  resume: () => { resume(); render(); }, 'resume-no': () => { for (const r of undone()) r.seen = true; settle(); render(); },
  // Podgląd wszystkich plików z karty: cały kadr, a w rogu twarz, która została na nim znaleziona
  'face-all': d => { const L = faceGroups().find(g => g.L.some(x => x.f.pic === d.f))?.L; if (!L) return render(); openSheet(`Ta twarz: ${many(L.map(x => x.r))}`, `<p class="soft">${L.length > 1 ? 'Jeśli na którymś jest ktoś inny, zaznacz go krzyżykiem i odłącz. ' : ''}Dotknięcie zdjęcia otwiera je w całości.</p><div class="peeks">${L.map(({ r, f }) => `<div><button data-act="face-rec" data-id="${r.id}" aria-label="${h(r.name)}">${mini(r)}${img(f.pic)}</button>${L.length > 1 ? `<button class="no" data-act="face-off" data-f="${f.pic}" aria-pressed="false" aria-label="To nie ta osoba: ${h(r.name)}">${ico('x')}</button>` : ''}</div>`).join('')}</div>${L.length > 1 ? `<button class="btn red" id="split" data-act="face-split" data-f="${d.f}" hidden></button>` : ''}<button class="btn main" data-act="close">Wróć do wyboru</button>`); },
  'face-rec': d => { const ids = $$('.peeks [data-act=face-rec]', sheet).map(b => b.dataset.id); closeSheet(); go({ v: 'rec', id: d.id, ids }); },
  'face-off': (d, e) => { e.setAttribute('aria-pressed', e.getAttribute('aria-pressed') !== 'true'); const n = $$('.peeks .no[aria-pressed=true]', sheet).length, b = $('#split'); b.hidden = !n; b.textContent = `Odłącz od tej twarzy (${n})`; },
  // Odłączone pliki dostają własną kartę, a wpisane już imiona zostają w polach
  'face-split': d => {
    const L = faceGroups().find(g => g.L.some(x => x.f.pic === d.f))?.L || [], K = new Set($$('.peeks .no[aria-pressed=true]', sheet).map(b => b.dataset.f)), out = L.filter(x => K.has(x.f.pic)), rest = L.filter(x => !K.has(x.f.pic));
    if (!out.length) return closeSheet(); if (!rest.length) return toast('Zostaw przynajmniej jeden plik. Całą kartę odrzucisz przyciskiem Pomiń.');
    const link = (f, M) => { f.alien = [...new Set([...f.alien || [], ...M.map(x => x.f.pic)])]; }; for (const x of out) link(x.f, rest); for (const x of rest) link(x.f, out);
    const T = new Map($$('form[data-face] input', view).map(i => [i.form.dataset.face, i.value])); if (K.has(L[0].f.pic)) { T.set(rest[0].f.pic, T.get(L[0].f.pic)); T.delete(L[0].f.pic); }
    save(); closeSheet(); const y = scrollY; render(); scrollTo(0, y); for (const i of $$('form[data-face] input', view)) i.value = T.get(i.form.dataset.face) || '';
    toast(`Odłączono: ${many(out.map(x => x.r))}. Mają teraz osobną kartę.`);
  },
  'face-is': d => { const r = rec(d.id), f = r?.faces.find(f => f.pic === d.f), p = person(d.p); if (!f || !p) return render(); nameFace(r, f, p); const y = scrollY; render(); scrollTo(0, y); },
  'new-person': () => { picking = null; openSheet('Nowa osoba', '<form id="f-person"><label>Imię lub pseudonim<input name="n" autocomplete="off" required maxlength="40"></label><button class="btn main">Zapisz</button></form>'); },
  'edit-person': () => { const p = person(route.id); openSheet(p.name, `<form id="f-edit"><label>Imię lub pseudonim<input name="n" value="${h(p.name)}" required maxlength="40"></label><label>Inne nazwy w plikach, po przecinku<input name="alias" value="${h((p.alias || []).join(', '))}" autocomplete="off"></label><fieldset><legend>Kolor</legend><div class="cols">${COLORS.map(c => `<label style="--c:${c}"><input type="radio" name="c" value="${c}"${c === p.color ? ' checked' : ''} aria-label="${c}"></label>`).join('')}</div></fieldset><label class="check"><input type="checkbox" name="me"${p.me ? ' checked' : ''}><span>To ja<small>Będę na końcu listy, bez udziału w statystykach.</small></span></label><button class="btn main">Zapisz</button></form>${p.faces?.length ? '<button class="btn" data-act="forget">Zapomnij twarz</button>' : ''}<button class="btn red" data-act="del-person">Usuń osobę</button><button class="btn red" data-act="del-person-all">Usuń osobę i jej nagrania</button>`); },
  forget: () => { const p = person(route.id); p.faces = []; p.pic = null; save(); closeSheet(); render(); toast('Twarz zapomniana.'); },
  'del-person': () => { const p = person(route.id); confirmSheet('Usunąć osobę?', `${p.name} zniknie z listy. Nagrania zostaną bez przypisania.`, 'Usuń osobę', () => { dropPerson(p); back(); }); },
  'del-person-all': () => { const p = person(route.id), L = recsOf(p.id); confirmSheet('Usunąć wszystko?', `${p.name} i ${many(L)} znikną z apki na zawsze, także te, na których są inne osoby.`, 'Usuń wszystko', async () => { back(); for (const r of L) await removeRec(r); dropPerson(p); render(); }); },
  acts: actsSheet, 'del-act': d => { const a = act(d.id), n = db.recs.filter(r => actsOf(r).includes(a.id)).length, f = () => { db.acts = db.acts.filter(x => x !== a); for (const r of db.recs) { r.acts = r.acts.filter(x => x !== a.id); r.marks = r.marks.filter(m => m.a !== a.id); } filt.a = filt.a.filter(x => x !== a.id); save(); actsSheet(); }; n ? confirmSheet('Usunąć czynność?', `„${a.name}” zniknie też z oznaczeń: ${nag(n)}.`, 'Usuń', f) : f(); },
  mode: d => { markMode = !!d.v; recParts(); }, jump: d => { if (media) { media.currentTime = +d.t; media.play().catch(() => {}); } },
  'act-tap': d => {
    const r = rec(route.id);
    if (markMode && !r.gone && r.kind !== 'photo') { const m = r.marks.find(x => x.a === d.id && x.e == null); if (m) { m.e = Math.max(m.s, at()); if (m.e - m.s < .3) m.e = Math.min(r.dur, m.s + 1); } else r.marks.push({ id: uid(), a: d.id, s: at(), e: null }); }
    else if (r.acts.includes(d.id)) r.acts = r.acts.filter(x => x !== d.id); else if (r.marks.some(m => m.a === d.id)) return toast('Ta czynność ma zaznaczone momenty. Usuń je z listy niżej.'); else r.acts.push(d.id);
    save(); recParts();
  },
  'del-mark': d => { const r = rec(route.id); r.marks = r.marks.filter(m => m.id !== d.id); save(); recParts(); },
  share: () => openSheet('Udostępnić poza apkę?', (rec(route.id).hid ? '<p class="warn"><b>W tym pliku jest ukryty obraz spoza ramki.</b> U odbiorcy może się pokazać. Żeby go usunąć, przytnij oryginał jeszcze raz z opcją „Usuń na stałe obraz spoza ramki”.</p>' : '') + '<p>Kopia wyjdzie ze Szpuli. „Zachowaj wideo” lub „Zachowaj obraz” wrzuci ją do zwykłej galerii, widocznej dla każdego, kto ma ten telefon.</p><button class="btn main" data-act="share-go">Udostępnij</button><button class="btn" data-act="close">Anuluj</button>'),
  'share-go': async () => { const r = rec(route.id); await share([await readFile(r, safe(r.name) + '.' + r.ext)]); closeSheet(); }, faces: () => { faceJob(rec(route.id), true); }, format: formatSheet,
  release: () => { const r = rec(route.id); confirmSheet('Usunąć plik?', 'Z apki zniknie plik, a zostaną miniatura, osoby, czynności i statystyki. Upewnij się, że masz oryginał.', 'Usuń plik', async () => { r.gone = true; await save(); await removeFile(r.file).catch(console.warn); render(); }); },
  'del-rec': () => { const r = rec(route.id); confirmSheet(r.kind === 'photo' ? 'Usunąć zdjęcie?' : 'Usunąć nagranie?', 'Zniknie z apki na zawsze. Oryginał w galerii zostaje.', 'Usuń', async () => { back(); await removeRec(r); render(); }); },
  shots: () => { const r = rec(route.id); go({ v: 'shots', id: r.id }); if (!stills.has(r.id)) shotsFind(r); }, 'shots-find': () => shotsFind(rec(route.id)), 'shots-save': () => shotsSave(),
  'shot-on': d => { const x = stills.get(route.id).L[d.i]; x.on = !x.on; shotsList(); }, 'shots-all': d => { for (const x of stills.get(route.id).L) x.on = !!d.v; shotsList(); },
  'shot-see': d => { const x = stills.get(route.id).L[d.i]; openSheet(`Zdjęcie ${+d.i + 1}`, `<img class="see" src="${shown(x)}" alt="">${x.box ? `<button class="btn" data-act="shot-whole" data-i="${d.i}">${x.whole ? 'Przytnij do zdjęcia' : 'Pokaż cały ekran'}</button>` : ''}<button class="btn main" data-act="close">Gotowe</button>`); },
  'shot-whole': d => { const x = stills.get(route.id).L[d.i]; x.whole = !x.whole; shotsList(); A['shot-see'](d); },
  'shot-here': async () => { const r = rec(route.id), t = at(); media?.pause(); const x = await photoAt(await readFile(r), t).catch(e => { console.error(e); }); if (!x) return toast('Nie udało się odczytać tej klatki.'); const S = stills.get(r.id) || { L: [] }; stills.set(r.id, S); S.L = [...S.L.filter(y => y.t !== t), { ...ready(x), own: true }].sort((a, b) => a.t - b.t); shotsList(); toast('Dodano klatkę.'); },
  chat: () => { const id = route.id; if (!chats.has(id)) chatFind(rec(id)); go({ v: 'chat', id }); }, 'chat-open': d => { closeSheet(); if (rec(d.id)) go({ v: 'chat', id: d.id }); }, 'chat-find': () => chatFind(rec(route.id)),
  'chat-short': () => { const S = chats.get(route.id); S.L = [...S.L, ...S.short]; S.short = []; S.all = true; chatList(); },
  'chat-who': d => { const x = chats.get(route.id).L[d.i]; x.on = !x.on; chatList(); }, 'chat-seg': d => { const s = chats.get(route.id).L[d.i].segs[d.j]; s.on = !s.on; chatList(); },
  'chat-save': () => { const S = chats.get(route.id); cut = { segs: chatSegs(S), exact: S.exact, drop: S.drop }; doCut(); },
  crop: () => { const r = rec(route.id), W = r.w, H = r.h; frame = { W, H, x: W * .1, y: H * .1, w: W * .8, h: H * .8, ratio: 0, rep: false, t: at() }; go({ v: 'crop', id: r.id }); }, 'do-crop': doCrop,
  'crop-play': () => { if (media) media.paused ? media.play().catch(() => {}) : media.pause(); },
  // Największa ramka o tych proporcjach, wyśrodkowana tam, gdzie była poprzednia
  'crop-ratio': (d, e) => { const f = frame, q = f.ratio = +d.v; for (const b of $$('#ratios button')) b.setAttribute('aria-pressed', b === e); if (q) { const w = Math.min(f.W, f.H * q), g = w / q; Object.assign(f, { x: clamp(f.x + (f.w - w) / 2, 0, f.W - w), y: clamp(f.y + (f.h - g) / 2, 0, f.H - g), w, h: g }); } cropDraw(); },
  cut: () => { cut = null; go({ v: 'cut', id: route.id }); }, 'split-here': () => { const t = at(), i = cut.segs.findIndex(s => t > s.s + .3 && t < s.e - .3); if (i < 0) return toast('Ustaw film w miejscu, gdzie ma być cięcie.'); const s = cut.segs[i]; cut.segs.splice(i, 1, { ...s, e: t }, { ...s, s: t }); cutParts(); },
  'find-parts': async () => { const r = rec(route.id), c = cut; media?.pause(); const S = await job('Szukam granic nagrań', async (p, sig) => findParts(await readFile(r), r.dur, { level: c.level, min: c.min, ...db.set.faces && { who: peopleAt, differ } }, p, sig), { again: false }); if (!S || cut !== c) return; c.segs = S; cutParts(); const n = S.filter(s => s.on).length; toast(n > 1 ? `Znaleziono ${pl(n, 'nagranie', 'nagrania', 'nagrań')}. Sprawdź podział przed zapisem.` : 'Wygląda na jedno nagranie. Zwiększ czułość albo utnij ręcznie.'); },
  'by-marks': () => { const r = rec(route.id); cut.segs = r.marks.map(m => ({ s: m.s, e: m.e ?? r.dur, on: true })).filter(s => s.e - s.s > .3).sort((a, b) => a.s - b.s); cutParts(); },
  join: d => { const i = +d.i, [a, b] = cut.segs.slice(i, i + 2); cut.segs.splice(i, 2, { s: a.s, e: Math.max(a.e, b.e), on: a.on || b.on }); cutParts(); }, 'seg-on': d => { cut.segs[d.i].on = !cut.segs[d.i].on; cutParts(); }, 'play-seg': d => { if (media) { media.currentTime = cut.segs[d.i].s + .05; media.play().catch(() => {}); } }, 'do-cut': doCut,
  seek: (d, e, ev) => { const b = e.getBoundingClientRect(); if (media) media.currentTime = rec(route.id).dur * Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)); },
  'pin-new': () => pinPad('new'), 'pin-off': () => { db.lock = null; save(); render(); settings(); }, faceid: faceSet, backup, restore: () => { leaving = Date.now(); $('#load').click(); },
  update: async () => { if (!swReg) return toast('Aktualizacje działają po dodaniu apki do ekranu początkowego.'); await swReg.update().catch(() => {}); setTimeout(() => { if (!stale) toast(swReg.installing ? 'Pobieram nową wersję.' : 'Masz najnowszą wersję.'); }, 800); }, wipe: () => confirmSheet('Skasować wszystko?', 'Znikną wszystkie nagrania, osoby i opisy z tej apki. Tego nie da się cofnąć.', 'Skasuj wszystko', wipe),
};
function dropPerson(p) { db.people = db.people.filter(x => x !== p); for (const r of db.recs) { if (r.people.includes(p.id)) r.free = true; r.people = r.people.filter(x => x !== p.id); for (const f of r.faces) if (f.p === p.id) f.p = '-'; } if (filt.p === p.id) filt.p = ''; save(); }
document.addEventListener('click', e => { const k = e.target.closest('[data-pin]'); if (k) return key(k.dataset.pin); const b = e.target.closest('[data-act]'); if (b && !b.disabled) A[b.dataset.act]?.(b.dataset, b, e); else if (e.target === sheet) closeSheet(); });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { filt.q = t.value; more = 60; listBody(); } });
document.addEventListener('change', e => {
  const t = e.target, r = rec(route?.id);
  if (t.id === 'f-p') { filt.p = t.value; listBody(); } if (t.id === 'f-s') { sort = t.value; listBody(); } if (t.id === 'f-g') { group = t.value; listBody(); }
  if (t.id === 'r-name' && t.value.trim()) { r.name = t.value.trim(); save(); } if (t.id === 'r-note') { r.note = t.value; save(); } if (t.id === 'r-date' && t.value) { r.date = +new Date(t.value + 'T12:00'); save(); }
  if (t.id === 'c-level') { cut.level = +t.value; cut.more = true; } if (t.id === 'c-min') { cut.min = +t.value; cut.more = true; } if (t.id === 's-names') { db.set.names = t.checked; save(); } if (t.id === 'k-rep') frame.rep = t.checked; if (t.id === 'k-hard') frame.hard = t.checked; if (t.id === 'c-exact') cut.exact = t.checked; if (t.id === 'c-drop') cut.drop = t.checked;
  if (t.id === 's-crop') { for (const x of stills.get(route.id).L) x.whole = !x.box || !t.checked; shotsList(); } if (t.id === 's-drop') stills.get(route.id).drop = t.checked;
  if (t.dataset.recat && t.value.trim()) { cat(t.dataset.recat).name = t.value.trim(); save(); render(); }
  if (t.id === 's-faces') { db.set.faces = t.checked; save(); } if (t.id === 'fmt') $('#f-video').hidden = FORMATS[t.value][1] === 'audio';
  if (t.dataset.rename && t.value.trim()) { act(t.dataset.rename).name = t.value.trim(); save(); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = new FormData(f);
  if (f.dataset.face) {
    const n = d.get('n').trim(), r = rec(f.dataset.id), x = r?.faces.find(x => x.pic === f.dataset.face); if (!n || !x) return;
    document.activeElement?.blur(); nameFace(r, x, db.people.find(p => low(p.name) === low(n)) || byProfile(n) || addPerson(n)); const y = scrollY; render(); return scrollTo(0, y);
  }
  if (f.id === 'f-person') { const n = d.get('n').trim(); if (!n) return; const old = db.people.find(p => low(p.name) === low(n)); if (f.dataset.rename) { const p = person(f.dataset.rename); if (old && old !== p) { closeSheet(); mergePeople(p, old); route = { ...route, id: old.id }; render(); return toast(`Połączono z: ${old.name}.`); } rename(p, n); save(); closeSheet(); return render(); } const pic = d.get('pic'), src = pic && rec($('[name=pic]:checked', f)?.dataset.r), p = old || addPerson(n); picked(p); if (pic && !(old && old.pic)) portrait(p, pic, src); }
  if (f.id === 'f-name') { const n = d.get('n').trim(); if (n) choose(naming.r, [naming.word, n], byProfile(n) || db.people.find(p => !p.me && low(p.name) === low(n))); }
  if (f.id === 'f-merge') { const n = d.get('n').trim(), to = n && db.people.find(p => low(p.name) === low(n)) || n && person([...sel][0]); if (!to) return; if (low(to.name) !== low(n)) rename(to, n); to.tmp = false; mergeSel(to); }
  if (f.id === 'f-cats') {
    const L = catFor.map(person).filter(Boolean), names = L.length ? [d.get('t').trim()] : d.get('t').split(/[\n,;]+/).map(s => s.trim());
    for (const n of names) { if (!n) continue; let c = db.cats.find(c => low(c.name) === low(n)); if (!c) db.cats.push(c = { id: uid(), name: n.slice(0, 40), color: COLORS[db.cats.length % COLORS.length] }); for (const p of L) p.cats = [...new Set([...p.cats || [], c.id])]; }
    save(); if (!sel) render(); catSheet(L);
  }
  if (f.id === 'f-acts') { d.get('t').split(/[\n,;]+/).forEach(addAct); save(); actsSheet(); }
  if (f.id === 'f-edit') { const p = person(route.id), nn = d.get('n').trim() || p.name; p.alias = d.get('alias').split(',').map(s => s.trim()).filter(Boolean); if (nn !== p.name) rename(p, nn); p.color = d.get('c') || p.color; p.me = !!d.get('me'); save(); closeSheet(); render(); }
  if (f.id === 'f-format') doFormat(d);
});
sheet.addEventListener('close', () => { if (sheet.dataset.kind) return; if (route?.v === 'rec') recParts(); else if (!route && tab === 'shelf') render(); });
$('#pick').onchange = e => { const L = [...e.target.files]; e.target.value = ''; closeSheet(); if (L.length) importFiles(L, addTo); addTo = null; };
$('#load').onchange = e => { const [f] = e.target.files; e.target.value = ''; if (f) restore(f); };

/* ---------- start ---------- */
let swReg = null, stale = false;
const refresh = () => { if (stale && !busy && !jobs.length && !sheet.open && !cut && !media) location.reload(); };
if ('serviceWorker' in navigator) {
  const had = navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swReg = r; }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; refresh(); } });
}
try {
  const d = await get('db'); if (d) db = { ...structuredClone(EMPTY), ...d }; else db = structuredClone(EMPTY);
  // Wersja 4: części po cięciu dostały osobę z długiego nagrania; cofamy to tam, gdzie twarz mówi co innego
  if (!(db.v >= 4)) { for (const r of db.recs) if (/ \d+$/.test(r.name) && r.faces?.length && unknown(r).length) r.people = r.people.filter(x => person(x)?.me || r.faces.some(f => f.p === x)); db.v = 4; settle(); }
  // Wersja 5: porządek w starszych wpisach. Data z aparatu jest wiarygodna tylko wtedy, gdy jest wyraźnie starsza niż wgranie
  if (!(db.v >= 5)) { for (const r of db.recs) { r.people = [...new Set(r.people)].filter(person); if (r.shot === undefined) r.shot = r.kind !== 'audio' && !/ \d+$/.test(r.name) && r.date < r.added - 864e5 ? r.date : null; if (r.faces.length) r.seen = true; } db.v = 5; settle(); }
  // Wersja 6: „To ja” zaznaczone przy podpisywaniu rozbiło nagrania tej osoby na pojedyncze pozycje. Scalamy je z powrotem
  if (!(db.v >= 6)) {
    for (const r of db.recs) if (r.people.some(i => person(i)?.me)) r.people = r.people.filter(i => { const p = person(i); return p && !(p.tmp && !p.faces?.length); });
    for (const p of db.people) p.me = false; db.v = 6; settle();
  }
  if (!(db.v >= 7)) { dissolve(); db.v = 7; settle(); }
  if (db.lock) { pinPad('open'); if (db.lock.cred) faceOpen(); }
  render();
  // Sprzątanie po przerwanym wgrywaniu lub cięciu
  const keep = new Set(db.recs.map(r => r.file)); for (const f of await listFiles().catch(() => [])) if (!keep.has(f) && !busy && !jobs.length) await removeFile(f).catch(() => {});
} catch (e) { console.error(e); view.innerHTML = '<div class="empty"><h2>Nie mogę otworzyć danych</h2><p>Zamknij apkę całkiem i otwórz ponownie. Tryb prywatny Safari nie wystarczy.</p></div>'; }
